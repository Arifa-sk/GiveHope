import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  HandHeart,
  Heart,
  KeyRound,
  MailCheck,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { apiFetch, readFileAsDataUrl, setAuthToken } from '../lib/api';
import { AppRoute, AuthConfig, User, UserRole } from '../types/givehope';
import { GiveHopeLogoMark } from '../components/NavbarAndFooter';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (opts: {
            client_id: string;
            callback: (res: { credential?: string }) => void;
          }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
          prompt: () => void;
        };
      };
    };
  }
}

interface AuthProps {
  authConfig: AuthConfig | null;
  onAuthSuccess: (user: User, token: string, targetRoute: AppRoute) => void;
  onNavigate: (r: AppRoute) => void;
}

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 text-sm border border-white/25 rounded-xl bg-[#101820]/65 text-white placeholder-[#D4DCE2]/55 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]';

const SELECT_CLASS =
  'w-full px-3.5 py-2.5 text-sm border border-white/25 rounded-xl bg-[#101820]/85 text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]';

const LABEL_CLASS = 'block text-xs font-semibold text-[#D4DCE2] mb-1.5';

export function ChooseRolePage({
  intent = 'signin',
  onNavigate,
}: {
  intent?: 'signin' | 'signup';
  onNavigate: (r: AppRoute) => void;
}) {
  const isSignup = intent === 'signup';
  const mode: 'signin' | 'register' = isSignup ? 'register' : 'signin';

  const roles = [
    {
      role: 'organizer',
      title: 'Organizers',
      icon: Building2,
      description: isSignup
        ? 'Register your orphanage, old age home, or trust and launch verified campaigns.'
        : 'Sign in to your Organization Page to manage campaigns, funds, and volunteers.',
      actionLabel: isSignup ? 'Sign Up as Organizer' : 'Sign In as Organizer',
      target: { page: 'auth-organizer', mode } as AppRoute,
      image: '/src/assets/images/campaign_medical_camp_1796002636618.jpg',
    },
    {
      role: 'donor',
      title: 'Donors',
      icon: Heart,
      description: isSignup
        ? 'Create a donor account with OTP verification to give safely and track impact.'
        : 'Sign in to your Donor Page to view receipts, saved causes, and giving impact.',
      actionLabel: isSignup ? 'Sign Up as Donor' : 'Sign In as Donor',
      target: { page: 'auth-donor', mode } as AppRoute,
      image: '/src/assets/images/org_food_relief_1796002636095.jpg',
    },
    {
      role: 'volunteer',
      title: 'Volunteers',
      icon: HandHeart,
      description: isSignup
        ? 'Register your volunteer profile to join community drives and student outreach.'
        : 'Sign in to browse open shifts, track applications, and serve locally.',
      actionLabel: isSignup ? 'Sign Up as Volunteer' : 'Sign In as Volunteer',
      target: { page: 'auth-volunteer', mode } as AppRoute,
      image: '/src/assets/images/hero_helping_hands_1796002634481.jpg',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="glass-card rounded-3xl p-6 sm:p-8 text-center max-w-2xl mx-auto mb-10 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#7DD3FC]">
          GiveHope – The Helping Hands
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-white text-balance">
          {isSignup ? 'Sign Up — Choose Your Role' : 'Sign In — Choose Your Role'}
        </h1>
        <p className="text-base sm:text-lg text-[#D4DCE2]">
          {isSignup
            ? 'Select a role below to create your account and verify your email.'
            : 'Select your role below to sign in to your GiveHope portal.'}
        </p>

        <div className="pt-2 flex items-center justify-center gap-3 text-xs sm:text-sm">
          <span className="text-[#D4DCE2]">
            {isSignup ? 'Already have an account?' : 'New to GiveHope?'}
          </span>
          <button
            type="button"
            onClick={() =>
              onNavigate({ page: 'choose-role', intent: isSignup ? 'signin' : 'signup' })
            }
            className="font-semibold text-[#7DD3FC] hover:text-[#BAE6FD] hover:underline underline-offset-4 bg-transparent p-0 border-0"
          >
            {isSignup ? 'Switch to Sign In' : 'Switch to Sign Up'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
        {roles.map((r) => {
          const Icon = r.icon;
          return (
            <div
              key={r.role}
              role="button"
              tabIndex={0}
              onClick={() => onNavigate(r.target)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigate(r.target);
                }
              }}
              className="glass-card glass-card-hover rounded-2xl overflow-hidden flex flex-col justify-between cursor-pointer text-left"
            >
              <div>
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={r.image}
                    alt={r.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#101820]/90 via-[#101820]/30 to-transparent" />
                  <div className="absolute bottom-4 left-5 w-11 h-11 rounded-xl bg-[#16A9E0] text-white flex items-center justify-center shadow-lg">
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>
                </div>
                <div className="p-6">
                  <h2 className="font-display text-2xl font-bold text-white">{r.title}</h2>
                  <p className="mt-2.5 text-sm text-[#D4DCE2] leading-relaxed">{r.description}</p>
                </div>
              </div>
              <div className="px-6 pb-6">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigate(r.target);
                  }}
                  className="w-full py-3 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl inline-flex items-center justify-center gap-2 shadow-md transition-colors"
                >
                  {r.actionLabel}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SplitAuthLayout({
  image,
  headline,
  message,
  badge,
  children,
  wide = false,
}: {
  image: string;
  headline: string;
  message: string;
  badge: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={`${wide ? 'max-w-6xl' : 'max-w-5xl'} mx-auto px-4 sm:px-6 lg:px-8 py-10`}>
      <div className="glass-card rounded-3xl overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12">
        {/* Left Inspirational Photo Panel */}
        <div
          className={`${
            wide ? 'lg:col-span-4' : 'lg:col-span-5'
          } relative min-h-[260px] lg:min-h-[560px] bg-[#101820] text-white p-8 flex flex-col justify-between`}
        >
          <img
            src={image}
            alt="Community care and support"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#101820]/70 via-[#101820]/50 to-[#101820]/85"
          />

          <div className="relative flex items-center gap-2.5">
            <GiveHopeLogoMark />
            <div className="leading-none">
              <p className="font-display text-base font-bold text-white">
                Give<span className="text-[#7DD3FC]">Hope</span>
              </p>
              <p className="text-[10px] tracking-wider uppercase text-[#7DD3FC]">The Helping Hands</p>
            </div>
          </div>

          <div className="relative space-y-4 my-8 lg:my-0">
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">
              {badge}
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">{headline}</h2>
            <p className="text-sm text-[#E2E8F0] leading-relaxed">{message}</p>
          </div>

          <div className="relative pt-4 border-t border-white/20 flex items-center gap-2 text-xs text-[#E2E8F0]">
            <ShieldCheck className="w-4 h-4 text-[#7DD3FC] shrink-0" aria-hidden="true" />
            <span>Verified charities · OTP email security · Transparent impact</span>
          </div>
        </div>

        {/* Right Translucent Glass Form Panel */}
        <div className={`${wide ? 'lg:col-span-8' : 'lg:col-span-7'} bg-[#101820]/45 backdrop-blur-md text-white p-6 sm:p-10`}>
          {children}
        </div>
      </div>
    </div>
  );
}

function EmailOtpVerificationView({
  roleLabel,
  email,
  image,
  initialMessage,
  initialDemoOtp,
  verifiedSubtext,
  onContinueToSignIn,
}: {
  roleLabel: string;
  email: string;
  image: string;
  initialMessage?: string;
  initialDemoOtp?: string;
  verifiedSubtext: string;
  onContinueToSignIn: () => void;
}) {
  const [otp, setOtp] = useState('');
  const [demoOtp, setDemoOtp] = useState(initialDemoOtp || '');
  const [info, setInfo] = useState(initialMessage || 'Enter the 6-digit verification OTP sent to your email.');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verified, setVerified] = useState(false);

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiFetch<{ token: string; user: User }>('/api/auth/verify-email-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp }),
      });
      setVerified(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    try {
      const res = await apiFetch<{ message: string; demoOtpPreview?: string }>('/api/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setInfo(res.message);
      if (res.demoOtpPreview) setDemoOtp(res.demoOtpPreview);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (verified) {
    return (
      <SplitAuthLayout
        image={image}
        badge={`${roleLabel} verified`}
        headline="Your email is verified and ready."
        message="You can now sign in with your credentials to access your dedicated GiveHope dashboard."
      >
        <div className="py-6 space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-[#16A9E0]/20 border border-[#16A9E0]/60 flex items-center justify-center text-[#7DD3FC]">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Account Created &amp; Verified!
            </h1>
            <p className="text-sm sm:text-base text-[#D4DCE2] leading-relaxed">
              Your email <strong className="text-white">{email}</strong> has been successfully verified for your{' '}
              <strong className="text-[#7DD3FC]">{roleLabel}</strong> account.
            </p>
            <p className="text-xs sm:text-sm text-[#D4DCE2]/85 leading-relaxed">
              {verifiedSubtext}
            </p>
          </div>

          <button
            type="button"
            onClick={onContinueToSignIn}
            className="w-full py-3 px-6 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl inline-flex items-center justify-center gap-2 shadow-lg transition-colors"
          >
            Continue to {roleLabel} Sign In
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </SplitAuthLayout>
    );
  }

  return (
    <SplitAuthLayout
      image={image}
      badge="email & otp verification"
      headline="Verify your email to activate sign-in."
      message="We protect every GiveHope account with a quick 6-digit OTP verification step before you sign in."
    >
      <form onSubmit={handleVerifyOtp} className="space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/25 flex items-center justify-center text-[#7DD3FC]">
          <MailCheck className="w-6 h-6" aria-hidden="true" />
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Verify Your Email</h1>
        <p className="text-sm text-[#D4DCE2]">
          Enter the 6-digit verification OTP sent to <strong className="text-white">{email}</strong>.
        </p>

        {info && (
          <div className="text-xs text-[#BAE6FD] bg-[#16A9E0]/15 border border-[#16A9E0]/40 p-3 rounded-xl">
            {info}
          </div>
        )}
        {demoOtp && (
          <div className="text-xs text-amber-200 bg-amber-500/15 border border-amber-400/40 p-3 rounded-xl">
            Sandbox Verification Code: <strong className="font-mono text-sm tracking-widest">{demoOtp}</strong>
          </div>
        )}

        <div>
          <label className={LABEL_CLASS}>6-Digit OTP Code</label>
          <input
            type="text"
            required
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            placeholder="123456"
            className={`${INPUT_CLASS} font-mono tracking-widest text-center text-base`}
          />
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/50 text-xs text-red-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl shadow-md disabled:opacity-50"
        >
          {loading ? 'Verifying Code...' : 'Verify OTP & Continue'}
        </button>

        <button
          type="button"
          onClick={handleResend}
          className="w-full text-xs font-semibold text-[#7DD3FC] hover:text-[#BAE6FD] hover:underline bg-transparent py-1"
        >
          Resend Verification Code
        </button>
      </form>
    </SplitAuthLayout>
  );
}

function ForgotPasswordModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleRequest = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; demoOtpPreview?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(res.message);
      if (res.demoOtpPreview) setDemoCode(res.demoOtpPreview);
      setStep('reset');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code, newPassword }),
      });
      setMessage(res.message);
      setTimeout(() => {
        onClose();
        setStep('request');
      }, 1200);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-[#15202B] text-white rounded-2xl border border-white/20 max-w-md w-full p-6 shadow-2xl">
        <h2 className="font-display text-xl font-bold text-white">Reset Your Password</h2>
        {step === 'request' ? (
          <form onSubmit={handleRequest} className="mt-4 space-y-4">
            <p className="text-sm text-[#D4DCE2]">Enter your registered email address to receive a 6-digit reset code.</p>
            <div>
              <label className={LABEL_CLASS}>Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            {error && <p className="text-xs text-red-300">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold text-[#D4DCE2] hover:text-white">
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl disabled:opacity-50"
              >
                {loading ? 'Sending...' : 'Send Reset Code'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleReset} className="mt-4 space-y-4">
            {message && <p className="text-xs text-[#BAE6FD] bg-[#16A9E0]/15 border border-[#16A9E0]/40 p-2.5 rounded-lg">{message}</p>}
            {demoCode && (
              <p className="text-xs text-amber-200 bg-amber-500/15 border border-amber-400/40 p-2.5 rounded-lg">
                Sandbox Email Preview Code: <strong className="font-mono">{demoCode}</strong>
              </p>
            )}
            <div>
              <label className={LABEL_CLASS}>6-Digit Code</label>
              <input
                type="text"
                required
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>New Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            {error && <p className="text-xs text-red-300">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold text-[#D4DCE2] hover:text-white">
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl disabled:opacity-50"
              >
                {loading ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function RoleSignInForm({
  role,
  title,
  subtitle,
  demoEmail,
  prefillEmail = '',
  createLabel,
  authConfig,
  image,
  headline,
  message,
  onSwitchToRegister,
  onNeedsVerification,
  onSuccess,
  onNavigate,
}: {
  role: 'volunteer' | 'donor' | 'organizer';
  title: string;
  subtitle: string;
  demoEmail: string;
  prefillEmail?: string;
  createLabel: string;
  authConfig: AuthConfig | null;
  image: string;
  headline: string;
  message: string;
  onSwitchToRegister: () => void;
  onNeedsVerification?: (unverifiedEmail: string, demoOtp?: string) => void;
  onSuccess: (user: User, token: string) => void;
  onNavigate: (r: AppRoute) => void;
}) {
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsVerifyEmail, setNeedsVerifyEmail] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefillEmail) setEmail(prefillEmail);
  }, [prefillEmail]);

  useEffect(() => {
    if (!authConfig?.googleConfigured || !authConfig.googleClientId) return;

    let cancelled = false;
    const initGoogle = () => {
      if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: authConfig.googleClientId,
        callback: async (response) => {
          if (!response.credential) return;
          setError('');
          setLoading(true);
          try {
            const res = await apiFetch<{ token: string; user: User }>('/api/auth/google', {
              method: 'POST',
              body: JSON.stringify({ credential: response.credential, role }),
            });
            onSuccess(res.user, res.token);
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setLoading(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 340,
      });
    };

    if (window.google?.accounts?.id) {
      initGoogle();
    } else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initGoogle;
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
    };
  }, [authConfig?.googleConfigured, authConfig?.googleClientId, role]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNeedsVerifyEmail('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, role }),
      });
      onSuccess(res.user, res.token);
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      if (msg.toLowerCase().includes('verify your email')) {
        setNeedsVerifyEmail(email.trim().toLowerCase());
      }
    } finally {
      setLoading(false);
    }
  };

  const handleStartOtpFromLogin = async () => {
    if (!needsVerifyEmail || !onNeedsVerification) return;
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; demoOtpPreview?: string }>('/api/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email: needsVerifyEmail }),
      });
      onNeedsVerification(needsVerifyEmail, res.demoOtpPreview);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleClick = () => {
    if (!authConfig?.googleConfigured) {
      setError(
        'Google Sign-In requires GOOGLE_CLIENT_ID in environment secrets. Please sign in with email & password or click Fill Demo below.'
      );
      return;
    }
    window.google?.accounts?.id?.prompt();
  };

  return (
    <SplitAuthLayout
      image={image}
      badge={`${role} sign in`}
      headline={headline}
      message={message}
    >
      <button
        type="button"
        onClick={() => onNavigate({ page: 'choose-role', intent: 'signin' })}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4DCE2] hover:text-white mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        Back to Choose Your Role
      </button>

      <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">{title}</h1>
      <p className="mt-1.5 text-sm text-[#D4DCE2]">{subtitle}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className={LABEL_CLASS}>Email Address</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-[#D4DCE2]">Password</label>
            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              className="text-xs font-semibold text-[#7DD3FC] hover:underline"
            >
              Forgot Password?
            </button>
          </div>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            className={INPUT_CLASS}
          />
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/50 text-xs text-red-200 space-y-2">
            <p>{error}</p>
            {needsVerifyEmail && onNeedsVerification && (
              <button
                type="button"
                onClick={handleStartOtpFromLogin}
                className="font-semibold text-[#7DD3FC] hover:underline"
              >
                Send Verification OTP to {needsVerifyEmail}
              </button>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl shadow-md disabled:opacity-50"
        >
          {loading ? 'Signing In...' : 'Sign In'}
        </button>
      </form>

      <div className="mt-4">
        {authConfig?.googleConfigured ? (
          <div ref={googleBtnRef} className="flex justify-center" />
        ) : (
          <button
            type="button"
            onClick={handleGoogleClick}
            className="w-full py-2.5 text-sm font-medium text-white bg-transparent hover:bg-white/10 border border-white/25 rounded-xl"
          >
            Continue with Google
          </button>
        )}
      </div>

      <div className="mt-6 pt-4 border-t border-white/15 flex items-center justify-between text-xs">
        <span className="text-[#D4DCE2]">New here?</span>
        <button type="button" onClick={onSwitchToRegister} className="font-semibold text-[#7DD3FC] hover:underline">
          {createLabel}
        </button>
      </div>

      <div className="mt-4 p-3 rounded-xl bg-white/5 border border-white/15 flex items-center justify-between gap-2 text-xs">
        <div className="text-[#D4DCE2] truncate">
          Demo account: <span className="font-mono text-white">{demoEmail}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setEmail(demoEmail);
            setPassword('GiveHope@2026');
          }}
          className="px-2.5 py-1 font-semibold text-[#7DD3FC] bg-[#16A9E0]/20 border border-[#16A9E0]/50 rounded-lg hover:bg-[#16A9E0]/35 shrink-0"
        >
          Fill Demo
        </button>
      </div>

      <ForgotPasswordModal open={forgotOpen} onClose={() => setForgotOpen(false)} />
    </SplitAuthLayout>
  );
}

export function VolunteerAuthPage({
  initialMode = 'signin',
  authConfig,
  onAuthSuccess,
  onNavigate,
}: AuthProps & { initialMode?: 'signin' | 'register' }) {
  const [mode, setMode] = useState<'signin' | 'register' | 'verify-otp'>(initialMode);
  const [prefillEmail, setPrefillEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [location, setLocation] = useState('');
  const [skills, setSkills] = useState('');
  const [availability, setAvailability] = useState('Weekends (Saturday & Sunday)');
  const [avatarDataUrl, setAvatarDataUrl] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  if (mode === 'signin') {
    return (
      <RoleSignInForm
        role="volunteer"
        title="Volunteer Sign In"
        subtitle="Sign in to join opportunities, track applications, and serve your community."
        demoEmail="volunteer@givehope.org"
        prefillEmail={prefillEmail}
        createLabel="Sign Up as Volunteer"
        authConfig={authConfig}
        image="/src/assets/images/hero_helping_hands_1796002634481.jpg"
        headline="Every hour you give builds someone's tomorrow."
        message="Join verified charities on the ground — from weekend food drives and book donations to healthcare camps."
        onSwitchToRegister={() => setMode('register')}
        onNeedsVerification={(unverifiedEmail, code) => {
          setEmail(unverifiedEmail);
          if (code) setDemoOtp(code);
          setMode('verify-otp');
        }}
        onSuccess={(user, token) => onAuthSuccess(user, token, { page: 'dashboard-volunteer' })}
        onNavigate={onNavigate}
      />
    );
  }

  if (mode === 'verify-otp') {
    return (
      <EmailOtpVerificationView
        roleLabel="Volunteer"
        email={email}
        image="/src/assets/images/hero_helping_hands_1796002634481.jpg"
        initialMessage={info}
        initialDemoOtp={demoOtp}
        verifiedSubtext="Continue to Volunteer Sign In to browse opportunities and manage your volunteer profile."
        onContinueToSignIn={() => {
          setPrefillEmail(email);
          setMode('signin');
        }}
      />
    );
  }

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{
        verificationRequired: boolean;
        email: string;
        message: string;
        demoOtpPreview?: string;
      }>('/api/auth/register/volunteer', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          email,
          phone,
          password,
          confirmPassword,
          location,
          skills,
          availability,
          avatarDataUrl,
        }),
      });
      setInfo(res.message);
      if (res.demoOtpPreview) setDemoOtp(res.demoOtpPreview);
      setMode('verify-otp');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SplitAuthLayout
      wide
      image="/src/assets/images/hero_helping_hands_1796002634481.jpg"
      badge="volunteer sign up"
      headline="Lend your hands to verified community work."
      message="Create your volunteer profile, verify your email via OTP, and apply to community service drives."
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'choose-role', intent: 'signup' })}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4DCE2] hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Choose Your Role
        </button>
        <button
          type="button"
          onClick={() => setMode('signin')}
          className="text-xs font-semibold text-[#7DD3FC] hover:underline"
        >
          Already registered? Sign In
        </button>
      </div>

      <form onSubmit={handleRegister} className="space-y-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Sign Up as a Volunteer</h1>
        <p className="text-sm text-[#D4DCE2]">
          Complete your volunteer registration. You will receive an email OTP to verify your account before signing in.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Phone Number *</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>City / Location *</label>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Bengaluru, Karnataka"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Password (min 8 chars) *</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Confirm Password *</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS}>Skills or Interests *</label>
          <input
            type="text"
            required
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="e.g., Teaching, Food Packaging, First Aid, Event Logistics"
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Availability *</label>
            <select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className={SELECT_CLASS}
            >
              <option className="bg-[#101820] text-white">Weekends (Saturday &amp; Sunday)</option>
              <option className="bg-[#101820] text-white">Weekdays (Morning)</option>
              <option className="bg-[#101820] text-white">Weekdays (Evening)</option>
              <option className="bg-[#101820] text-white">Flexible / Full Week</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Profile Photo (Optional)</label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) {
                  try {
                    setAvatarDataUrl(await readFileAsDataUrl(file));
                  } catch (err) {
                    setError((err as Error).message);
                  }
                }
              }}
              className="w-full text-xs text-[#D4DCE2] file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border file:border-white/20 file:bg-white/10 file:text-white file:font-semibold"
            />
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/50 text-xs text-red-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl shadow-md disabled:opacity-50"
        >
          {loading ? 'Sending Verification OTP...' : 'Create Account & Send OTP'}
        </button>
      </form>
    </SplitAuthLayout>
  );
}

export function DonorAuthPage({
  initialMode = 'signin',
  authConfig,
  onAuthSuccess,
  onNavigate,
}: AuthProps & { initialMode?: 'signin' | 'register' }) {
  const [mode, setMode] = useState<'signin' | 'register' | 'verify-otp'>(initialMode);
  const [prefillEmail, setPrefillEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [location, setLocation] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  if (mode === 'signin') {
    return (
      <RoleSignInForm
        role="donor"
        title="Donor Sign In"
        subtitle="Sign in to open your Donor Page, track donations, download receipts, and review organizations."
        demoEmail="donor@givehope.org"
        prefillEmail={prefillEmail}
        createLabel="Sign Up as Donor"
        authConfig={authConfig}
        image="/src/assets/images/org_food_relief_1796002636095.jpg"
        headline="Your generosity creates ripples of lasting hope."
        message="Support admin-verified non-profits, receive official PDF receipts, and watch your real-world community impact grow."
        onSwitchToRegister={() => setMode('register')}
        onNeedsVerification={(unverifiedEmail, code) => {
          setEmail(unverifiedEmail);
          if (code) setDemoOtp(code);
          setMode('verify-otp');
        }}
        onSuccess={(user, token) => onAuthSuccess(user, token, { page: 'dashboard-donor' })}
        onNavigate={onNavigate}
      />
    );
  }

  if (mode === 'verify-otp') {
    return (
      <EmailOtpVerificationView
        roleLabel="Donor"
        email={email}
        image="/src/assets/images/org_food_relief_1796002636095.jpg"
        initialMessage={info}
        initialDemoOtp={demoOtp}
        verifiedSubtext="Continue to Donor Sign In to open your Donor Page, explore verified trusts, and track receipts."
        onContinueToSignIn={() => {
          setPrefillEmail(email);
          setMode('signin');
        }}
      />
    );
  }

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{
        verificationRequired: boolean;
        email: string;
        message: string;
        demoOtpPreview?: string;
      }>('/api/auth/register/donor', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, phone, password, confirmPassword, location }),
      });
      setInfo(res.message);
      if (res.demoOtpPreview) setDemoOtp(res.demoOtpPreview);
      setMode('verify-otp');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SplitAuthLayout
      wide
      image="/src/assets/images/org_food_relief_1796002636095.jpg"
      badge="donor sign up"
      headline="Join thousands making verified impact."
      message="Create your donor profile to support food kitchens, education trusts, orphanages, and elderly care homes."
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'choose-role', intent: 'signup' })}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4DCE2] hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Choose Your Role
        </button>
        <button
          type="button"
          onClick={() => setMode('signin')}
          className="text-xs font-semibold text-[#7DD3FC] hover:underline"
        >
          Already registered? Sign In
        </button>
      </div>

      <form onSubmit={handleRegister} className="space-y-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Sign Up as a Donor</h1>
        <p className="text-sm text-[#D4DCE2]">
          We verify your email via OTP so your donation receipts and impact profile remain secure.
        </p>

        <div>
          <label className={LABEL_CLASS}>Full Name *</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Phone Number *</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>
        <div>
          <label className={LABEL_CLASS}>Location *</label>
          <input
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g., Pune, Maharashtra"
            className={INPUT_CLASS}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Password (min 8 chars) *</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Confirm Password *</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/50 text-xs text-red-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl shadow-md disabled:opacity-50"
        >
          {loading ? 'Sending Verification OTP...' : 'Create Account & Send Email OTP'}
        </button>
      </form>
    </SplitAuthLayout>
  );
}

export function OrganizerAuthPage({
  initialMode = 'signin',
  authConfig,
  onAuthSuccess,
  onNavigate,
}: AuthProps & { initialMode?: 'signin' | 'register' }) {
  const [mode, setMode] = useState<'signin' | 'register' | 'verify-otp'>(initialMode);
  const [prefillEmail, setPrefillEmail] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [demoOtp, setDemoOtp] = useState('');

  // Personal
  const [organizerName, setOrganizerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Org details
  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState('Public Charitable Trust');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [orgPhone, setOrgPhone] = useState('');
  const [orgEmail, setOrgEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Education');

  // Bank details
  const [bankAccountHolder, setBankAccountHolder] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [bankName, setBankName] = useState('');

  // Documents
  const [regCertDoc, setRegCertDoc] = useState<{ fileName: string; dataUrl: string } | null>(null);
  const [idProofDoc, setIdProofDoc] = useState<{ fileName: string; dataUrl: string } | null>(null);
  const [bankDoc, setBankDoc] = useState<{ fileName: string; dataUrl: string } | null>(null);
  const [supportDoc, setSupportDoc] = useState<{ fileName: string; dataUrl: string } | null>(null);

  // Images
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [coverDataUrl, setCoverDataUrl] = useState('');
  const [galleryDataUrls, setGalleryDataUrls] = useState<string[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  if (mode === 'signin') {
    return (
      <RoleSignInForm
        role="organizer"
        title="Organizer Sign In"
        subtitle="Sign in to open your Organization Page, manage verification status, campaigns, and volunteers."
        demoEmail="organizer@givehope.org"
        prefillEmail={prefillEmail}
        createLabel="Register & Sign Up as Organizer"
        authConfig={authConfig}
        image="/src/assets/images/campaign_medical_camp_1796002636618.jpg"
        headline="Empower your community mission with transparent trust."
        message="Launch verified fundraising campaigns, mobilize local volunteers, and track bank-settled donor contributions."
        onSwitchToRegister={() => setMode('register')}
        onNeedsVerification={(unverifiedEmail, code) => {
          setEmail(unverifiedEmail);
          if (code) setDemoOtp(code);
          setMode('verify-otp');
        }}
        onSuccess={(user, token) => onAuthSuccess(user, token, { page: 'dashboard-organizer' })}
        onNavigate={onNavigate}
      />
    );
  }

  if (mode === 'verify-otp') {
    return (
      <EmailOtpVerificationView
        roleLabel="Organizer"
        email={email}
        image="/src/assets/images/campaign_medical_camp_1796002636618.jpg"
        initialMessage={submittedMsg}
        initialDemoOtp={demoOtp}
        verifiedSubtext="Your organization registration has been submitted for Admin review. Sign in to view your Organization Page and verification status."
        onContinueToSignIn={() => {
          setPrefillEmail(email);
          setMode('signin');
        }}
      />
    );
  }

  const handleFileUpload = async (
    file: File | undefined,
    setter: (v: { fileName: string; dataUrl: string }) => void
  ) => {
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setter({ fileName: file.name, dataUrl });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const documents = [
      regCertDoc ? { docType: 'registration_certificate', ...regCertDoc } : null,
      idProofDoc ? { docType: 'identity_proof', ...idProofDoc } : null,
      bankDoc ? { docType: 'bank_verification', ...bankDoc } : null,
      supportDoc ? { docType: 'supporting', ...supportDoc } : null,
    ].filter(Boolean);

    if (!regCertDoc || !idProofDoc || !bankDoc) {
      setError('Please upload all 3 mandatory verification documents (Registration Certificate, ID Proof, Bank Proof).');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{
        message: string;
        verificationRequired?: boolean;
        demoOtpPreview?: string;
      }>('/api/auth/register/organizer', {
        method: 'POST',
        body: JSON.stringify({
          organizerName,
          email,
          phone,
          password,
          confirmPassword,
          orgName,
          orgType,
          registrationNumber,
          address,
          city,
          state,
          pinCode,
          orgPhone,
          orgEmail,
          website,
          description,
          category,
          bankAccountHolder,
          bankAccountNumber,
          bankIfsc,
          bankName,
          documents,
          logoDataUrl,
          coverDataUrl,
          galleryDataUrls,
        }),
      });
      setSubmittedMsg(res.message);
      if (res.demoOtpPreview) setDemoOtp(res.demoOtpPreview);
      setMode('verify-otp');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'choose-role', intent: 'signup' })}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-transparent hover:bg-white/15 px-3.5 py-2 rounded-xl border border-white/25 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Choose Your Role
        </button>
        <button
          type="button"
          onClick={() => setMode('signin')}
          className="text-xs font-semibold text-[#7DD3FC] hover:underline"
        >
          Already registered? Organizer Sign In
        </button>
      </div>

      <form onSubmit={handleSubmit} className="glass-card rounded-3xl p-6 sm:p-10 space-y-8 shadow-2xl text-white">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">
            Organization Registration &amp; Organizer Sign Up
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            Register Your Organization
          </h1>
          <p className="mt-1.5 text-sm text-[#D4DCE2]">
            Submit your organization details and documents. After OTP email verification, sign in to view your Organization Page and approval status.
          </p>
        </div>

        {/* 1. Personal Details */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-white pb-2 border-b border-white/15">
            1. Authorized Representative Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS}>Organizer Full Name *</label>
              <input type="text" required value={organizerName} onChange={(e) => setOrganizerName(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Email *</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Phone Number *</label>
              <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className={INPUT_CLASS} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS}>Password (min 8 chars) *</label>
              <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Confirm Password *</label>
              <input type="password" required minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={INPUT_CLASS} />
            </div>
          </div>
        </section>

        {/* 2. Organization Details */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-white pb-2 border-b border-white/15">
            2. Organization Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS}>Organization Name *</label>
              <input type="text" required value={orgName} onChange={(e) => setOrgName(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Organization Type *</label>
              <select value={orgType} onChange={(e) => setOrgType(e.target.value)} className={SELECT_CLASS}>
                <option className="bg-[#101820] text-white">Public Charitable Trust</option>
                <option className="bg-[#101820] text-white">Registered Society</option>
                <option className="bg-[#101820] text-white">Section 8 Non-Profit Company</option>
                <option className="bg-[#101820] text-white">Community Foundation</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Registration Number *</label>
              <input type="text" required value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} className={INPUT_CLASS} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Street Address *</label>
              <input type="text" required value={address} onChange={(e) => setAddress(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>City *</label>
              <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>State &amp; PIN *</label>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" required placeholder="State" value={state} onChange={(e) => setState(e.target.value)} className={INPUT_CLASS} />
                <input type="text" required placeholder="PIN" value={pinCode} onChange={(e) => setPinCode(e.target.value)} className={INPUT_CLASS} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS}>Organization Phone *</label>
              <input type="tel" required value={orgPhone} onChange={(e) => setOrgPhone(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Organization Email *</label>
              <input type="email" required value={orgEmail} onChange={(e) => setOrgEmail(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Website (Optional)</label>
              <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." className={INPUT_CLASS} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS}>Main Cause / Category *</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={SELECT_CLASS}>
                <option className="bg-[#101820] text-white">Education</option>
                <option className="bg-[#101820] text-white">Food Relief</option>
                <option className="bg-[#101820] text-white">Elderly Care</option>
                <option className="bg-[#101820] text-white">Old Age Homes</option>
                <option className="bg-[#101820] text-white">Orphanages</option>
                <option className="bg-[#101820] text-white">Healthcare</option>
                <option className="bg-[#101820] text-white">Clean Water</option>
                <option className="bg-[#101820] text-white">Community Support</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Organization Description *</label>
              <textarea required rows={3} minLength={20} value={description} onChange={(e) => setDescription(e.target.value)} className={INPUT_CLASS} />
            </div>
          </div>
        </section>

        {/* 3. Bank & Verification Documents */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-white pb-2 border-b border-white/15">
            3. Bank Account &amp; Verification Documents
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className={LABEL_CLASS}>Account Holder Name *</label>
              <input type="text" required value={bankAccountHolder} onChange={(e) => setBankAccountHolder(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Bank Account Number *</label>
              <input type="text" required value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>IFSC Code *</label>
              <input type="text" required value={bankIfsc} onChange={(e) => setBankIfsc(e.target.value)} className={`${INPUT_CLASS} uppercase`} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Bank Name *</label>
              <input type="text" required value={bankName} onChange={(e) => setBankName(e.target.value)} className={INPUT_CLASS} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="p-3.5 rounded-xl border border-dashed border-white/30 bg-white/5 cursor-pointer hover:border-[#16A9E0]">
              <span className="flex items-center gap-2 text-xs font-semibold text-white">
                <Upload className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                Legal Registration Certificate (PDF/Image) *
              </span>
              <span className="block mt-1 text-xs text-[#D4DCE2]/80">
                {regCertDoc ? `Selected: ${regCertDoc.fileName}` : 'Choose file (max 5 MB)'}
              </span>
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => handleFileUpload(e.target.files?.[0], setRegCertDoc)}
              />
            </label>

            <label className="p-3.5 rounded-xl border border-dashed border-white/30 bg-white/5 cursor-pointer hover:border-[#16A9E0]">
              <span className="flex items-center gap-2 text-xs font-semibold text-white">
                <Upload className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                Identity Proof of Authorized Representative *
              </span>
              <span className="block mt-1 text-xs text-[#D4DCE2]/80">
                {idProofDoc ? `Selected: ${idProofDoc.fileName}` : 'Choose file (max 5 MB)'}
              </span>
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => handleFileUpload(e.target.files?.[0], setIdProofDoc)}
              />
            </label>

            <label className="p-3.5 rounded-xl border border-dashed border-white/30 bg-white/5 cursor-pointer hover:border-[#16A9E0]">
              <span className="flex items-center gap-2 text-xs font-semibold text-white">
                <Upload className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                Organization Bank Verification (Cancelled Cheque) *
              </span>
              <span className="block mt-1 text-xs text-[#D4DCE2]/80">
                {bankDoc ? `Selected: ${bankDoc.fileName}` : 'Choose file (max 5 MB)'}
              </span>
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => handleFileUpload(e.target.files?.[0], setBankDoc)}
              />
            </label>

            <label className="p-3.5 rounded-xl border border-dashed border-white/30 bg-white/5 cursor-pointer hover:border-[#16A9E0]">
              <span className="flex items-center gap-2 text-xs font-semibold text-white">
                <Upload className="w-4 h-4 text-[#D4DCE2]" aria-hidden="true" />
                Supporting Documents (80G / Annual Report - Optional)
              </span>
              <span className="block mt-1 text-xs text-[#D4DCE2]/80">
                {supportDoc ? `Selected: ${supportDoc.fileName}` : 'Choose file (max 5 MB)'}
              </span>
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => handleFileUpload(e.target.files?.[0], setSupportDoc)}
              />
            </label>
          </div>
        </section>

        {/* 4. Organization Images */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-white pb-2 border-b border-white/15">
            4. Organization Images
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS}>Organization Logo</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setLogoDataUrl(await readFileAsDataUrl(f));
                }}
                className="w-full text-xs text-[#D4DCE2] file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border file:border-white/20 file:bg-white/10 file:text-white"
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Cover Image</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setCoverDataUrl(await readFileAsDataUrl(f));
                }}
                className="w-full text-xs text-[#D4DCE2] file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border file:border-white/20 file:bg-white/10 file:text-white"
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Gallery Images (up to 4)</label>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const files = Array.from(e.target.files || []).slice(0, 4);
                  const urls = await Promise.all(files.map(readFileAsDataUrl));
                  setGalleryDataUrls(urls);
                }}
                className="w-full text-xs text-[#D4DCE2] file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border file:border-white/20 file:bg-white/10 file:text-white"
              />
            </div>
          </div>
        </section>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/50 text-xs text-red-200">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={() => setMode('signin')} className="px-4 py-2.5 text-sm font-medium text-[#D4DCE2] hover:text-white">
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl shadow-md disabled:opacity-50"
          >
            {loading ? 'Submitting & Sending OTP...' : 'Submit Organization & Verify Email'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function AdminLoginPage({
  authConfig,
  onAuthSuccess,
  onNavigate,
}: AuthProps) {
  const [fullName, setFullName] = useState('Platform Administrator');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const claimRequired = authConfig?.adminClaimRequired ?? false;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = claimRequired ? '/api/auth/admin/claim' : '/api/auth/login';
      const body = claimRequired
        ? { fullName, email, password }
        : { email, password, role: 'admin' as UserRole };
      const res = await apiFetch<{ token: string; user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user, res.token, { page: 'dashboard-admin' });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SplitAuthLayout
      image="/src/assets/images/campaign_clean_water_1796002635910.jpg"
      badge="restricted console"
      headline="Platform governance & NGO verification."
      message="Protected access for GiveHope administrators to review charity documents, approve campaigns, and moderate community reviews."
    >
      <button
        type="button"
        onClick={() => onNavigate({ page: 'home' })}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4DCE2] hover:text-white mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        Return to Home
      </button>

      <div className="flex items-center gap-2.5 text-white mb-2">
        <KeyRound className="w-5 h-5 text-[#7DD3FC]" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold">
          {claimRequired ? 'First-Run Admin Account Setup' : 'Authorized Admin Sign In'}
        </h1>
      </div>
      <p className="text-sm text-[#D4DCE2]">
        {claimRequired
          ? 'No administrator account has been claimed yet. Set the initial administrator credentials to lock and secure the Admin Dashboard.'
          : 'Restricted portal for platform administrators. Public admin registration is disabled.'}
      </p>

      {claimRequired && (
        <div className="mt-4 p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200 flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
          <span>This one-time setup locks immediately after claiming, or whenever ADMIN_PASSCODE is configured in Secrets.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {claimRequired && (
          <div>
            <label className={LABEL_CLASS}>Administrator Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        )}
        <div>
          <label className={LABEL_CLASS}>Administrator Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@givehope.org"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>
            {claimRequired ? 'Create Admin Password (min 8 chars)' : 'Administrator Password / Passcode'}
          </label>
          <input
            type="password"
            required
            minLength={claimRequired ? 8 : 1}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/50 text-xs text-red-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl shadow-md disabled:opacity-50"
        >
          {loading ? 'Verifying...' : claimRequired ? 'Claim Admin Access & Open Console' : 'Sign In to Admin Console'}
        </button>
      </form>
    </SplitAuthLayout>
  );
}
