import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import type { AuthStatusResponse, ForgotPasswordResponse } from '../../shared/types';

interface OwnerAuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (token: string, message?: string) => void;
}

type AuthView = 'loading' | 'setup' | 'login' | 'forgot-phone' | 'forgot-verify';

export function OwnerAuthModal({ open, onClose, onAuthenticated }: OwnerAuthModalProps) {
  const [view, setView] = useState<AuthView>('loading');
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);

  const [phone, setPhone] = useState('96201 83101');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpInfo, setOtpInfo] = useState<ForgotPasswordResponse | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    setError('');
    setNotice('');
    setPassword('');
    setConfirmPassword('');
    setOtp('');
    setOtpInfo(null);
    setView('loading');

    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((data: AuthStatusResponse) => {
        if (!active) return;
        setStatus(data);
        setView(data.setupRequired ? 'setup' : 'login');
      })
      .catch(() => {
        if (!active) return;
        setError('Could not check owner login status. Please try again.');
        setView('login');
      });

    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  if (!open) return null;

  const inputCls =
    'w-full border border-[#2E2E38] bg-[#141418] px-3 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#6E6A63] focus:border-[#D4A84F] focus:outline-none';

  async function handleSetup(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const resp = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not configure owner password.');
        return;
      }
      onAuthenticated(data.token, 'Owner password set. Welcome to Owner Edit Studio.');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Incorrect password.');
        return;
      }
      onAuthenticated(data.token, 'Signed in to Owner Edit Studio.');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const resp = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not send OTP.');
        return;
      }
      setOtpInfo(data as ForgotPasswordResponse);
      setCooldown(data.cooldownSeconds || 30);
      setPassword('');
      setConfirmPassword('');
      setOtp('');
      setView('forgot-verify');
    } catch {
      setError('Network error while requesting OTP.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetWithOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (otp.replace(/\D/g, '').length !== 6) {
      setError('Enter the 6-digit OTP code.');
      return;
    }
    if (password.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const resp = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp, newPassword: password }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Invalid or expired OTP.');
        return;
      }
      onAuthenticated(data.token, 'Password reset complete. Signed in as Owner.');
    } catch {
      setError('Network error while resetting password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="gm-animate-fade fixed inset-0 z-50 flex items-center justify-center bg-[#09090C]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Owner Login"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="gm-animate-pop relative w-full max-w-md border border-[#2E2E38] bg-[#1B1B21] p-7 text-[#F5F2EB]">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center text-[#A7A29A] hover:text-[#F5F2EB]"
          aria-label="Close owner login"
        >
          <X className="h-4 w-4" />
        </button>

        {view === 'loading' && (
          <div className="py-12 text-center text-sm text-[#A7A29A]">Checking owner access…</div>
        )}

        {view === 'setup' && (
          <form onSubmit={handleSetup}>
            <div className="flex items-center gap-2 text-xs text-[#D4A84F]">
              <ShieldCheck className="h-4 w-4" />
              First-Time Owner Setup
            </div>
            <h2 className="mt-1.5 font-display text-3xl font-semibold text-[#F5F2EB]">
              Set Owner Password
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A7A29A]">
              Create the password for managing Geetha Metals products, photos, video, orders, and store info. Bound to
              registered phone <span className="font-mono text-[#F5F2EB]">{status?.maskedPhone || '+91 ••••• 83101'}</span>.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">
                  Registered Owner Phone Number
                </label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="96201 83101"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">Create Password</label>
                <div className="relative">
                  <input
                    required
                    minLength={8}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className={`${inputCls} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute inset-y-0 right-0 px-3 text-[#A7A29A] hover:text-[#F5F2EB]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">Confirm Password</label>
                <input
                  required
                  minLength={8}
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className={inputCls}
                />
              </div>
            </div>

            {error && (
              <div className="mt-4 border border-[#B94A48]/50 bg-[#B94A48]/15 px-3 py-2 text-xs text-[#F2A4A2]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-6 w-full bg-[#D4A84F] py-3 text-sm font-semibold text-[#141418] transition-colors hover:bg-[#E3BA68] disabled:bg-[#2E2E38] disabled:text-[#7C776F]"
            >
              {busy ? 'Saving Password…' : 'Save & Open Owner Studio'}
            </button>
          </form>
        )}

        {view === 'login' && (
          <form onSubmit={handleLogin}>
            <div className="flex items-center gap-2 text-xs text-[#A7A29A]">
              <Lock className="h-3.5 w-3.5 text-[#D4A84F]" />
              Geetha Metals · Owner Access
            </div>
            <h2 className="mt-1.5 font-display text-3xl font-semibold text-[#F5F2EB]">Owner Sign In</h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A7A29A]">
              Enter your owner password to edit products, media slots, prices, orders, and store info.
            </p>

            <div className="mt-5">
              <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">Owner Password</label>
              <div className="relative">
                <input
                  required
                  autoFocus
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter owner password"
                  className={`${inputCls} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute inset-y-0 right-0 px-3 text-[#A7A29A] hover:text-[#F5F2EB]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {notice && (
              <div className="mt-3 border border-[#D4A84F]/40 bg-[#D4A84F]/10 px-3 py-2 text-xs text-[#F5F2EB]">
                {notice}
              </div>
            )}

            {error && (
              <div className="mt-3 border border-[#B94A48]/50 bg-[#B94A48]/15 px-3 py-2 text-xs text-[#F2A4A2]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-5 w-full bg-[#D4A84F] py-3 text-sm font-semibold text-[#141418] transition-colors hover:bg-[#E3BA68] disabled:bg-[#2E2E38] disabled:text-[#7C776F]"
            >
              {busy ? 'Signing In…' : 'Sign In'}
            </button>

            <div className="mt-4 flex items-center justify-between border-t border-[#2E2E38] pt-4 text-xs">
              <span className="text-[#A7A29A]">Lost access?</span>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setView('forgot-phone');
                }}
                className="font-medium text-[#D4A84F] underline underline-offset-4 hover:text-[#E3BA68]"
              >
                Forgot password? Reset via OTP
              </button>
            </div>
          </form>
        )}

        {view === 'forgot-phone' && (
          <form onSubmit={handleSendOtp}>
            <button
              type="button"
              onClick={() => {
                setError('');
                setView('login');
              }}
              className="mb-3 inline-flex items-center gap-1 text-xs text-[#A7A29A] hover:text-[#F5F2EB]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </button>

            <div className="flex items-center gap-2 text-xs text-[#D4A84F]">
              <KeyRound className="h-3.5 w-3.5" />
              Password Recovery
            </div>
            <h2 className="mt-1.5 font-display text-3xl font-semibold text-[#F5F2EB]">Reset via Phone OTP</h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A7A29A]">
              Enter the registered Geetha Metals owner mobile number ({status?.maskedPhone || '+91 ••••• 83101'}) to
              receive a 6-digit verification code.
            </p>

            <div className="mt-5">
              <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">Registered Phone Number</label>
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="96201 83101"
                className={`${inputCls} font-mono`}
              />
            </div>

            {status && !status.smsConfigured && (
              <div className="mt-3 border border-[#2E2E38] bg-[#22222A] px-3 py-2 text-[11px] leading-relaxed text-[#CFCAC0]">
                SMS gateway credentials (Twilio or Fast2SMS) are not configured yet, so a preview OTP code will be
                shown here for testing the reset flow.
              </div>
            )}

            {error && (
              <div className="mt-3 border border-[#B94A48]/50 bg-[#B94A48]/15 px-3 py-2 text-xs text-[#F2A4A2]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-5 w-full bg-[#D4A84F] py-3 text-sm font-semibold text-[#141418] transition-colors hover:bg-[#E3BA68] disabled:bg-[#2E2E38] disabled:text-[#7C776F]"
            >
              {busy ? 'Sending OTP…' : 'Send OTP to +91 96201 83101'}
            </button>
          </form>
        )}

        {view === 'forgot-verify' && (
          <form onSubmit={handleResetWithOtp}>
            <button
              type="button"
              onClick={() => {
                setError('');
                setView('forgot-phone');
              }}
              className="mb-3 inline-flex items-center gap-1 text-xs text-[#A7A29A] hover:text-[#F5F2EB]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Change Phone Number
            </button>

            <h2 className="font-display text-3xl font-semibold text-[#F5F2EB]">Enter OTP &amp; New Password</h2>
            <p className="mt-1.5 text-xs text-[#A7A29A]">
              Code generated for <span className="font-mono text-[#F5F2EB]">{otpInfo?.maskedPhone}</span> (valid for 5
              minutes).
            </p>

            {otpInfo?.deliveryMode === 'preview' && otpInfo.previewOtp && (
              <div className="mt-3 border border-[#D4A84F] bg-[#D4A84F]/10 px-3.5 py-2.5 text-xs text-[#F5F2EB]">
                <div className="font-medium text-[#D4A84F]">Preview OTP (SMS gateway not configured)</div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="font-mono text-lg font-semibold tracking-widest tabular-nums">
                    {otpInfo.previewOtp}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOtp(otpInfo.previewOtp || '')}
                    className="text-xs font-medium text-[#D4A84F] underline underline-offset-2 hover:text-[#E3BA68]"
                  >
                    Fill code
                  </button>
                </div>
              </div>
            )}

            {otpInfo?.deliveryMode === 'sms' && (
              <div className="mt-3 border border-[#2E2E38] bg-[#22222A] px-3 py-2 text-xs text-[#F5F2EB]">
                SMS sent to {otpInfo.maskedPhone}. Check your messages for the 6-digit code.
              </div>
            )}

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">6-Digit OTP Code</label>
                <input
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className={`${inputCls} font-mono text-base tracking-[0.25em] tabular-nums`}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">New Password</label>
                <input
                  required
                  minLength={8}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">Confirm New Password</label>
                <input
                  required
                  minLength={8}
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className={inputCls}
                />
              </div>
            </div>

            {error && (
              <div className="mt-3 border border-[#B94A48]/50 bg-[#B94A48]/15 px-3 py-2 text-xs text-[#F2A4A2]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-5 w-full bg-[#D4A84F] py-3 text-sm font-semibold text-[#141418] transition-colors hover:bg-[#E3BA68] disabled:bg-[#2E2E38] disabled:text-[#7C776F]"
            >
              {busy ? 'Resetting…' : 'Verify OTP & Reset Password'}
            </button>

            <div className="mt-3 text-center">
              <button
                type="button"
                disabled={cooldown > 0 || busy}
                onClick={() => handleSendOtp()}
                className="text-xs font-medium text-[#A7A29A] hover:text-[#F5F2EB] disabled:text-[#5C5852]"
              >
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
