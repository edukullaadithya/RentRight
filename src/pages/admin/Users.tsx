import { useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { Role, User } from '../../types';
import { Input, Select } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/Misc';
import { ConfirmDialog } from '../../components/ui/Modal';
import { cn, formatDate } from '../../lib/format';

export default function Users() {
  const { users, visits, updateUser, deleteUser, resetDemo } = useStore();
  const { user: me } = useAuth();
  const { notify } = useToast();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [deleting, setDeleting] = useState<User | null>(null);
  const [resetting, setResetting] = useState(false);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return users.filter((u) => (!role || u.role === role) && (!s || `${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(s))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [users, q, role]);

  return (
    <div className="max-w-6xl">
      <PageTitle title="Users" sub={`${users.length} accounts. Suspended users can’t log in or book visits.`} />
      <div className="mb-5 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-stone" />
          <Input className="pl-10" placeholder="Search by name, email or phone" aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select aria-label="Filter by role" value={role} onChange={(e) => setRole(e.target.value)} className="sm:w-40">
          <option value="">All roles</option><option value="user">Renters</option><option value="admin">Admins</option>
        </Select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-mist bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-mist bg-paper/60 text-left text-[13px] text-stone">
            <tr><th className="px-5 py-3 font-medium">Name</th><th className="px-3 py-3 font-medium">Joined</th><th className="px-3 py-3 font-medium">Activity</th><th className="px-3 py-3 font-medium">Role</th><th className="px-3 py-3 font-medium">Access</th><th className="px-5 py-3"><span className="sr-only">Delete</span></th></tr>
          </thead>
          <tbody className="divide-y divide-mist">
            {rows.map((u) => {
              const self = u.id === me?.id;
              const n = visits.filter((v) => v.userId === u.id).length;
              return (
                <tr key={u.id} className={cn(u.status === 'suspended' && 'bg-paper/70')}>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold', u.role === 'admin' ? 'bg-brass text-white' : 'bg-forest-soft text-forest')}>{u.name.split(' ').map((s) => s[0]).slice(0, 2).join('')}</span>
                      <div className="min-w-0"><p className="font-medium">{u.name}{self && <span className="ml-1.5 text-[13px] font-normal text-stone">(you)</span>}</p><p className="truncate text-[13px] text-stone">{u.email}, {u.phone}</p></div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-stone">{formatDate(u.createdAt)}</td>
                  <td className="px-3 py-3 text-stone tabular">{n} {n === 1 ? 'visit' : 'visits'}, {u.favourites.length} saved</td>
                  <td className="px-3 py-3">
                    <Select aria-label={`Role for ${u.name}`} disabled={self} value={u.role} className="h-8! w-28 rounded-full py-0 pl-3 text-[13px]"
                      onChange={(e) => { updateUser(u.id, { role: e.target.value as Role }); notify(`${u.name} is now ${e.target.value === 'admin' ? 'an admin' : 'a renter'}`); }}>
                      <option value="user">Renter</option><option value="admin">Admin</option>
                    </Select>
                  </td>
                  <td className="px-3 py-3">
                    <label className={cn('inline-flex items-center gap-2', self ? 'opacity-50' : 'cursor-pointer')}>
                      <input type="checkbox" role="switch" disabled={self} className="peer sr-only" checked={u.status === 'active'}
                        onChange={(e) => { updateUser(u.id, { status: e.target.checked ? 'active' : 'suspended' }); notify(e.target.checked ? `${u.name} reactivated` : `${u.name} suspended`); }} />
                      <span className="relative h-5 w-9 rounded-full bg-mist transition-colors peer-checked:bg-forest peer-focus-visible:outline-2 peer-focus-visible:outline-brass after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
                      <span className="text-[13px]">{u.status === 'active' ? 'Active' : 'Suspended'}</span>
                    </label>
                  </td>
                  <td className="px-5 py-3 text-right">
                    {!self && <button onClick={() => setDeleting(u)} className="rounded-full p-2 text-stone hover:bg-rust-soft hover:text-rust" aria-label={`Delete ${u.name}`}><Trash2 className="size-4" /></button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section className="mt-14 flex flex-col gap-4 rounded-2xl border border-dashed border-mist p-6 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="font-display text-xl">Demo data</h2><p className="mt-1 text-sm text-stone">Restore the original sample listings, users and visits. Your changes are lost.</p></div>
        <Button variant="secondary" onClick={() => setResetting(true)}>Reset demo data</Button>
      </section>

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={`Delete ${deleting?.name}?`} confirmLabel="Delete user"
        body="Their account, shortlist and visit requests are removed for good. Suspend them instead if they might come back."
        onConfirm={() => { if (deleting) { deleteUser(deleting.id); notify('User deleted'); } }} />
      <ConfirmDialog open={resetting} onClose={() => setResetting(false)} title="Reset all demo data?" confirmLabel="Reset data"
        body="Every listing, user and visit request goes back to the original sample set. You’ll stay logged in as the demo admin."
        onConfirm={() => { resetDemo(); notify('Demo data restored'); }} />
    </div>
  );
}
