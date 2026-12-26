import { createClient } from '@supabase/supabase-js';
import { loadEnv } from 'vite';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  throw new Error('Provide the email address of the existing Supabase account to promote.');
}

const env = loadEnv('development', process.cwd(), '');
const url = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!url) {
  throw new Error('Supabase URL is missing from .env.local.');
}
if (!serviceRoleKey) {
  throw new Error('Add SUPABASE_SERVICE_ROLE_KEY to .env.local. Never prefix this key with VITE_ or NEXT_PUBLIC_.');
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

let page = 1;
let target;
while (!target) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw new Error(`Could not list Supabase users: ${error.message}`);
  target = data.users.find((user) => user.email?.toLowerCase() === email);
  if (target || data.users.length < 1000) break;
  page += 1;
}

if (!target) {
  throw new Error(`No Supabase Auth user found for ${email}. Sign up in the app first.`);
}

const { error } = await supabase.auth.admin.updateUserById(target.id, {
  app_metadata: { ...target.app_metadata, role: 'admin' },
});
if (error) throw new Error(`Could not grant admin access: ${error.message}`);

console.log(`Granted admin access to ${email}. Log out and back in to refresh the role.`);
