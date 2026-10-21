import React, { useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Heart, ArrowRight, ShieldAlert, GraduationCap, Eye, EyeOff } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../app/providers';
import { PortalSwitcher } from '../components/PortalSwitcher';

const schema = z.object({
  identifier: z.string().min(1, 'Email or Parent ID is required'),
  password: z.string().min(1, 'Password is required'),
});

type FormData = z.infer<typeof schema>;

export const ParentLogin: React.FC = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      identifier: '',
      password: ''
    }
  });

  // If already authenticated as PARENT, redirect straight to Parent Dashboard
  useEffect(() => {
    if (isAuthenticated && (user?.role === 'PARENT' || user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN')) {
      navigate('/parent/dashboard', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const executeLogin = async (id: string, pass: string) => {
    setServerError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/parent/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ identifier: id, password: pass })
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        login(resData.user, resData.token);
        navigate('/parent/dashboard', { replace: true });
      } else {
        setServerError(resData.message || 'Invalid parent credentials');
      }
    } catch {
      setServerError('Unable to connect to server. Please check your internet connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSubmit = async (data: FormData) => {
    await executeLogin(data.identifier, data.password);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-light py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6 bg-white p-8 sm:p-10 rounded-3xl shadow-xl border border-slate-100 relative overflow-hidden">
        {/* Top accent badge */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-brand-blue" />

        <div className="text-center">
          <div className="mx-auto w-14 h-14 bg-blue-100/80 rounded-2xl flex items-center justify-center text-brand-blue mb-3 shadow-sm border border-blue-200">
            <Heart className="w-7 h-7 text-brand-blue" />
          </div>
          <span className="text-xs uppercase font-extrabold tracking-widest text-brand-blue bg-blue-100/60 px-3 py-1 rounded-full">
            VIJI PHONICS ACADEMY
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-brand-navy tracking-tight mt-2">
            Parent Login
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-500 font-medium">
            Monitor your child's phonics milestones, live classes, and progress reports.
          </p>
        </div>

        {/* Big Two Blocks Portal Switcher */}
        <PortalSwitcher activePortal="PARENT" />

        {serverError && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <form className="mt-4 space-y-4" onSubmit={handleSubmit(onSubmit)}>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Email / Parent ID
            </label>
            <Input
              type="text"
              placeholder="parent@example.com or Phone Number"
              {...register('identifier')}
              error={errors.identifier?.message}
              autoComplete="username"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Password
              </label>
              <Link to="/forgot-password?portal=parent" className="text-xs font-bold text-brand-blue hover:underline">
                Forgot Password?
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                {...register('password')}
                autoComplete="current-password"
                className={`w-full h-11 px-4 pr-11 rounded-xl border ${
                  errors.password ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200 focus:border-brand-blue'
                } bg-white text-slate-900 text-sm outline-none transition-colors focus:ring-2 focus:ring-brand-blue/20`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-rose-500 font-medium">{errors.password.message}</p>
            )}
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full flex justify-center items-center gap-2 py-3 px-4 bg-brand-blue hover:bg-blue-700 text-white font-black rounded-xl shadow-md transition-all text-sm h-11"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In as Parent</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </form>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Are you a student?</span>
          <Link to="/student/login" className="font-bold text-brand-orange hover:underline flex items-center gap-1">
            <GraduationCap className="w-3.5 h-3.5" />
            Student Login
          </Link>
        </div>
      </div>
    </div>
  );
};
