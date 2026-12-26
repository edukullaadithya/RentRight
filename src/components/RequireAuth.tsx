import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../types';

export function RequireAuth({ role, children }: { role?: Role; children: ReactNode }) {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="p-12 text-sm text-stone">Checking your session…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (role === 'admin' && !isAdmin) return <Navigate to="/" replace />;
  if (role === 'user' && isAdmin) return <Navigate to="/admin" replace />;
  return <>{children}</>;
}
