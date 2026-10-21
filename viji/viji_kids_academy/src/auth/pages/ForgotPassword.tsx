import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ArrowLeft, CheckCircle2, AlertCircle, Heart, GraduationCap } from 'lucide-react';

const schema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

type FormData = z.infer<typeof schema>;

export const ForgotPassword: React.FC = () => {
  const [searchParams] = useSearchParams();
  const portalParam = (searchParams.get('portal') || searchParams.get('role') || '').toLowerCase();
  const isParent = portalParam === 'parent';

  const signInUrl = isParent ? '/parent/login' : '/student/login';
  const signInLabel = isParent ? 'Back to Parent Sign In' : 'Back to Sign In';

  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema)
  });

  const onSubmit = async (data: FormData) => {
    setServerError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.email })
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setSubmitted(true);
      } else {
        setServerError(resData.message || 'Unable to process password reset request.');
      }
    } catch {
      setServerError('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-light py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-7 bg-white p-8 sm:p-10 rounded-3xl shadow-xl border border-slate-100 relative overflow-hidden">
        {/* Top colored accent indicator */}
        <div className={`absolute top-0 left-0 right-0 h-1.5 ${isParent ? 'bg-brand-blue' : 'bg-brand-orange'}`} />

        <div className="text-center flex flex-col items-center">
          <img src="/vka-logo.png" alt="VIJIS Kids Academy" className="h-14 w-auto object-contain mb-2" />
          
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-2.5">
            {isParent ? (
              <span className="inline-flex items-center gap-1 text-brand-blue bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                <Heart className="w-3.5 h-3.5 text-brand-blue" />
                Parent Portal
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-brand-orange bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200">
                <GraduationCap className="w-3.5 h-3.5 text-brand-orange" />
                Student Portal
              </span>
            )}
          </div>

          <h1 className="text-2xl font-black text-brand-navy">
            {isParent ? 'Parent Password Reset' : 'Forgot Password?'}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-sm">
            {isParent
              ? 'Enter your registered parent email address and we will dispatch a secure link to reset your parent password.'
              : 'Enter your registered student email address and we will send you instructions to reset your password.'}
          </p>
        </div>

        {submitted ? (
          <div className="space-y-6 animate-in fade-in">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-sm flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Password Reset Link Sent</p>
                <p className="text-xs text-emerald-700 mt-1 leading-relaxed">
                  A secure password reset link has been dispatched to your email address. Please check your inbox (including spam/junk) and click the link to configure your new password.
                </p>
              </div>
            </div>

            <div className="text-center pt-2">
              <Link
                to={signInUrl}
                className={`inline-flex items-center gap-2 text-sm font-bold ${
                  isParent ? 'text-brand-blue hover:text-blue-800' : 'text-brand-navy hover:text-brand-blue'
                }`}
              >
                <ArrowLeft className="w-4 h-4" /> {signInLabel}
              </Link>
            </div>
          </div>
        ) : (
          <form className="mt-6 space-y-5" onSubmit={handleSubmit(onSubmit)}>
            {serverError && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <div className="space-y-1">
                  <p>{serverError}</p>
                  {serverError.includes('not registered') && (
                    isParent ? (
                      <p className="text-[11px] text-slate-600 font-normal mt-1">
                        If your child is registered with the academy, please ask the class teacher or administrator to link your parent account.
                      </p>
                    ) : (
                      <Link
                        to="/student/login?tab=register"
                        className="text-brand-orange underline font-black block mt-1 hover:text-amber-700"
                      >
                        Click here to Register New Student &rarr;
                      </Link>
                    )
                  )}
                </div>
              </div>
            )}

            <Input
              label={isParent ? 'Parent Registered Email' : 'Email Address'}
              type="email"
              placeholder={isParent ? 'parent@example.com' : 'student@example.com'}
              {...register('email')}
              error={errors.email?.message}
            />

            <div>
              <Button
                type="submit"
                disabled={isSubmitting}
                fullWidth
                variant="primary"
                className={`py-3 ${isParent ? 'bg-brand-blue hover:bg-blue-700' : ''}`}
              >
                {isSubmitting ? 'Sending Instructions...' : 'Send Reset Link'}
              </Button>
            </div>

            <div className="text-center pt-2">
              <Link
                to={signInUrl}
                className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-brand-navy"
              >
                <ArrowLeft className="w-4 h-4" /> {signInLabel}
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
