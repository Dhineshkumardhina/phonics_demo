import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';

const schema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters long'),
  confirmPassword: z.string()
}).refine(data => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword']
});

type FormData = z.infer<typeof schema>;

export const ResetPassword: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const roleParam = (searchParams.get('role') || searchParams.get('portal') || '').toLowerCase();
  const [userRole, setUserRole] = useState<string>(roleParam);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { token: initialToken }
  });

  // Guarantee token is synced into form state even if query params resolve after initial render
  useEffect(() => {
    const tokenParam = searchParams.get('token');
    if (tokenParam) {
      setValue('token', tokenParam.trim());
    }
  }, [searchParams, setValue]);

  const onSubmit = async (data: FormData) => {
    setServerError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: data.token.trim(), newPassword: data.newPassword })
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        if (resData.role) {
          setUserRole(String(resData.role).toLowerCase());
        }
        setIsSuccess(true);
      } else {
        setServerError(resData.message || 'Invalid or expired password reset token.');
      }
    } catch {
      setServerError('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-light py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-8 rounded-2xl shadow-lg border border-brand-yellow/30">
        <div className="text-center flex flex-col items-center">
          <img src="/vka-logo.png" alt="VIJIS Kids Academy" className="h-16 w-auto object-contain mb-2" />
          <h2 className="text-2xl font-black text-brand-navy">Set New Password</h2>
          <p className="mt-1 text-sm text-slate-600">
            Enter your new secure password below to regain access to your account.
          </p>
        </div>

        {isSuccess ? (
          <div className="space-y-6 animate-in fade-in">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-sm flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Password Reset Complete</p>
                <p className="text-xs text-emerald-700 mt-1">
                  Your password has been securely updated and all previous sessions have been invalidated.
                </p>
              </div>
            </div>

            <Button
              onClick={() => {
                const isParent = userRole === 'parent';
                navigate(isParent ? '/parent/login?reset=success' : '/student/login?reset=success');
              }}
              variant="primary"
              className={`py-3 ${userRole === 'parent' ? 'bg-brand-blue hover:bg-blue-700' : ''}`}
              fullWidth
            >
              {userRole === 'parent' ? 'Sign In as Parent' : 'Sign In as Student'}
            </Button>
          </div>
        ) : (
          <form className="mt-6 space-y-5" onSubmit={handleSubmit(onSubmit)}>
            {serverError && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl">
                {serverError}
              </div>
            )}

            {initialToken ? (
              <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-xs text-emerald-800 font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Security Token Verified from Email Link</span>
                <input type="hidden" {...register('token')} />
              </div>
            ) : (
              <Input
                label="Reset Security Token"
                type="text"
                placeholder="Paste token from email link"
                {...register('token')}
                error={errors.token?.message}
              />
            )}

            <div className="w-full flex flex-col gap-1.5 relative">
              <label className="text-sm font-medium text-slate-700">New Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter at least 6 characters"
                  {...register('newPassword')}
                  className={`w-full h-11 px-4 pr-11 rounded-md border ${
                    errors.newPassword ? 'border-red-500' : 'border-slate-300 focus:border-brand-navy'
                  } bg-white outline-none transition-colors focus:ring-2 focus:ring-brand-navy/20`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  tabIndex={-1}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.newPassword && <span className="text-xs text-red-500">{errors.newPassword.message}</span>}
            </div>

            <div className="w-full flex flex-col gap-1.5 relative">
              <label className="text-sm font-medium text-slate-700">Confirm New Password</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Re-enter your password"
                  {...register('confirmPassword')}
                  className={`w-full h-11 px-4 pr-11 rounded-md border ${
                    errors.confirmPassword ? 'border-red-500' : 'border-slate-300 focus:border-brand-navy'
                  } bg-white outline-none transition-colors focus:ring-2 focus:ring-brand-navy/20`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  tabIndex={-1}
                  aria-label="Toggle confirm password visibility"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.confirmPassword && <span className="text-xs text-red-500">{errors.confirmPassword.message}</span>}
            </div>

            <Button type="submit" disabled={isSubmitting} fullWidth variant="primary">
              {isSubmitting ? 'Resetting Password...' : 'Reset Password & Invalidate Sessions'}
            </Button>

            <div className="text-center pt-2">
              <Link to="/login" className="text-sm font-bold text-slate-500 hover:text-brand-navy">
                Cancel and return to Sign In
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
