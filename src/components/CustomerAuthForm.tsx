import { useState } from 'react';
import { apiFetch, setMemoryAuthToken } from '../lib/api.ts';
import type { User } from '../types.ts';

interface CustomerAuthFormProps {
  onSuccess: (user: User) => void;
  title?: string;
  subtitle?: string;
}

export function CustomerAuthForm({
  onSuccess,
  title = 'Access Your WE10X Account',
  subtitle = 'Sign in or create an account to view your purchased books and download your PDFs anytime.',
}: CustomerAuthFormProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = mode === 'login' ? { email, password } : { name, email, phone, password };
      const data = await apiFetch<{ user: User; token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (data.token) {
        setMemoryAuthToken(data.token);
      }
      onSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-5 sm:p-8 max-w-[460px] w-full mx-auto">
      <h2 className="font-display text-2xl font-medium text-[#0F1E36] mb-1.5">{title}</h2>
      <p className="text-[14.5px] text-[#475569] mb-6">{subtitle}</p>

      <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-xl mb-6">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError(null);
          }}
          className={`min-h-[42px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
            mode === 'login' ? 'bg-white text-[#0F1E36] shadow-xs font-semibold' : 'text-[#475569] hover:text-[#0F1E36]'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setError(null);
          }}
          className={`min-h-[42px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
            mode === 'register' ? 'bg-white text-[#0F1E36] shadow-xs font-semibold' : 'text-[#475569] hover:text-[#0F1E36]'
          }`}
        >
          Create Account
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'register' && (
          <div>
            <label htmlFor="auth-name" className="block text-[13px] font-medium text-[#0F1E36] mb-1.5">
              Full Name
            </label>
            <input
              id="auth-name"
              type="text"
              required
              minLength={2}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ananya Sharma"
              className="w-full min-h-[48px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 text-[16px] sm:text-sm text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
            />
          </div>
        )}

        <div>
          <label htmlFor="auth-email" className="block text-[13px] font-medium text-[#0F1E36] mb-1.5">
            Email Address
          </label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full min-h-[48px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 text-[16px] sm:text-sm text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
          />
        </div>

        {mode === 'register' && (
          <div>
            <label htmlFor="auth-phone" className="block text-[13px] font-medium text-[#0F1E36] mb-1.5">
              Mobile Number (Optional)
            </label>
            <input
              id="auth-phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className="w-full min-h-[48px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 text-[16px] sm:text-sm text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
            />
          </div>
        )}

        <div>
          <label htmlFor="auth-password" className="block text-[13px] font-medium text-[#0F1E36] mb-1.5">
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            required
            minLength={6}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
            className="w-full min-h-[48px] rounded-xl border border-[#0F1E36]/15 bg-[#F8FAFC] px-3.5 text-[16px] sm:text-sm text-[#0F1E36] focus:outline-none focus:border-[#0F1E36]"
          />
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-[50px] rounded-xl bg-[#C84B17] hover:bg-[#AD3E10] disabled:opacity-60 text-white font-semibold text-[15.5px] transition-colors cursor-pointer"
        >
          {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
        </button>
      </form>
    </div>
  );
}
