import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { User } from '../types.ts';

interface AdminAccountSettingsProps {
  adminUser: User;
  onAdminUpdated: (updated: User) => void;
  onNotice: (type: 'ok' | 'err', text: string) => void;
}

export function AdminAccountSettings({
  adminUser,
  onAdminUpdated,
  onNotice,
}: AdminAccountSettingsProps) {
  const [name, setName] = useState(adminUser.name);
  const [email, setEmail] = useState(adminUser.email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await apiFetch<{ admin: User }>('/api/admin/account', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          email,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      onAdminUpdated(data.admin);
      setCurrentPassword('');
      setNewPassword('');
      onNotice('ok', 'Administrator account details updated.');
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Unable to update admin account.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-[560px]">
      <h1 className="font-display text-2xl font-medium text-[#0F1E36] mb-1">Admin Account</h1>
      <p className="text-sm text-[#526071] mb-6">
        Update your administrator display name, login email, or rotate your password.
      </p>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#0F1E36]/8 rounded-xl p-6 space-y-4"
      >
        <div>
          <label htmlFor="admin-acc-name" className="block text-xs font-medium text-[#0F1E36] mb-1">
            Administrator Name
          </label>
          <input
            id="admin-acc-name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="admin-acc-email" className="block text-xs font-medium text-[#0F1E36] mb-1">
            Administrator Login Email
          </label>
          <input
            id="admin-acc-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
          />
        </div>

        <div className="pt-4 border-t border-[#0F1E36]/8 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F1E36]">
            <ShieldCheck className="w-4 h-4 text-[#C84B17]" aria-hidden="true" />
            <span>Change Password (optional)</span>
          </div>

          <div>
            <label htmlFor="admin-cur-pw" className="block text-xs font-medium text-[#0F1E36] mb-1">
              Current Password
            </label>
            <input
              id="admin-cur-pw"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Required only when changing password"
              className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="admin-new-pw" className="block text-xs font-medium text-[#0F1E36] mb-1">
              New Password (min 8 characters)
            </label>
            <input
              id="admin-new-pw"
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to keep existing password"
              className="w-full min-h-[42px] rounded-lg border border-[#0F1E36]/15 bg-[#F8F8F6] px-3 text-sm"
            />
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
          >
            {saving ? 'Updating...' : 'Save Account Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
