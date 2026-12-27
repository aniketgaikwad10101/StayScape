import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowRight, Eye, EyeOff, KeyRound, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import { BrandWordmark, BTN_PRIMARY, INPUT_CLS, LABEL_CLS } from '../components/ui';

const LOBBY_IMAGE = '/src/assets/images/hotel_hero_lobby_1798373619287.jpg';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', email: 'admin@stayscape.hotel' },
  { label: 'Hotel Manager', email: 'manager@stayscape.hotel' },
  { label: 'Receptionist', email: 'reception@stayscape.hotel' },
  { label: 'Housekeeping', email: 'housekeeping@stayscape.hotel' },
  { label: 'Staff', email: 'staff@stayscape.hotel' },
  { label: 'Guest', email: 'guest@stayscape.hotel' },
];

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F8F5F0] dark:bg-[#08111D] text-[#0B192C] dark:text-[#F1ECE4]">
      {/* Visual Hero Split */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-[#0B192C] items-end">
        <img
          src={LOBBY_IMAGE}
          alt="StayScape grand hotel lobby at dusk"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#08111D]/92 via-[#0B192C]/45 to-[#08111D]/20" />
        <div className="relative z-10 p-12 max-w-xl">
          <BrandWordmark light />
          <h2 className="font-display text-4xl xl:text-5xl font-semibold text-[#FDFCFA] mt-6 leading-[1.12] text-balance">
            Quiet precision for grand hospitality.
          </h2>
          <p className="text-sm text-[#DCE3EC] mt-4 leading-relaxed">
            Manage suites, reservations, billing, guest preferences, and housekeeping schedules from one calm workspace designed for every role on property.
          </p>
          <div className="flex items-center gap-6 mt-8 pt-6 border-t border-white/15 text-xs text-[#DFC48C]">
            <span>Belvedere Flagship</span>
            <span aria-hidden="true">·</span>
            <span>Role-based Operations</span>
            <span aria-hidden="true">·</span>
            <span>Verified Checkout</span>
          </div>
        </div>
      </div>

      {/* Form Column */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandWordmark />
          </div>
          <div className="hidden lg:block" />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="p-2 rounded-lg border border-[#E3DACB] dark:border-[#1E3554] bg-white dark:bg-[#0F1F35] text-[#4A5463] dark:text-[#DFC48C] hover:bg-[#EFE9DF] dark:hover:bg-[#172C47] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="w-full max-w-md mx-auto my-8 page-enter">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#0B192C] dark:text-[#FDFCFA]">
            {title}
          </h1>
          <p className="text-sm text-[#5B6472] dark:text-[#9CA8B8] mt-2">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7E8794] dark:text-[#6B7C93]">
          <span>© {new Date().getFullYear()} StayScape Grand Hotel & Residences</span>
          <Link to="/documentation" className="text-[#96712D] dark:text-[#DFC48C] hover:underline">
            Project Documentation (PDF)
          </Link>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login, meta } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<{ email: string; password: string }>({
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: { email: string; password: string }) => {
    setError('');
    setSubmitting(true);
    try {
      const user = await login(values.email, values.password);
      showToast('success', `Welcome back, ${user.name}`);
      navigate('/');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const quickFillAndLogin = async (email: string) => {
    setValue('email', email);
    setValue('password', 'StayScape@2026');
    await onSubmit({ email, password: 'StayScape@2026' });
  };

  return (
    <AuthShell
      title="Sign in to StayScape"
      subtitle="Access your role-tailored hospitality dashboard."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {error && (
          <div className="px-3.5 py-2.5 rounded-lg border border-[#9E3E3E]/30 bg-[#9E3E3E]/8 text-xs text-[#9E3E3E] dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label className={LABEL_CLS} htmlFor="login-email">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="name@stayscape.hotel"
            className={INPUT_CLS}
            {...register('email', { required: 'Email is required' })}
          />
          {errors.email && (
            <p className="text-xs text-[#9E3E3E] dark:text-rose-400 mt-1">{errors.email.message}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-[#4A5463] dark:text-[#B4C0CF]" htmlFor="login-password">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs text-[#96712D] dark:text-[#DFC48C] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPwd ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter password"
              className={`${INPUT_CLS} pr-10`}
              {...register('password', { required: 'Password is required' })}
            />
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7E8794] hover:text-[#0B192C] dark:hover:text-white"
              aria-label={showPwd ? 'Hide password' : 'Show password'}
            >
              {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} w-full py-2.5 mt-2`}>
          <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <p className="text-xs text-center text-[#5B6472] dark:text-[#9CA8B8] mt-5">
        New guest?{' '}
        <Link to="/register" className="font-medium text-[#96712D] dark:text-[#DFC48C] hover:underline">
          Create an account
        </Link>
      </p>

      {meta?.demoModeEnabled && (
        <div className="mt-8 pt-6 border-t border-[#E6DED0] dark:border-[#1B314E]">
          <p className="text-xs font-medium text-[#4A5463] dark:text-[#B4C0CF] mb-3">
            Explore by role (preview workspace)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                disabled={submitting}
                onClick={() => quickFillAndLogin(acct.email)}
                className="px-2.5 py-2 text-xs font-medium rounded-lg border border-[#DDD3C3] dark:border-[#243B5A] bg-white dark:bg-[#0F1F35] text-[#0B192C] dark:text-[#E5DED2] hover:border-[#B68D40] hover:text-[#96712D] dark:hover:text-[#DFC48C] transition-colors cursor-pointer whitespace-nowrap truncate"
              >
                {acct.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<{
    name: string;
    email: string;
    phone: string;
    nationality: string;
    password: string;
    confirmPassword: string;
  }>();

  const onSubmit = async (values: {
    name: string;
    email: string;
    phone: string;
    nationality: string;
    password: string;
  }) => {
    setError('');
    setSubmitting(true);
    try {
      await registerAccount({
        name: values.name,
        email: values.email,
        phone: values.phone,
        nationality: values.nationality,
        password: values.password,
      });
      showToast('success', 'Guest account created', 'Welcome to StayScape.');
      navigate('/');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create guest account"
      subtitle="Reserve suites, manage stays, and access digital invoices."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {error && (
          <div className="px-3.5 py-2.5 rounded-lg border border-[#9E3E3E]/30 bg-[#9E3E3E]/8 text-xs text-[#9E3E3E] dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label className={LABEL_CLS}>Full name</label>
          <input
            className={INPUT_CLS}
            placeholder="Jordan Ellis"
            {...register('name', { required: 'Full name is required', minLength: 2 })}
          />
          {errors.name && <p className="text-xs text-[#9E3E3E] mt-1">{errors.name.message}</p>}
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>Email address</label>
            <input
              type="email"
              className={INPUT_CLS}
              placeholder="you@example.com"
              {...register('email', { required: 'Email is required' })}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Phone number</label>
            <input
              className={INPUT_CLS}
              placeholder="+1 (415) 555-0199"
              {...register('phone')}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLS}>Nationality</label>
          <input
            className={INPUT_CLS}
            placeholder="United States"
            defaultValue="United States"
            {...register('nationality')}
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>Password</label>
            <input
              type="password"
              className={INPUT_CLS}
              placeholder="Min. 8 characters"
              {...register('password', {
                required: 'Password is required',
                minLength: { value: 8, message: 'At least 8 characters' },
              })}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Confirm password</label>
            <input
              type="password"
              className={INPUT_CLS}
              placeholder="Repeat password"
              {...register('confirmPassword', {
                validate: (val) => val === watch('password') || 'Passwords do not match',
              })}
            />
          </div>
        </div>
        {(errors.password || errors.confirmPassword) && (
          <p className="text-xs text-[#9E3E3E] dark:text-rose-400">
            {errors.password?.message || errors.confirmPassword?.message}
          </p>
        )}

        <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} w-full py-2.5 mt-2`}>
          {submitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <p className="text-xs text-center text-[#5B6472] dark:text-[#9CA8B8] mt-5">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-[#96712D] dark:text-[#DFC48C] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit } = useForm<{ email: string }>();

  const onSubmit = async (values: { email: string }) => {
    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', values);
      setMessage(res.data.message);
      if (res.data.previewResetToken) {
        setPreviewToken(res.data.previewResetToken);
      }
      showToast('info', 'Reset link issued', 'Follow the instructions to update your password.');
    } catch (err) {
      showToast('error', 'Request failed', getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your registered email to receive a secure 15-minute reset token."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className={LABEL_CLS}>Account email</label>
          <input
            type="email"
            required
            className={INPUT_CLS}
            placeholder="name@stayscape.hotel"
            {...register('email', { required: true })}
          />
        </div>
        <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} w-full py-2.5`}>
          <KeyRound className="w-4 h-4" />
          <span>{submitting ? 'Generating...' : 'Send reset link'}</span>
        </button>
      </form>

      {message && (
        <div className="mt-5 p-4 rounded-lg border border-[#DDD3C3] dark:border-[#1E3554] bg-white dark:bg-[#0F1F35] space-y-2.5">
          <p className="text-xs text-[#4A5463] dark:text-[#C5D0DF] leading-relaxed">{message}</p>
          {previewToken && (
            <div className="pt-2 border-t border-[#EFE9DF] dark:border-[#1B314E]">
              <p className="text-[11px] text-[#6E7A8A] dark:text-[#8E9EB3] mb-1">
                Preview reset token (valid 15 minutes):
              </p>
              <code className="block text-xs font-mono bg-[#F5F0E8] dark:bg-[#0B192C] px-2.5 py-2 rounded break-all">
                {previewToken}
              </code>
              <button
                type="button"
                onClick={() => navigate(`/reset-password?token=${encodeURIComponent(previewToken)}`)}
                className="text-xs font-medium text-[#96712D] dark:text-[#DFC48C] hover:underline mt-2 cursor-pointer"
              >
                Continue to reset password →
              </button>
            </div>
          )}
        </div>
      )}

      <p className="text-xs text-center text-[#5B6472] dark:text-[#9CA8B8] mt-5">
        <Link to="/login" className="text-[#96712D] dark:text-[#DFC48C] hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { register, handleSubmit } = useForm<{ token: string; newPassword: string }>({
    defaultValues: { token: params.get('token') || '', newPassword: '' },
  });

  const onSubmit = async (values: { token: string; newPassword: string }) => {
    setError('');
    setSubmitting(true);
    try {
      await api.post('/auth/reset-password', values);
      showToast('success', 'Password updated', 'You can now sign in with your new password.');
      navigate('/login');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Paste your reset token and choose a strong password."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {error && (
          <div className="px-3.5 py-2.5 rounded-lg border border-[#9E3E3E]/30 bg-[#9E3E3E]/8 text-xs text-[#9E3E3E] dark:text-rose-300">
            {error}
          </div>
        )}
        <div>
          <label className={LABEL_CLS}>Reset token</label>
          <input
            required
            className={`${INPUT_CLS} font-mono text-xs`}
            placeholder="Paste reset token"
            {...register('token', { required: true })}
          />
        </div>
        <div>
          <label className={LABEL_CLS}>New password</label>
          <input
            type="password"
            required
            minLength={8}
            className={INPUT_CLS}
            placeholder="Minimum 8 characters"
            {...register('newPassword', { required: true, minLength: 8 })}
          />
        </div>
        <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} w-full py-2.5`}>
          {submitting ? 'Updating...' : 'Update password'}
        </button>
      </form>
      <p className="text-xs text-center text-[#5B6472] dark:text-[#9CA8B8] mt-5">
        <Link to="/login" className="text-[#96712D] dark:text-[#DFC48C] hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}
