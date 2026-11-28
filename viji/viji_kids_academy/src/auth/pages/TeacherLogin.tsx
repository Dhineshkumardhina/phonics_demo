import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../app/providers';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Please enter your password'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export const TeacherLogin: React.FC = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    if (isAuthenticated && user?.role === 'TEACHER') {
      navigate('/teacher', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const onSubmit = async (data: LoginFormData) => {
    setServerError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/teacher/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ identifier: data.email, password: data.password }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        setServerError(result.message || 'Unable to sign in. Check your details and try again.');
        return;
      }

      login(result.user, result.token);
      navigate('/teacher/dashboard', { replace: true });
    } catch {
      setServerError('The sign-in service is temporarily unavailable. Please try again later.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6 bg-white p-8 rounded-3xl shadow-xl border border-slate-100">
        <div className="text-center flex flex-col items-center">
          <div className="h-16 w-16 rounded-2xl bg-brand-navy text-white flex items-center justify-center text-xl font-black mb-3">
            DP
          </div>
          <h1 className="text-xl font-black text-brand-navy">Teacher Portal</h1>
          <p className="mt-1 text-xs text-slate-500 font-bold uppercase tracking-widest">
            Demo Platform
          </p>
        </div>

        {serverError && (
          <div role="alert" className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl">
            {serverError}
          </div>
        )}

        <form className="mt-4 space-y-4" onSubmit={loginForm.handleSubmit(onSubmit)}>
          <Input
            label="Email Address"
            type="email"
            placeholder="teacher@example.com"
            autoComplete="username"
            {...loginForm.register('email')}
            error={loginForm.formState.errors.email?.message}
          />
          <Input
            label="Password"
            type="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            {...loginForm.register('password')}
            error={loginForm.formState.errors.password?.message}
          />
          <div className="flex justify-between items-center text-xs">
            <a href="mailto:demo@example.com" className="font-bold text-slate-500 hover:text-brand-blue hover:underline">
              Request access
            </a>
            <button
              type="button"
              onClick={() => navigate('/forgot-password')}
              className="font-bold text-slate-500 hover:text-brand-blue hover:underline"
            >
              Forgot password?
            </button>
          </div>
          <Button
            type="submit"
            disabled={isSubmitting}
            fullWidth
            className="bg-brand-navy hover:bg-slate-800 text-white font-black rounded-xl h-11"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In to Teacher Portal'}
          </Button>
        </form>

        <p className="text-center text-xs text-slate-500">
          Account access is managed by Demo Organization.{' '}
          <a href="mailto:demo@example.com" className="font-semibold text-brand-blue hover:underline">
            demo@example.com
          </a>
        </p>
      </div>
    </div>
  );
};
