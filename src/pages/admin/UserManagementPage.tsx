import React, { useMemo, useState } from 'react';
import { Edit3, Filter, Power, Search, Trash2, UserPlus } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ADMIN_NAV_ITEMS } from './adminNav';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { ROLE_LABELS, type User, type UserRole } from '../../types';

type UserForm = {
  fullName: string;
  email: string;
  phoneNumber: string;
  territory: string;
  role: UserRole;
  dealerId: string;
  password: string;
  confirmPassword: string;
};

const EMPTY_FORM: UserForm = {
  fullName: '', email: '', phoneNumber: '', territory: '', role: 'SALES', dealerId: '', password: '', confirmPassword: '',
};

const ROLES: UserRole[] = ['ADMIN', 'SALES', 'INVENTORY', 'FINANCE', 'DEALER'];

function validate(form: UserForm, editing: boolean): Partial<Record<keyof UserForm, string>> {
  const errors: Partial<Record<keyof UserForm, string>> = {};
  if (form.fullName.trim().length < 2) errors.fullName = 'Enter a full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Enter a valid email.';
  if (form.phoneNumber.trim().length < 6) errors.phoneNumber = 'Enter a valid phone number.';
  if (form.role === 'DEALER' && !form.dealerId) errors.dealerId = 'Select the linked dealer account.';
  if (!editing && form.password.length < 6) errors.password = 'Use at least 6 characters.';
  if (editing && form.password && form.password.length < 6) errors.password = 'Use at least 6 characters.';
  if (form.password !== form.confirmPassword) errors.confirmPassword = 'Passwords do not match.';
  return errors;
}

export const UserManagementPage: React.FC = () => {
  const { users, currentUser, createUser, updateUser, toggleUserStatus, deleteUser } = useAuth();
  const { dealers } = useData();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [form, setForm] = useState<UserForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof UserForm, string>>>({});
  const [saving, setSaving] = useState(false);

  const visibleUsers = useMemo(() => users.filter((user) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [user.fullName, user.email, user.phoneNumber, user.id]
      .some((value) => value.toLowerCase().includes(query));
    return matchesSearch && (roleFilter === 'ALL' || user.role === roleFilter) &&
      (statusFilter === 'ALL' || user.status === statusFilter);
  }), [users, search, roleFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setEditorOpen(true);
  };

  const openEdit = (user: User) => {
    setEditing(user);
    setForm({
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      territory: user.territory || '',
      role: user.role,
      dealerId: user.dealerId || '',
      password: '',
      confirmPassword: '',
    });
    setErrors({});
    setEditorOpen(true);
  };

  const saveUser = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors = validate(form, Boolean(editing));
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      if (editing) {
        const result = await updateUser(editing.id, {
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          phoneNumber: form.phoneNumber.trim(),
          territory: form.territory.trim() || 'Assigned Region',
          role: form.role,
          dealerId: form.role === 'DEALER' ? form.dealerId || undefined : undefined,
          ...(form.password ? { password: form.password } : {}),
        });
        if (!result.success) throw new Error(result.error || 'Unable to update user.');
        showToast('User saved', `${form.fullName} was updated successfully.`, 'success');
      } else {
        const result = await createUser({
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          phoneNumber: form.phoneNumber.trim(),
          territory: form.territory.trim() || 'Assigned Region',
          role: form.role,
          dealerId: form.role === 'DEALER' ? form.dealerId || undefined : undefined,
          password: form.password,
        });
        if (!result.success) throw new Error(result.error || 'Unable to create user.');
        showToast('User created', `${form.fullName} can now log in as ${ROLE_LABELS[form.role]}.`, 'success');
      }
      setEditorOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
    } catch (error) {
      setErrors({ email: error instanceof Error ? error.message : 'Unable to save user.' });
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (user: User) => {
    if (user.id === currentUser?.id) {
      showToast('Action blocked', 'You cannot deactivate your current admin account.', 'error');
      return;
    }
    const result = await toggleUserStatus(user.id);
    if (!result.success) {
      showToast('Action failed', result.error, 'error');
      return;
    }
    showToast('Status updated', `${user.fullName} is now ${user.status === 'Active' ? 'Inactive' : 'Active'}.`, 'success');
  };

  const removeUser = async () => {
    if (!deleteTarget) return;
    const result = await deleteUser(deleteTarget.id);
    if (!result.success) showToast('Delete failed', result.error, 'error');
    else showToast('User deleted', `${deleteTarget.fullName} was removed.`, 'info');
    setDeleteTarget(null);
  };

  return (
    <DashboardLayout navItems={ADMIN_NAV_ITEMS} pageTitle="User Management" pageSubtitle="Create and manage role-based employee access">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <div className="relative max-w-md flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500" />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="hidden h-4 w-4 text-slate-400 sm:block" />
              <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
                <option value="ALL">All roles</option>{ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
                <option value="ALL">All statuses</option><option value="Active">Active</option><option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <button onClick={openCreate} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"><UserPlus className="h-4 w-4" />Create User</button>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-6 py-3">User</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Status</th><th className="px-6 py-3 text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {visibleUsers.map((user) => <tr key={user.id} className="hover:bg-slate-50">
              <td className="px-6 py-4"><p className="font-semibold text-slate-900">{user.fullName}</p><p className="text-xs text-slate-500">{user.id}</p></td>
              <td className="px-4 py-4"><p className="text-xs text-slate-800">{user.email}</p><p className="text-xs text-slate-500">{user.phoneNumber}</p></td>
              <td className="px-4 py-4"><StatusBadge label={ROLE_LABELS[user.role]} variant={user.role === 'ADMIN' ? 'info' : 'purple'} /></td>
              <td className="px-4 py-4 text-xs text-slate-600">{user.territory || 'Assigned Region'}</td>
              <td className="px-4 py-4"><StatusBadge label={user.status} dot /></td>
              <td className="px-6 py-4"><div className="flex justify-end gap-1"><button title="Edit" onClick={() => openEdit(user)} className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-600"><Edit3 className="h-4 w-4" /></button><button title="Activate or deactivate" onClick={() => void changeStatus(user)} className="rounded-lg p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-600"><Power className="h-4 w-4" /></button><button title="Delete" disabled={user.id === currentUser?.id} onClick={() => setDeleteTarget(user)} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 disabled:cursor-not-allowed"><Trash2 className="h-4 w-4" /></button></div></td>
            </tr>)}
            {visibleUsers.length === 0 && <tr><td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">No users found.</td></tr>}
          </tbody>
        </table></div>
      </div>

      <Modal isOpen={editorOpen} onClose={() => !saving && setEditorOpen(false)} title={editing ? 'Edit User' : 'Create User'} subtitle="All details are saved to the backend user account.">
        <form onSubmit={saveUser} autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="user-full-name" label="Full name" error={errors.fullName}>
              <input
                id="user-full-name"
                name="fullName"
                autoFocus
                required
                value={form.fullName}
                onChange={(e) => {
                  const value = e.target.value;
                  setForm((p) => ({ ...p, fullName: value }));
                }}
                className={inputClass}
              />
            </Field>
            <Field id="user-phone" label="Phone number" error={errors.phoneNumber}>
              <input
                id="user-phone"
                name="phoneNumber"
                required
                value={form.phoneNumber}
                onChange={(e) => {
                  const value = e.target.value;
                  setForm((p) => ({ ...p, phoneNumber: value }));
                }}
                className={inputClass}
              />
            </Field>
            <Field id="user-email" label="Email address" error={errors.email}>
              <input
                id="user-email"
                name="email"
                required
                type="email"
                value={form.email}
                onChange={(e) => {
                  const value = e.target.value;
                  setForm((p) => ({ ...p, email: value }));
                }}
                className={inputClass}
                autoComplete="off"
              />
            </Field>
            <Field id="user-territory" label="Department / territory">
              <input
                id="user-territory"
                name="territory"
                type="text"
                value={form.territory}
                onChange={(e) => {
                  const value = e.target.value;
                  setForm((p) => ({ ...p, territory: value }));
                }}
                className={inputClass}
                autoComplete="organization"
              />
            </Field>
          </div>
          <Field id="user-role" label="Role">
            <select
              id="user-role"
              name="role"
              value={form.role}
              onChange={(e) => {
                const value = e.target.value as UserRole;
                setForm((p) => ({ ...p, role: value }));
              }}
              className={inputClass}
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </Field>
          {form.role === 'DEALER' && (
            <Field id="user-dealer" label="Dealer account" error={errors.dealerId}>
              <select
                id="user-dealer"
                name="dealerId"
                value={form.dealerId}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  setForm((p) => ({ ...p, dealerId: value }));
                }}
                className={inputClass}
                required
              >
                <option value="">Select dealer account</option>
                {dealers.map((dealer) => (
                  <option key={dealer.id} value={dealer.id}>{dealer.name} · {dealer.region}</option>
                ))}
              </select>
            </Field>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="user-password" label={editing ? 'New password (optional)' : 'Password'} error={errors.password}>
              <input
                id="user-password"
                name="password"
                required={!editing}
                type="password"
                value={form.password}
                onChange={(e) => {
                  const value = e.target.value;
                  setForm((p) => ({ ...p, password: value }));
                }}
                className={inputClass}
                autoComplete="new-password"
              />
            </Field>
            <Field id="user-confirm-password" label="Confirm password" error={errors.confirmPassword}>
              <input
                id="user-confirm-password"
                name="confirmPassword"
                required={!editing || Boolean(form.password)}
                type="password"
                value={form.confirmPassword}
                onChange={(e) => {
                  const value = e.target.value;
                  setForm((p) => ({ ...p, confirmPassword: value }));
                }}
                className={inputClass}
                autoComplete="new-password"
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" disabled={saving} onClick={() => setEditorOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">Cancel</button><button disabled={saving} type="submit" className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving...' : editing ? 'Save changes' : 'Create user'}</button></div>
        </form>
      </Modal>

      <ConfirmDialog isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={() => void removeUser()} title="Delete user?" description={`This will permanently remove ${deleteTarget?.fullName || 'this user'} from the account list.`} />
    </DashboardLayout>
  );
};

const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10';

const Field: React.FC<{ id?: string; label: string; error?: string; children: React.ReactNode }> = ({ id, label, error, children }) => (
  <div className="block text-sm font-medium text-slate-700"><label htmlFor={id} className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">{label}</label>{children}{error && <span className="mt-1 block text-xs text-rose-600">{error}</span>}</div>
);
