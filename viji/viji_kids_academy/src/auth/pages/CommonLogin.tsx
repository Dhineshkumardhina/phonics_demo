import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Lock, Mail, Eye, EyeOff, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../../app/providers';
import { getRoleDashboardPath } from '../../security/roleUtils';
import { PortalSwitcher } from '../components/PortalSwitcher';

const loginSchema = z.object({
  identifier: z.string().min(1, 'Please enter your Email or Student ID'),
  password: z.string().min(1, 'Please enter your password'),
  rememberMe: z.boolean(),
});

type LoginFormData = z.infer<typeof loginSchema>;

export const CommonLogin: React.FC = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Status banners from query parameters / location state
  const sessionExpired = searchParams.get('session') === 'expired';
  const unauthorizedParam = searchParams.get('unauthorized') === 'true';
  const resetSuccess = searchParams.get('reset') === 'success';

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: '',
      password: '',
      rememberMe: true,
    }
  });

  // If already authenticated, redirect straight to their authorized dashboard
  useEffect(() => {
    if (isAuthenticated && user?.role) {
      const destination = getRoleDashboardPath(user.role);
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const onSubmit = async (data: LoginFormData) => {
    setServerError(null);
    setIsSubmitting(true);

    try {
      // Send credentials only. Never send or trust a frontend-declared role.
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include', // Ensures HttpOnly cookies are stored
        body: JSON.stringify({
          identifier: data.identifier.trim(),
          password: data.password,
          rememberMe: data.rememberMe,
        })
      });

      const resData = await res.json();

      if (res.ok && resData.success && resData.user) {
        // Authenticate into context with safe backend-verified user info
        login(resData.user, resData.accessToken || resData.token);

        // Role-based redirection dictated solely by the backend response
        const targetDashboard = getRoleDashboardPath(resData.user.role);

        // Check if user came from a protected sub-page belonging to their role
        const attemptedFrom = (location.state as any)?.from?.pathname;
        let finalPath = targetDashboard;

        if (attemptedFrom && typeof attemptedFrom === 'string') {
          const role = resData.user.role;
          const isCompatible =
            (role === 'STUDENT' && attemptedFrom.startsWith('/student')) ||
            (role === 'PARENT' && attemptedFrom.startsWith('/parent')) ||
            (role === 'TEACHER' && attemptedFrom.startsWith('/teacher')) ||
            ((role === 'ADMIN' || role === 'SUPER_ADMIN') && attemptedFrom.startsWith('/admin'));

          if (isCompatible) {
            finalPath = attemptedFrom;
          }
        }

        navigate(finalPath, { replace: true });
      } else {
        setServerError(resData.message || 'Invalid email or password.');
      }
    } catch {
      setServerError('Unable to reach the server. Please check your internet connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-light py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-7 bg-white p-8 sm:p-10 rounded-2xl shadow-xl border border-slate-100 relative overflow-hidden">
        {/* Top accent badge */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-brand-navy" />

        {/* Brand Header */}
        <div className="text-center flex flex-col items-center">
          <Link to="/" className="inline-block transition-transform hover:scale-105">
            <img src="/vka-logo.png" alt="VIJI PHONICS ACADEMY" className="h-20 sm:h-24 w-auto object-contain mb-2" />
          </Link>
          <span className="text-xs uppercase font-extrabold tracking-widest text-brand-orange bg-amber-100/60 px-3.5 py-1 rounded-full mb-2">
            STUDENT &amp; PARENT PORTAL
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-brand-navy tracking-tight mt-1">
            Student &amp; Parent Login
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-500 font-medium">
            Sign in to access student phonics learning or parent dashboard
          </p>
        </div>

        {/* Big Two Blocks Portal Switcher */}
        <PortalSwitcher activePortal="NONE" />

        {/* Status Alerts */}
        {sessionExpired && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold rounded-xl flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>Session expired. Please sign in to resume.</span>
          </div>
        )}

        {unauthorizedParam && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold rounded-xl flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>Unauthorized access. Please sign in with your credentials.</span>
          </div>
        )}

        {resetSuccess && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>Password reset successful! You can now sign in.</span>
          </div>
        )}

        {serverError && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-start gap-2.5 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        {/* Common Login Form */}
        <form className="mt-4 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          {/* Email / Username Field */}
          <div>
            <label htmlFor="identifier" className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Email / Username
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Mail className="h-4 w-4" />
              </div>
              <input
                id="identifier"
                type="text"
                autoComplete="username"
                placeholder="email@example.com or Student ID"
                className={`w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-all ${
                  errors.identifier
                    ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200 text-rose-900'
                    : 'border-slate-200 focus:border-brand-navy focus:ring-brand-blue/20 text-slate-900'
                }`}
                {...register('identifier')}
              />
            </div>
            {errors.identifier && (
              <p className="mt-1 text-xs font-semibold text-rose-600">{errors.identifier.message}</p>
            )}
          </div>

          {/* Password Field */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-bold text-brand-blue hover:text-brand-navy hover:underline transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="h-4 w-4" />
              </div>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••••••"
                className={`w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-all ${
                  errors.password
                    ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200 text-rose-900'
                    : 'border-slate-200 focus:border-brand-navy focus:ring-brand-blue/20 text-slate-900'
                }`}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs font-semibold text-rose-600">{errors.password.message}</p>
            )}
          </div>

          {/* Remember Me Checkbox */}
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                className="w-4 h-4 rounded text-brand-navy border-slate-300 focus:ring-brand-blue/40"
                {...register('rememberMe')}
              />
              <span className="text-xs font-semibold text-slate-600">Remember me</span>
            </label>
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-brand-navy hover:bg-brand-navy/90 active:scale-[0.99] text-white font-bold rounded-xl shadow-md shadow-brand-navy/20 transition-all text-sm disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <span>Sign In to Portal</span>
              )}
            </button>
          </div>

        </form>

        {/* New Student Register Callout */}
        <div className="pt-3 pb-1 text-center border-t border-slate-100">
          <p className="text-xs text-slate-600 font-medium">
            New to Viji Phonics Academy?{' '}
            <Link
              to="/student/register"
              className="font-black text-brand-orange hover:text-amber-600 hover:underline inline-flex items-center gap-1"
            >
              <span>Register as New Student</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </p>
        </div>

        {/* Security / OWASP Badge */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Encrypted Session • Production RBAC Protected</span>
        </div>
      </div>
    </div>
  );
};
