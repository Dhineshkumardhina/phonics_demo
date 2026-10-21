import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  BookOpen,
  ArrowRight,
  ShieldAlert,
  Users,
  Eye,
  EyeOff,
  User,
  Lock,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../app/providers';
import { PortalSwitcher } from '../components/PortalSwitcher';

// ----------------------------------------------------
// Schema
// ----------------------------------------------------
const loginSchema = z.object({
  identifier: z.string().min(1, 'Email or Student ID is required'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export const StudentLogin: React.FC = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  // States
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Login Form
  const {
    register: registerLogin,
    handleSubmit: handleLoginSubmit,
    formState: { errors: loginErrors }
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: '',
      password: ''
    }
  });

  // If already authenticated as STUDENT, redirect straight to learning portal
  useEffect(() => {
    if (isAuthenticated && user?.role === 'STUDENT') {
      navigate('/student/dashboard', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  // Execute Login
  const onLoginSubmit = async (data: LoginFormData) => {
    setServerError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/student/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ identifier: data.identifier.trim(), password: data.password })
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        login(resData.user, resData.accessToken || resData.token);
        navigate('/student/dashboard', { replace: true });
      } else {
        setServerError(resData.message || 'Invalid Student ID or password.');
      }
    } catch {
      setServerError('Unable to connect to server. Please check your internet connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-light py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-lg w-full space-y-6 bg-white p-7 sm:p-9 rounded-3xl shadow-xl border border-slate-100 relative overflow-hidden">
        {/* Top accent badge */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-brand-orange via-amber-500 to-brand-navy" />

        {/* Brand Header */}
        <div className="text-center">
          <Link to="/" className="inline-block transition-transform hover:scale-105">
            <div className="mx-auto w-14 h-14 bg-amber-100/80 rounded-2xl flex items-center justify-center text-brand-orange mb-3 shadow-sm border border-amber-200">
              <BookOpen className="w-7 h-7 text-amber-600" />
            </div>
          </Link>
          <span className="text-xs uppercase font-extrabold tracking-widest text-brand-orange bg-amber-100/60 px-3 py-1 rounded-full">
            VIJI PHONICS ACADEMY
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-brand-navy tracking-tight mt-2">
            Student Portal
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 font-medium">
            Sign in to access your phonics lessons, games &amp; live classes.
          </p>
        </div>

        {/* Big Two Blocks Portal Switcher */}
        <PortalSwitcher activePortal="STUDENT" />

        {/* Sign In vs Register Tabs */}
        <div className="flex rounded-2xl bg-slate-100 p-1 border border-slate-200">
          <button
            type="button"
            className="flex-1 py-2.5 text-xs sm:text-sm font-black rounded-xl bg-white text-brand-navy shadow-xs transition-all cursor-default"
          >
            Student Sign In
          </button>
          <Link
            to="/student/register"
            className="flex-1 py-2.5 text-xs sm:text-sm font-bold text-slate-600 hover:text-brand-orange text-center rounded-xl transition-all hover:bg-white/50"
          >
            New Student Register
          </Link>
        </div>

        {/* Server Error Message */}
        {serverError && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold flex items-start gap-2.5 animate-in fade-in">
            <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        {/* Sign In Form */}
        <form className="space-y-4" onSubmit={handleLoginSubmit(onLoginSubmit)} noValidate>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Email / Student ID
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User className="h-4 w-4" />
              </div>
              <input
                type="text"
                placeholder="student@example.com or VKA-2026-xxx"
                {...registerLogin('identifier')}
                autoComplete="username"
                className={`w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-all ${
                  loginErrors.identifier
                    ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200 text-rose-900'
                    : 'border-slate-200 focus:border-brand-navy focus:ring-brand-blue/20 text-slate-900'
                }`}
              />
            </div>
            {loginErrors.identifier && (
              <p className="mt-1 text-xs font-semibold text-rose-600">{loginErrors.identifier.message}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs font-bold text-brand-orange hover:underline">
                Forgot Password?
              </Link>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="h-4 w-4" />
              </div>
              <input
                type={showLoginPassword ? 'text' : 'password'}
                placeholder="••••••••"
                {...registerLogin('password')}
                autoComplete="current-password"
                className={`w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-all ${
                  loginErrors.password
                    ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200 text-rose-900'
                    : 'border-slate-200 focus:border-brand-navy focus:ring-brand-blue/20 text-slate-900'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowLoginPassword(!showLoginPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
              >
                {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {loginErrors.password && (
              <p className="mt-1 text-xs font-semibold text-rose-600">{loginErrors.password.message}</p>
            )}
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full flex justify-center items-center gap-2 py-3 px-4 bg-brand-orange hover:bg-orange-600 text-white font-black rounded-xl shadow-md transition-all text-sm h-11 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In as Student</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </form>

        {/* Footer Links */}
        <div className="pt-4 border-t border-slate-100 flex flex-col gap-2.5 text-xs text-slate-500">
          <div className="flex items-center justify-between">
            <span>Don&apos;t have an account yet?</span>
            <Link to="/student/register" className="font-extrabold text-brand-orange hover:underline flex items-center gap-1">
              <span>Register as New Student</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-slate-100">
            <span>Are you a parent?</span>
            <Link to="/parent/login" className="font-bold text-brand-blue hover:underline flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              Parent Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
