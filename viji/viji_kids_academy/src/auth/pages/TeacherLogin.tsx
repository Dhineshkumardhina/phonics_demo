import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../app/providers';

const schema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(3, 'Password must be at least 3 characters'),
});

type FormData = z.infer<typeof schema>;

export const TeacherLogin: React.FC = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: '',
      password: ''
    }
  });

  // If already authenticated as TEACHER, redirect straight to portal
  useEffect(() => {
    if (isAuthenticated && user?.role === 'TEACHER') {
      navigate('/teacher', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const executeLogin = async (email: string, pass: string) => {
    setServerError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/teacher/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ identifier: email, password: pass })
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        login(resData.user, resData.token);
        navigate('/teacher/dashboard', { replace: true });
      } else {
        setServerError(resData.message || 'Invalid educator credentials');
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
          <h2 className="text-xl font-black text-brand-navy">Teacher &amp; Tutor Portal</h2>
          <p className="mt-1 text-xs text-slate-500 font-bold uppercase tracking-widest">
            Educator Workspace
          </p>
        </div>
        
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
              placeholder="teacher@example.com"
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
              className="font-bold text-slate-500 hover:text-brand-blue hover:underline"
            >
              Forgot password?
            </button>
          </div>

          <div>
            <Button type="submit" disabled={isSubmitting} fullWidth className="bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl h-11">
              {isSubmitting ? 'Authenticating...' : 'Sign In to Teacher Portal'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
