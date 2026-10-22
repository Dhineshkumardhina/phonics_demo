import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { UserCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../../app/providers';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(3, 'Password must be at least 3 characters'),
});

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(4, 'Password must be at least 4 characters'),
  phone: z.string().min(8, 'Valid phone/WhatsApp number required'),
  specialization: z.string().optional()
});

type LoginFormData = z.infer<typeof loginSchema>;
type RegisterFormData = z.infer<typeof registerSchema>;

export const TeacherLogin: React.FC = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: ''
    }
  });

  const registerForm = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: 'Teacher@2026',
      phone: '8220853392',
      specialization: 'Level 1 & 2 Phonics Educator'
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
    setSuccessMsg(null);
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

  const onLoginSubmit = async (data: LoginFormData) => {
    await executeLogin(data.email, data.password);
  };

  const onRegisterSubmit = async (data: RegisterFormData) => {
    setServerError(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/teacher/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data)
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setSuccessMsg(`Teacher account created! Signing in...`);
        if (resData.user && resData.token) {
          login(resData.user, resData.token);
          setTimeout(() => {
            navigate('/teacher/dashboard', { replace: true });
          }, 600);
        } else {
          setActiveTab('login');
          loginForm.setValue('email', data.email);
          loginForm.setValue('password', data.password);
        }
      } else {
        setServerError(resData.message || 'Failed to create teacher account');
      }
    } catch {
      setServerError('Unable to connect to server. Please check your connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const fillDemoTeacher = () => {
    setActiveTab('login');
    loginForm.setValue('email', 'viji@vijiskidsacademy.com');
    loginForm.setValue('password', 'Teacher@2026');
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

        {/* Tab switch between Sign In and Create Account */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-2xl text-xs font-bold">
          <button
            type="button"
            onClick={() => { setActiveTab('login'); setServerError(null); }}
            className={`py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'login'
                ? 'bg-white text-brand-navy shadow-xs font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('register'); setServerError(null); }}
            className={`py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'register'
                ? 'bg-white text-brand-navy shadow-xs font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5 text-brand-blue" />
            Create Account
          </button>
        </div>

        {serverError && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl animate-in fade-in">
            {serverError}
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl animate-in fade-in">
            {successMsg}
          </div>
        )}

        {activeTab === 'login' ? (
          <form className="mt-4 space-y-4" onSubmit={loginForm.handleSubmit(onLoginSubmit)}>
            <div className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                placeholder="teacher@example.com"
                {...loginForm.register('email')}
                error={loginForm.formState.errors.email?.message}
              />
              <Input
                label="Password"
                type="password"
                placeholder="••••••••"
                {...loginForm.register('password')}
                error={loginForm.formState.errors.password?.message}
              />
            </div>

            <div className="flex justify-between items-center text-xs">
              <button
                type="button"
                onClick={fillDemoTeacher}
                className="font-bold text-emerald-700 hover:text-emerald-900 inline-flex items-center cursor-pointer bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200"
              >
                Fill Lead Teacher Demo
              </button>
              <button
                type="button"
                onClick={() => navigate('/forgot-password')}
                className="font-bold text-slate-500 hover:text-brand-blue hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <div>
              <Button
                type="submit"
                disabled={isSubmitting}
                fullWidth
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl h-11"
              >
                {isSubmitting ? 'Authenticating...' : 'Sign In to Teacher Portal'}
              </Button>
            </div>
          </form>
        ) : (
          <form className="mt-4 space-y-3.5" onSubmit={registerForm.handleSubmit(onRegisterSubmit)}>
            <Input
              label="Educator Full Name"
              type="text"
              placeholder="e.g. Mrs. Viji Soundar"
              {...registerForm.register('name')}
              error={registerForm.formState.errors.name?.message}
            />
            <Input
              label="Email Address (Login ID)"
              type="email"
              placeholder="viji@vijiskidsacademy.com"
              {...registerForm.register('email')}
              error={registerForm.formState.errors.email?.message}
            />
            <Input
              label="Create Password"
              type="text"
              placeholder="e.g. Teacher@2026"
              {...registerForm.register('password')}
              error={registerForm.formState.errors.password?.message}
            />
            <Input
              label="WhatsApp / Phone Number"
              type="text"
              placeholder="8220853392"
              {...registerForm.register('phone')}
              error={registerForm.formState.errors.phone?.message}
            />
            <Input
              label="Specialization / Subject"
              type="text"
              placeholder="Level 1 & 2 Phonics Educator"
              {...registerForm.register('specialization')}
              error={registerForm.formState.errors.specialization?.message}
            />

            <div className="pt-2">
              <Button
                type="submit"
                disabled={isSubmitting}
                fullWidth
                className="bg-brand-navy hover:bg-slate-800 text-white font-black rounded-xl h-11 shadow-xs"
              >
                {isSubmitting ? 'Creating Educator Login...' : 'Create Teacher Account & Log In'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

