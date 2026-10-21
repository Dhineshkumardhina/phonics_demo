import React, { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { CheckCircle2, RefreshCw, Wifi, WifiOff, AlertTriangle } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../app/providers';

const schema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(3, 'Password must be at least 3 characters'),
});

type FormData = z.infer<typeof schema>;

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1500;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const AdminLogin: React.FC = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [retryCount, setRetryCount] = React.useState(0);
  const [isRetrying, setIsRetrying] = React.useState(false);
  const [serverOnline, setServerOnline] = React.useState<boolean | null>(null);
  const [dbOnline, setDbOnline] = React.useState<boolean | null>(null);
  const lastCredentials = useRef<{ email: string; pass: string } | null>(null);

  const rawFrom = (location.state as any)?.from;
  const redirectTarget = rawFrom?.pathname
    ? `${rawFrom.pathname}${rawFrom.search || ''}`
    : (typeof rawFrom === 'string' ? rawFrom : '/admin/dashboard');

  const isFromApplication =
    redirectTarget.includes('phonics') ||
    redirectTarget.includes('admissions') ||
    redirectTarget.includes('demos');

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  // If already authenticated as ADMIN or SUPER_ADMIN, redirect straight to intended target
  useEffect(() => {
    if (isAuthenticated && (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN')) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isAuthenticated, user, navigate, redirectTarget]);

  // Check server health and DB readiness on mount
  useEffect(() => {
    let cancelled = false;
    const checkServer = async () => {
      try {
        const res = await fetch('/api/health', {
          method: 'GET',
          signal: AbortSignal.timeout(4000),
        });
        if (!cancelled) {
          if (res.ok) {
            const data = await res.json().catch(() => null);
            setServerOnline(true);
            setDbOnline(data?.database === 'connected');
          } else {
            setServerOnline(false);
            setDbOnline(false);
          }
        }
      } catch {
        if (!cancelled) {
          setServerOnline(false);
          setDbOnline(false);
        }
      }
    };
    checkServer();
    return () => { cancelled = true; };
  }, []);

  const attemptLogin = async (email: string, pass: string): Promise<boolean> => {
    const res = await fetch('/api/auth/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ identifier: email, password: pass }),
      signal: AbortSignal.timeout(15000),
    });
    const resData = await res.json();
    if (res.ok && resData.success) {
      login(resData.user, resData.accessToken || resData.token);
      setServerOnline(true);
      setDbOnline(true);
      navigate(redirectTarget, { replace: true });
      return true;
    } else if (res.status === 503 || res.status === 502 || res.status === 504) {
      // DB cold-start / gateway timeout — throw so the retry loop catches it
      throw new Error(resData.message || 'Service temporarily unavailable');
    } else {
      // API responded with a definitive rejection (401/403) — no retry needed
      setServerError(resData.message || 'Invalid administrator credentials.');
      return true; // stop retrying
    }
  };

  const executeLogin = async (email: string, pass: string) => {
    setServerError(null);
    setIsSubmitting(true);
    setRetryCount(0);
    setIsRetrying(false);
    lastCredentials.current = { email, pass };

    try {
      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
          const done = await attemptLogin(email, pass);
          if (done) return; // success or credential rejection — stop
        } catch (err: any) {
          // Network / timeout / 503 DB cold-start error — retry
          const isServiceUnavailable =
            err?.message?.includes('temporarily unavailable') ||
            err?.message?.includes('Service temporarily');

          if (attempt < MAX_RETRIES) {
            setRetryCount(attempt);
            setIsRetrying(true);
            if (!isServiceUnavailable) setServerOnline(false);
            // Longer delay on DB cold-start errors to let Neon wake up
            await sleep(isServiceUnavailable ? 3000 : RETRY_DELAY_MS);
            setIsRetrying(false);
          } else {
            if (isServiceUnavailable) {
              setServerError(
                'Authentication service is temporarily unavailable. Please wait a moment and try again.'
              );
            } else {
              setServerOnline(false);
              setServerError(
                'Unable to connect to the server. Please ensure the backend is running and try again.'
              );
            }
          }
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleManualRetry = async () => {
    if (!lastCredentials.current) return;
    await executeLogin(lastCredentials.current.email, lastCredentials.current.pass);
  };

  const onSubmit = async (data: FormData) => {
    await executeLogin(data.email, data.password);
  };

  const isNetworkError =
    serverError?.includes('Unable to reach') ||
    serverError?.includes('Unable to connect') ||
    serverError?.includes('temporarily unavailable') ||
    serverError?.includes('Unable to connect to the server');

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6 bg-white p-8 rounded-3xl shadow-xl border border-slate-100">
        {/* Header */}
        <div className="text-center flex flex-col items-center">
          <img src="/vka-logo.png" alt="VIJIS Kids Academy" className="h-20 w-auto object-contain mb-3" />
          <h2 className="text-xl font-black text-brand-navy">Administrator Portal</h2>
          <p className="mt-1 text-xs text-slate-500 font-bold uppercase tracking-widest">
            Viji Phonics Management
          </p>

          {/* Server status indicator */}
          {serverOnline === false && (
            <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-rose-500">
              <WifiOff className="w-3.5 h-3.5" />
              Server offline — start backend with <code className="bg-slate-100 px-1 rounded text-slate-700">npm run dev</code>
            </div>
          )}
          {serverOnline === true && dbOnline === false && (
            <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
              <AlertTriangle className="w-3.5 h-3.5" />
              Database starting up / verifying connection...
            </div>
          )}
          {serverOnline === true && (dbOnline === true || dbOnline === null) && (
            <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
              <Wifi className="w-3.5 h-3.5" />
              Server connected
            </div>
          )}
        </div>

        {/* Application redirect notice */}
        {isFromApplication && (
          <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Application submitted! Sign in to view it directly in the Admin Panel.</span>
          </div>
        )}

        {/* Retrying indicator */}
        {isRetrying && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold rounded-xl flex items-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
            Retrying connection... (attempt {retryCount + 1} of {MAX_RETRIES})
          </div>
        )}

        {/* Error */}
        {serverError && !isRetrying && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl animate-in fade-in">
            <p>{serverError}</p>
            {isNetworkError && lastCredentials.current && (
              <button
                type="button"
                onClick={handleManualRetry}
                disabled={isSubmitting}
                className="mt-2 flex items-center gap-1.5 text-rose-600 hover:text-rose-800 underline font-bold disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry connection
              </button>
            )}
          </div>
        )}

        {/* Login Form */}
        <form className="mt-4 space-y-4" onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              placeholder="admin@example.com"
              {...register('email')}
              error={errors.email?.message}
            />
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              {...register('password')}
              error={errors.password?.message}
            />
          </div>

          <div className="flex justify-end items-center text-xs">
            <button
              type="button"
              onClick={() => navigate('/forgot-password')}
              className="font-bold text-slate-500 hover:text-slate-800 hover:underline"
            >
              Forgot password?
            </button>
          </div>

          <div>
            <Button
              type="submit"
              disabled={isSubmitting}
              fullWidth
              className="bg-brand-navy hover:bg-slate-800 text-white font-black rounded-xl h-11"
            >
              {isRetrying
                ? `Retrying... (${retryCount}/${MAX_RETRIES})`
                : isSubmitting
                ? 'Authenticating...'
                : 'Sign In to Admin Dashboard'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
