import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { KeyRound, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import { ROLE_LABELS, UserRole } from '../types';
import { BTN_PRIMARY, CARD_CLS, INPUT_CLS, LABEL_CLS } from '../components/ui';

const ROLE_CAPABILITIES: Record<UserRole, string[]> = {
  [UserRole.SUPER_ADMIN]: [
    'Full property analytics & financial ledger',
    'Room inventory creation, edits & deletions',
    'Reservations, check-in/out & refunds',
    'Team role administration & account activation',
  ],
  [UserRole.HOTEL_MANAGER]: [
    'Property analytics & revenue reporting',
    'Room inventory & maintenance controls',
    'Reservations, billing, refunds & guests',
    'Staff account management (non-Super Admin)',
  ],
  [UserRole.RECEPTIONIST]: [
    'Front desk arrivals & departures',
    'Create/edit reservations & check-in/out',
    'Guest profiles & manual payment records',
    'Assign housekeeping turnover tasks',
  ],
  [UserRole.HOUSEKEEPING]: [
    'View assigned cleaning schedule',
    'Complete room checklists',
    'Update room cleaning/availability status',
  ],
  [UserRole.STAFF]: [
    'View operational tasks & reservations',
    'Update maintenance notes & checklists',
  ],
  [UserRole.GUEST]: [
    'Browse suites & live availability',
    'Create & cancel personal reservations',
    'Pay balances via Razorpay test checkout',
    'View personal invoices & receipts',
  ],
};

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const profileForm = useForm({
    defaultValues: {
      name: user?.name || '',
      phone: user?.phone || '',
    },
  });

  const pwdForm = useForm({
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSaveProfile = async (values: { name: string; phone: string }) => {
    setSavingProfile(true);
    try {
      const res = await api.patch('/auth/profile', values);
      setUser(res.data.user);
      showToast('success', 'Profile saved');
    } catch (err) {
      showToast('error', 'Failed to update profile', getApiErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const onChangePassword = async (values: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => {
    if (values.newPassword !== values.confirmPassword) {
      showToast('error', 'New passwords do not match');
      return;
    }
    setSavingPassword(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      showToast('success', 'Password changed successfully');
      pwdForm.reset();
    } catch (err) {
      showToast('error', 'Could not update password', getApiErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-3xl sm:text-4xl font-semibold">Profile & Security</h2>
        <p className="text-sm text-[#5B6472] dark:text-[#9CA8B8] mt-1">
          Manage your account details, password, and active role permissions.
        </p>
      </div>

      <div className="grid md:grid-cols-12 gap-5">
        <section className={`${CARD_CLS} md:col-span-7 p-6`}>
          <h3 className="font-display text-xl font-semibold mb-4">Account Details</h3>
          <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4">
            <div>
              <label className={LABEL_CLS}>Email address</label>
              <input disabled value={user.email} className={`${INPUT_CLS} opacity-70`} />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Full name</label>
                <input
                  required
                  className={INPUT_CLS}
                  {...profileForm.register('name', { required: true })}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Phone number</label>
                <input className={INPUT_CLS} {...profileForm.register('phone')} />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 text-xs text-[#647082] dark:text-[#8E9EB3] pt-1">
              <div>
                Role:{' '}
                <span className="font-medium text-[#96712D] dark:text-[#DFC48C]">
                  {ROLE_LABELS[user.role]}
                </span>
              </div>
              <div>
                Department:{' '}
                <span className="font-medium text-[#0B192C] dark:text-[#F1ECE4]">
                  {user.department}
                </span>
              </div>
            </div>
            <div className="pt-2">
              <button type="submit" disabled={savingProfile} className={BTN_PRIMARY}>
                <Save className="w-4 h-4" />
                <span>{savingProfile ? 'Saving...' : 'Save changes'}</span>
              </button>
            </div>
          </form>
        </section>

        <section className={`${CARD_CLS} md:col-span-5 p-6`}>
          <h3 className="font-display text-xl font-semibold">Access Scope</h3>
          <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-1 mb-4">
            Enforced on every backend endpoint for {ROLE_LABELS[user.role]}.
          </p>
          <ul className="space-y-2.5 text-xs text-[#3F4856] dark:text-[#C5D0DF]">
            {ROLE_CAPABILITIES[user.role].map((cap) => (
              <li key={cap} className="pb-2 border-b border-[#EFE9DF] dark:border-[#1B314E] last:border-0">
                {cap}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className={`${CARD_CLS} p-6`}>
        <h3 className="font-display text-xl font-semibold mb-4">Change Password</h3>
        <form onSubmit={pwdForm.handleSubmit(onChangePassword)} className="grid sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className={LABEL_CLS}>Current password</label>
            <input
              type="password"
              required
              className={INPUT_CLS}
              {...pwdForm.register('currentPassword', { required: true })}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>New password</label>
            <input
              type="password"
              required
              minLength={8}
              className={INPUT_CLS}
              {...pwdForm.register('newPassword', { required: true, minLength: 8 })}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Confirm new password</label>
            <input
              type="password"
              required
              minLength={8}
              className={INPUT_CLS}
              {...pwdForm.register('confirmPassword', { required: true, minLength: 8 })}
            />
          </div>
          <div className="sm:col-span-3">
            <button type="submit" disabled={savingPassword} className={BTN_PRIMARY}>
              <KeyRound className="w-4 h-4" />
              <span>{savingPassword ? 'Updating...' : 'Update password'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
