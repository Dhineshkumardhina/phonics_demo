import React, { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../app/providers';

const schema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(3, 'Password must be at least 3 characters'),
});

type FormData = z.infer<typeof schema>;

export const AdminLogin: React.FC = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const rawFrom = (location.state as any)?.from;
  const redirectTarget = rawFrom?.pathname 
    ? `${rawFrom.pathname}${rawFrom.search || ''}` 
    : (typeof rawFrom === 'string' ? rawFrom : '/admin/dashboard');

  const isFromApplication = redirectTarget.includes('phonics') || redirectTarget.includes('admissions') || redirectTarget.includes('demos');

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: '',
      password: ''
    }
  });

  // If already authenticated as ADMIN or SUPER_ADMIN, redirect straight to intended target
  useEffect(() => {
    if (isAuthenticated && (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN')) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isAuthenticated, user, navigate, redirectTarget]);

  const executeLogin = async (email: string, pass: string) => {
    setServerError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ identifier: email, password: pass })
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        login(resData.user, resData.token);
        navigate(redirectTarget, { replace: true });
      } else {
        setServerError(resData.message || 'Invalid administrator credentials');
      }
    } catch {
      setServerError('Unable to connect to server. Please check your connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSubmit = async (data: FormData) => {
    await executeLogin(data.email, data.password);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6 bg-white p-8 rounded-3xl shadow-xl border border-slate-100">
        <div className="text-center flex flex-col items-center">
          <img src="/vka-logo.png" alt="VIJIS Kids Academy" className="h-20 w-auto object-contain mb-3" />
          <h2 className="text-xl font-black text-brand-navy">Administrator Portal</h2>
          <p className="mt-1 text-xs text-slate-500 font-bold uppercase tracking-widest">
            Viji Phonics Management
          </p>
        </div>
        
        {isFromApplication && (
          <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Application submitted! Sign in to view it directly in the Admin Panel.</span>
          </div>
        )}

        {serverError && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl animate-in fade-in">
            {serverError}
          </div>
        )}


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
            <Button type="submit" disabled={isSubmitting} fullWidth className="bg-brand-navy hover:bg-slate-800 text-white font-black rounded-xl h-11">
              {isSubmitting ? 'Authenticating...' : 'Sign In to Admin Dashboard'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
