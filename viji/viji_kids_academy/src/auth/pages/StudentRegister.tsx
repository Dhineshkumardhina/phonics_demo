import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  BookOpen,
  ArrowRight,
  ShieldAlert,
  CheckCircle2,

  Phone,
  Mail,
  User,
  Lock,
  GraduationCap,
  Eye,
  EyeOff,
  Check
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../app/providers';
import { PortalSwitcher } from '../components/PortalSwitcher';

const schema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  grade: z.string().min(1, 'Please select or enter your grade / level'),
  phone: z.string().optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(128, 'Password must not exceed 128 characters')
    .regex(/[a-z]/, 'Must contain at least one lowercase letter')
    .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
    .regex(/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/, 'Must contain at least one number or special symbol'),
  confirmPassword: z.string().min(1, 'Please confirm your password')
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword']
});

type FormData = z.infer<typeof schema>;

const GRADE_OPTIONS = [
  'Pre-KG / Early Years',
  'LKG (Junior KG)',
  'UKG (Senior KG)',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Phonics Level 1 (Beginner Sounds)',
  'Phonics Level 2 (Blends & Digraphs)',
  'Phonics Level 3 (Fluency & Advanced)',
  'Phonics Masterclass',
  'Other / Custom'
];

export const StudentRegister: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{ studentId: string; name: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      email: '',
      grade: 'Phonics Level 1 (Beginner Sounds)',
      phone: '',
      password: '',
      confirmPassword: ''
    }
  });

  const passwordValue = watch('password') || '';
  const hasLength = passwordValue.length >= 8;
  const hasLower = /[a-z]/.test(passwordValue);
  const hasUpper = /[A-Z]/.test(passwordValue);
  const hasNumberOrSymbol = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(passwordValue);

  const onSubmit = async (data: FormData) => {
    setServerError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/register-student', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          fullName: data.fullName.trim(),
          email: data.email.trim().toLowerCase(),
          grade: data.grade,
          phone: data.phone?.trim() || undefined,
          password: data.password
        })
      });

      const resData = await res.json();

      if (res.ok && resData.success && resData.user) {
        setSuccessInfo({
          studentId: resData.user.studentId || 'Assigned',
          name: resData.user.name || data.fullName
        });

        // Store session in auth provider
        login(resData.user, resData.accessToken || resData.token);

        setTimeout(() => {
          navigate('/student/dashboard', { replace: true });
        }, 1800);
      } else {
        setServerError(resData.message || 'Registration failed. Please verify your details and try again.');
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

        <div className="text-center flex flex-col items-center">
          <Link to="/" className="inline-block transition-transform hover:scale-105">
            <div className="mx-auto w-14 h-14 bg-amber-100/80 rounded-2xl flex items-center justify-center text-brand-orange mb-3 shadow-sm border border-amber-200">
              <BookOpen className="w-7 h-7 text-amber-600" />
            </div>
          </Link>
          <span className="text-xs uppercase font-extrabold tracking-widest text-brand-orange bg-amber-100/60 px-3.5 py-1 rounded-full">
            VIJI PHONICS ACADEMY
          </span>
          <h2 className="mt-2 text-2xl sm:text-3xl font-black text-brand-navy tracking-tight">
            New Student Registration
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 font-medium">
            Join the Viji Phonics Academy learning portal!
          </p>
        </div>

        {/* Portal Switcher */}
        <PortalSwitcher activePortal="STUDENT" />

        {/* Sign In vs Register Tabs */}
        <div className="flex rounded-2xl bg-slate-100 p-1 border border-slate-200">
          <Link
            to="/student/login"
            className="flex-1 py-2.5 text-xs sm:text-sm font-bold text-slate-600 hover:text-brand-orange text-center rounded-xl transition-all hover:bg-white/50"
          >
            Student Sign In
          </Link>
          <button
            type="button"
            className="flex-1 py-2.5 text-xs sm:text-sm font-black rounded-xl bg-white text-brand-navy shadow-xs transition-all cursor-default"
          >
            New Student Register
          </button>
        </div>

        {/* Success Registration Notification */}
        {successInfo && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm space-y-2 animate-in fade-in">
            <div className="flex items-center gap-2 font-bold text-emerald-800">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>Registration Successful!</span>
            </div>
            <p className="text-emerald-700">
              Welcome, <strong>{successInfo.name}</strong>! Your assigned Student ID is{' '}
              <span className="font-mono font-extrabold px-1.5 py-0.5 bg-emerald-100 rounded text-emerald-900">
                {successInfo.studentId}
              </span>
            </p>
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 font-semibold">
              <span>Redirecting to your student dashboard...</span>
            </div>
          </div>
        )}

        {serverError && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold flex items-start gap-2.5 animate-in fade-in">
            <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        {!successInfo && (
          <form className="mt-4 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            {/* Student Full Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Student Full Name *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="h-4 w-4" />
                </div>
                <input
                  type="text"
                  placeholder="e.g. Aarav Sharma"
                  {...register('fullName')}
                  className={`w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-all ${
                    errors.fullName
                      ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200 text-rose-900'
                      : 'border-slate-200 focus:border-brand-navy focus:ring-brand-blue/20 text-slate-900'
                  }`}
                />
              </div>
              {errors.fullName && (
                <p className="mt-1 text-xs font-semibold text-rose-600">{errors.fullName.message}</p>
              )}
            </div>

            {/* Email Address */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Parent / Student Email *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  type="email"
                  placeholder="parent@example.com or student@example.com"
                  {...register('email')}
                  autoComplete="email"
                  className={`w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-all ${
                    errors.email
                      ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200 text-rose-900'
                      : 'border-slate-200 focus:border-brand-navy focus:ring-brand-blue/20 text-slate-900'
                  }`}
                />
              </div>
              {errors.email && (
                <p className="mt-1 text-xs font-semibold text-rose-600">{errors.email.message}</p>
              )}
            </div>

            {/* Grade / Phonics Level Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Grade / Phonics Level *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <select
                  {...register('grade')}
                  className="w-full pl-10 pr-8 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20 text-slate-900 transition-all cursor-pointer"
                >
                  {GRADE_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              {errors.grade && (
                <p className="mt-1 text-xs font-semibold text-rose-600">{errors.grade.message}</p>
              )}
            </div>

            {/* Phone Number (Optional) */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                WhatsApp / Phone Number <span className="text-slate-400 lowercase">(optional)</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Phone className="h-4 w-4" />
                </div>
                <input
                  type="tel"
                  placeholder="+91 98765 43210"
                  {...register('phone')}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20 text-slate-900 transition-all"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Password *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••••••"
                  {...register('password')}
                  autoComplete="new-password"
                  className={`w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-all ${
                    errors.password
                      ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200 text-rose-900'
                      : 'border-slate-200 focus:border-brand-navy focus:ring-brand-blue/20 text-slate-900'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {/* Password Requirement Checklist */}
              <div className="mt-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 grid grid-cols-2 gap-1.5 text-[11px]">
                <div className={`flex items-center gap-1.5 font-medium ${hasLength ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {hasLength ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <span className="w-1.5 h-1.5 rounded-full bg-slate-300 ml-1 mr-0.5" />}
                  <span>8+ characters</span>
                </div>
                <div className={`flex items-center gap-1.5 font-medium ${hasUpper ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {hasUpper ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <span className="w-1.5 h-1.5 rounded-full bg-slate-300 ml-1 mr-0.5" />}
                  <span>Uppercase letter</span>
                </div>
                <div className={`flex items-center gap-1.5 font-medium ${hasLower ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {hasLower ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <span className="w-1.5 h-1.5 rounded-full bg-slate-300 ml-1 mr-0.5" />}
                  <span>Lowercase letter</span>
                </div>
                <div className={`flex items-center gap-1.5 font-medium ${hasNumberOrSymbol ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {hasNumberOrSymbol ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <span className="w-1.5 h-1.5 rounded-full bg-slate-300 ml-1 mr-0.5" />}
                  <span>Number or symbol</span>
                </div>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs font-semibold text-rose-600">{errors.password.message}</p>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Confirm Password *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="••••••••••••"
                  {...register('confirmPassword')}
                  autoComplete="new-password"
                  className={`w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-all ${
                    errors.confirmPassword
                      ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200 text-rose-900'
                      : 'border-slate-200 focus:border-brand-navy focus:ring-brand-blue/20 text-slate-900'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="mt-1 text-xs font-semibold text-rose-600">{errors.confirmPassword.message}</p>
              )}
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex justify-center items-center gap-2 py-3 px-4 bg-brand-orange hover:bg-orange-600 text-white font-black rounded-xl shadow-md transition-all text-sm h-11 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Registering Student Account...</span>
                  </>
                ) : (
                  <>
                    <span>Register &amp; Access Student Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </div>

            <div className="text-center pt-2">
              <p className="text-xs text-slate-500 font-medium">
                Already have an account?{' '}
                <Link
                  to="/student/login"
                  className="font-extrabold text-brand-navy hover:text-brand-orange hover:underline"
                >
                  Sign In here
                </Link>
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
