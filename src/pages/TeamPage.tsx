import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import { ROLE_LABELS, type User, UserRole } from '../types';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD_CLS,
  formatDate,
  INPUT_CLS,
  LABEL_CLS,
  Modal,
  SkeletonBlock,
} from '../components/ui';

export function TeamPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  const { register, handleSubmit, reset } = useForm<any>({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: UserRole.RECEPTIONIST,
      department: 'Front Desk',
      phone: '',
    },
  });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/users');
      setUsers(res.data.users || []);
    } catch (err) {
      showToast('error', 'Could not load team directory', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const onCreate = async (values: any) => {
    try {
      await api.post('/users', values);
      showToast('success', `Account created for ${values.name}`);
      setCreateOpen(false);
      reset();
      loadUsers();
    } catch (err) {
      showToast('error', 'Failed to create account', getApiErrorMessage(err));
    }
  };

  const toggleActive = async (target: User) => {
    try {
      await api.patch(`/users/${target.id}`, { isActive: !target.isActive });
      showToast(
        'success',
        `${target.name} ${target.isActive ? 'deactivated' : 'reactivated'}`
      );
      loadUsers();
    } catch (err) {
      showToast('error', 'Action failed', getApiErrorMessage(err));
    }
  };

  const changeRole = async (target: User, role: UserRole) => {
    try {
      await api.patch(`/users/${target.id}`, { role });
      showToast('success', `Updated role for ${target.name}`);
      loadUsers();
    } catch (err) {
      showToast('error', 'Role update failed', getApiErrorMessage(err));
    }
  };

  const assignableRoles = Object.values(UserRole).filter(
    (r) => r !== UserRole.SUPER_ADMIN || currentUser?.role === UserRole.SUPER_ADMIN
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">Team & Access Control</h2>
          <p className="text-sm text-[#5B6472] dark:text-[#9CA8B8] mt-1">
            Manage role-based permissions and activate or deactivate staff and guest accounts.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className={BTN_PRIMARY}>
          <Plus className="w-4 h-4" />
          <span>Add team member</span>
        </button>
      </div>

      <div className={`${CARD_CLS} overflow-hidden`}>
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#647082] dark:text-[#8E9EB3] border-b border-[#EFE9DF] dark:border-[#1B314E]">
                  <th className="py-3.5 px-5 font-medium">Member</th>
                  <th className="py-3.5 px-4 font-medium">Department</th>
                  <th className="py-3.5 px-4 font-medium">Role</th>
                  <th className="py-3.5 px-4 font-medium">Last Login</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#132640]">
                    <td className="py-3.5 px-5">
                      <p className="font-medium">{u.name}</p>
                      <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">{u.email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5B6472] dark:text-[#9CA8B8]">
                      {u.department}
                    </td>
                    <td className="py-3.5 px-4">
                      {u.id === currentUser?.id ? (
                        <span className="text-xs font-medium text-[#96712D] dark:text-[#DFC48C]">
                          {ROLE_LABELS[u.role]}
                        </span>
                      ) : (
                        <select
                          aria-label={`Change role for ${u.name}`}
                          value={u.role}
                          onChange={(e) => changeRole(u, e.target.value as UserRole)}
                          className="text-xs px-2 py-1 rounded border border-[#DDD3C3] dark:border-[#243B5A] bg-white dark:bg-[#0B192C]"
                        >
                          {assignableRoles.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs tabular-nums text-[#647082] dark:text-[#8E9EB3]">
                      {u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never'}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold">
                      <span
                        className={
                          u.isActive
                            ? 'text-[#1B5E4A] dark:text-emerald-400'
                            : 'text-[#9E3E3E] dark:text-rose-400'
                        }
                      >
                        {u.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      {u.id !== currentUser?.id && (
                        <button
                          type="button"
                          onClick={() => toggleActive(u)}
                          className={`text-xs font-medium hover:underline cursor-pointer ${
                            u.isActive
                              ? 'text-[#9E3E3E] dark:text-rose-400'
                              : 'text-[#1B5E4A] dark:text-emerald-400'
                          }`}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Team Member"
        subtitle="New accounts receive hashed credentials and role-scoped backend permissions."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmit(onCreate)} className="space-y-4">
          <div>
            <label className={LABEL_CLS}>Full name</label>
            <input required className={INPUT_CLS} {...register('name', { required: true })} />
          </div>
          <div>
            <label className={LABEL_CLS}>Email</label>
            <input type="email" required className={INPUT_CLS} {...register('email', { required: true })} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Role</label>
              <select className={INPUT_CLS} {...register('role')}>
                {assignableRoles.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Department</label>
              <input className={INPUT_CLS} {...register('department')} />
            </div>
          </div>
          <div>
            <label className={LABEL_CLS}>Phone</label>
            <input className={INPUT_CLS} {...register('phone')} />
          </div>
          <div>
            <label className={LABEL_CLS}>Temporary password</label>
            <input
              type="password"
              required
              minLength={8}
              className={INPUT_CLS}
              placeholder="Min 8 characters"
              {...register('password', { required: true, minLength: 8 })}
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              Create account
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
