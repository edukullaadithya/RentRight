import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Role, User } from '../types';
import { authRedirect, supabase, supabaseAnonKey, supabaseUrl } from '../lib/supabase';
import { api } from '../lib/api';
import type { User as SupabaseUser } from '@supabase/supabase-js';

export type LoginErrorCode = 'unconfirmed' | 'invalid' | 'wrong_role' | 'other';
type Result = { ok: true; user: User } | { ok: false; error: string; code?: LoginErrorCode };
type ActionResult = { ok: true } | { ok: false; error: string };
type SignupResult = Result & { requiresEmailConfirmation?: boolean };
type FavouriteResult = { ok: true; saved: boolean } | { ok: false; error: string };

const LOCAL_SESSION_KEY = 'rentright:v2:local_session';

function readLocalSession(): User | null {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function writeLocalSession(u: User | null) {
  try {
    if (u) localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(u));
    else localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

interface AuthApi {
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
  login: (email: string, password: string, expectedRole?: Role) => Promise<Result>;
  resendConfirmation: (email: string) => Promise<ActionResult>;
  sendPasswordReset: (email: string) => Promise<ActionResult>;
  setNewPassword: (password: string) => Promise<ActionResult>;
  signup: (input: { name: string; email: string; phone: string; password: string; role: Role }) => Promise<SignupResult>;
  /** True once Supabase reports that the Google provider is enabled. */
  googleEnabled: boolean;
  signInWithGoogle: (role: Role, intent: 'login' | 'signup', from?: string) => Promise<ActionResult>;
  /** Called by /auth/callback to finish an email-link or Google sign-in. */
  completeAuthRedirect: (role?: Role) => Promise<Result>;
  logout: () => Promise<ActionResult>;
  updateProfile: (patch: Partial<Pick<User, 'name' | 'phone' | 'email'>>) => Promise<Result>;
  changePassword: (current: string, next: string) => Promise<Result>;
  toggleFavourite: (propertyId: string) => Promise<FavouriteResult>;
  isFavourite: (propertyId: string) => boolean;
}

const AuthCtx = createContext<AuthApi | null>(null);

/** Emails listed in VITE_ADMIN_EMAILS also receive admin access, alongside accounts with role = 'admin'. */
const ADMIN_EMAILS = new Set(
  String(import.meta.env.VITE_ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean),
);

function toUser(authUser: SupabaseUser): User {
  const metadata = authUser.user_metadata ?? {};
  const favourites = metadata.favourites;
  const email = (authUser.email ?? '').toLowerCase();
  const isAdmin =
    authUser.app_metadata?.role === 'admin'
    || metadata.role === 'admin'
    || ADMIN_EMAILS.has(email);

  return {
    id: authUser.id,
    name: typeof metadata.name === 'string' ? metadata.name : authUser.email ?? 'RentRight user',
    email: authUser.email ?? '',
    phone: typeof metadata.phone === 'string' ? metadata.phone : '',
    role: isAdmin ? 'admin' : 'user',
    status: authUser.app_metadata?.status === 'suspended' ? 'suspended' : 'active',
    favourites: Array.isArray(favourites) ? favourites.filter((id): id is string => typeof id === 'string') : [],
    createdAt: authUser.created_at,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLocalSession, setIsLocalSession] = useState(false);
  const [loading, setLoading] = useState(true);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseAnonKey } })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => { if (active) setGoogleEnabled(!!s?.external?.google); })
      .catch(() => { /* hide the Google button */ });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    try { sessionStorage.removeItem('rentright:admin_mode'); } catch { /* ignore */ }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user) {
        writeLocalSession(null);
        setIsLocalSession(false);
        setUser(toUser(session.user));
      } else {
        const local = readLocalSession();
        if (local) {
          setIsLocalSession(true);
          setUser(local);
        } else {
          setIsLocalSession(false);
          setUser(null);
        }
      }
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) console.error('Unable to restore Supabase session:', error.message);
      if (data.session?.user) {
        writeLocalSession(null);
        setIsLocalSession(false);
        setUser(toUser(data.session.user));
      } else {
        const local = readLocalSession();
        setIsLocalSession(!!local);
        setUser(local);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = useCallback(async (email: string, password: string, expectedRole?: Role): Promise<Result> => {
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });

    if (error) {
      // Fall back to local backend auth for accounts created while Supabase email rate limit was active.
      if (error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message)) {
        try {
          const local = await api.auth.login({ email: cleanEmail, password, expectedRole });
          writeLocalSession(local.user);
          setIsLocalSession(true);
          setUser(local.user);
          return { ok: true, user: local.user };
        } catch (localErr) {
          const msg = (localErr as Error).message || '';
          if (/registered as a Renter|registered as an Admin/i.test(msg)) {
            return { ok: false, code: 'wrong_role', error: msg };
          }
          if (/suspended/i.test(msg)) {
            return { ok: false, code: 'other', error: msg };
          }
        }
        return { ok: false, code: 'invalid', error: 'That email and password don’t match an account. Check for typos, or reset your password.' };
      }
      if (error.code === 'email_not_confirmed' || /not confirmed/i.test(error.message))
        return { ok: false, code: 'unconfirmed', error: 'Confirm your email first. Open the link we emailed you when you signed up, then log in.' };
      return { ok: false, code: 'other', error: error.message };
    }

    if (!data.user) return { ok: false, error: 'Supabase did not return a user for this login.' };
    const signedInUser = toUser(data.user);
    if (signedInUser.status === 'suspended') {
      await supabase.auth.signOut();
      return { ok: false, error: 'This account is suspended. Contact support@rentright.in to restore it.' };
    }
    if (expectedRole && signedInUser.role !== expectedRole) {
      await supabase.auth.signOut();
      return expectedRole === 'admin'
        ? { ok: false, code: 'wrong_role', error: 'This account is registered as a Renter, not an Admin. Switch to Renter login or create an Admin account.' }
        : { ok: false, code: 'wrong_role', error: 'This account is registered as an Admin. Switch to Admin login to access the admin dashboard.' };
    }

    writeLocalSession(null);
    setIsLocalSession(false);

    // Keep the backend users API in sync for admin user management.
    void api.users.create({
      id: signedInUser.id,
      name: signedInUser.name,
      email: signedInUser.email,
      phone: signedInUser.phone,
      role: signedInUser.role,
      status: signedInUser.status,
      favourites: signedInUser.favourites,
    }).catch(() => { /* optional sync */ });

    return { ok: true, user: signedInUser };
  }, []);

  const signup = useCallback(async ({ name, email, phone, password, role }: {
    name: string; email: string; phone: string; password: string; role: Role;
  }): Promise<SignupResult> => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { name: cleanName, phone: cleanPhone, role, favourites: [] },
        emailRedirectTo: authRedirect(`/auth/callback?role=${role}`),
      },
    });

    if (error) {
      // Automatically fall back to local backend auth when Supabase hits its free email rate limit.
      if (/rate limit/i.test(error.message) || error.code === 'over_email_send_rate_limit') {
        try {
          const local = await api.auth.signup({ name: cleanName, email: cleanEmail, phone: cleanPhone, password, role });
          writeLocalSession(local.user);
          setIsLocalSession(true);
          setUser(local.user);
          return { ok: true, user: local.user, requiresEmailConfirmation: false };
        } catch (localErr) {
          return { ok: false, error: (localErr as Error).message || 'Could not create account.' };
        }
      }
      return { ok: false, error: error.message };
    }

    if (!data.user) return { ok: false, error: 'Supabase did not return a user after signup.' };
    // Supabase returns a placeholder user with no identities when the email is already registered.
    if (data.user.identities?.length === 0)
      return { ok: false, error: 'An account with this email already exists. Log in, or reset your password if you’ve forgotten it.' };

    const createdUser = toUser(data.user);
    void api.users.create({
      id: createdUser.id,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      role,
      status: 'active',
      favourites: [],
    }).catch(() => { /* optional sync */ });

    return {
      ok: true,
      user: createdUser,
      requiresEmailConfirmation: !data.session,
    };
  }, []);

  const resendConfirmation = useCallback(async (email: string): Promise<ActionResult> => {
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim().toLowerCase(), options: { emailRedirectTo: authRedirect('/auth/callback') } });
    return error ? { ok: false, error: error.message } : { ok: true };
  }, []);

  const sendPasswordReset = useCallback(async (email: string): Promise<ActionResult> => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: authRedirect('/reset-password') });
    return error ? { ok: false, error: error.message } : { ok: true };
  }, []);

  const signInWithGoogle = useCallback(async (role: Role, intent: 'login' | 'signup', from?: string): Promise<ActionResult> => {
    const params = new URLSearchParams({ role, intent, provider: 'google' });
    if (from) params.set('from', from);
    // OAuth runs in this same browser tab, so returning to the current origin is always reachable.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?${params}`,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) {
      return {
        ok: false,
        error: /not enabled|unsupported provider/i.test(error.message)
          ? 'Google sign-in isn’t switched on yet. Use email and password for now.'
          : error.message,
      };
    }
    return { ok: true };
  }, []);

  const completeAuthRedirect = useCallback(async (role?: Role): Promise<Result> => {
    // supabase-js reads the tokens from the URL on load; wait briefly for that to finish.
    let session = (await supabase.auth.getSession()).data.session;
    for (let i = 0; !session && i < 20; i++) {
      await new Promise((r) => setTimeout(r, 150));
      session = (await supabase.auth.getSession()).data.session;
    }
    if (!session?.user) return { ok: false, code: 'other', error: 'We couldn’t sign you in from that link. It may have expired or already been used.' };

    let authUser = session.user;
    const meta = authUser.user_metadata ?? {};
    // First Google sign-in: record the account type and the fields our profile expects.
    const patch: Record<string, unknown> = {};
    if (role && meta.role !== 'admin' && meta.role !== 'user') patch.role = role;
    if (typeof meta.name !== 'string' && typeof meta.full_name === 'string') patch.name = meta.full_name;
    if (!Array.isArray(meta.favourites)) patch.favourites = [];
    if (Object.keys(patch).length) {
      const { data, error } = await supabase.auth.updateUser({ data: patch });
      if (!error && data.user) authUser = data.user;
    }

    const signedIn = toUser(authUser);
    if (signedIn.status === 'suspended') {
      await supabase.auth.signOut();
      return { ok: false, code: 'other', error: 'This account is suspended. Contact support@rentright.in to restore it.' };
    }

    writeLocalSession(null);
    setIsLocalSession(false);
    setUser(signedIn);
    void api.users.create({
      id: signedIn.id,
      name: signedIn.name,
      email: signedIn.email,
      phone: signedIn.phone,
      role: signedIn.role,
      status: signedIn.status,
      favourites: signedIn.favourites,
    }).catch(() => { /* optional sync */ });
    return { ok: true, user: signedIn };
  }, []);

  const setNewPassword = useCallback(async (password: string): Promise<ActionResult> => {
    const { error } = await supabase.auth.updateUser({ password });
    return error ? { ok: false, error: error.message } : { ok: true };
  }, []);

  const logout = useCallback(async (): Promise<ActionResult> => {
    writeLocalSession(null);
    setIsLocalSession(false);
    setUser(null);
    const { error } = await supabase.auth.signOut();
    return error ? { ok: false, error: error.message } : { ok: true };
  }, []);

  const updateProfile = useCallback(async (patch: Partial<Pick<User, 'name' | 'phone' | 'email'>>): Promise<Result> => {
    if (!user) return { ok: false, error: 'Log in to edit your profile.' };
    if (isLocalSession) {
      try {
        const { data } = await api.users.update(user.id, patch);
        writeLocalSession(data);
        setUser(data);
        return { ok: true, user: data };
      } catch (err) {
        return { ok: false, error: (err as Error).message };
      }
    }
    const { data, error } = await supabase.auth.updateUser({
      ...(patch.email ? { email: patch.email.trim() } : {}),
      data: {
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.phone !== undefined ? { phone: patch.phone.trim() } : {}),
        role: user.role,
        favourites: user.favourites,
      },
    });
    if (error) return { ok: false, error: error.message };
    if (!data.user) return { ok: false, error: 'Supabase did not return the updated user.' };
    return { ok: true, user: toUser(data.user) };
  }, [user, isLocalSession]);

  const changePassword = useCallback(async (current: string, next: string): Promise<Result> => {
    if (!user) return { ok: false, error: 'Log in to change your password.' };
    if (isLocalSession) return { ok: false, error: 'Password changes are managed through Supabase Auth.' };
    const { error: verifyError } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
    if (verifyError) return { ok: false, error: 'Your current password is incorrect.' };
    const { data, error } = await supabase.auth.updateUser({ password: next });
    if (error) return { ok: false, error: error.message };
    if (!data.user) return { ok: false, error: 'Supabase did not return the updated user.' };
    return { ok: true, user: toUser(data.user) };
  }, [user, isLocalSession]);

  const toggleFavourite = useCallback(async (propertyId: string): Promise<FavouriteResult> => {
    if (!user) return { ok: false, error: 'Log in to save homes to your shortlist.' };
    if (isLocalSession) {
      try {
        const res = await api.users.toggleFavourite(user.id, propertyId);
        const updated = { ...user, favourites: res.favourites };
        writeLocalSession(updated);
        setUser(updated);
        return { ok: true, saved: res.saved };
      } catch (err) {
        return { ok: false, error: (err as Error).message };
      }
    }
    const saved = user.favourites.includes(propertyId);
    const favourites = saved ? user.favourites.filter((id) => id !== propertyId) : [...user.favourites, propertyId];
    const { error } = await supabase.auth.updateUser({ data: { favourites } });
    if (error) return { ok: false, error: error.message };
    return { ok: true, saved: !saved };
  }, [user, isLocalSession]);

  const isFavourite = useCallback((propertyId: string) => !!user?.favourites.includes(propertyId), [user]);

  const apiValue = useMemo<AuthApi>(() => ({
    user,
    isAdmin: user?.role === 'admin',
    loading,
    login,
    resendConfirmation,
    sendPasswordReset,
    setNewPassword,
    signup,
    googleEnabled,
    signInWithGoogle,
    completeAuthRedirect,
    logout,
    updateProfile,
    changePassword,
    toggleFavourite,
    isFavourite,
  }), [user, loading, login, resendConfirmation, sendPasswordReset, setNewPassword, signup, googleEnabled, signInWithGoogle, completeAuthRedirect, logout, updateProfile, changePassword, toggleFavourite, isFavourite]);

  return <AuthCtx.Provider value={apiValue}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
