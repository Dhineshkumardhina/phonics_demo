import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { 
  MessageSquare, CheckCircle, Save, Shield, KeyRound, 
  Mail, Lock, Eye, EyeOff, AlertCircle, RefreshCw, UserCheck
} from 'lucide-react';
import { getMemoryToken } from '../../api/client';
import { useAuth } from '../../app/providers';

export const AdminSettings: React.FC = () => {
  const { user, login } = useAuth();

  // General Academy Settings State
  const [academyName, setAcademyName] = useState('Vijis Kids Academy');
  const [whatsappNumber, setWhatsappNumber] = useState('8220853392');
  const [level1Fee, setLevel1Fee] = useState(4000);
  const [level2Fee, setLevel2Fee] = useState(4000);
  const [masterclassFee, setMasterclassFee] = useState(5500);
  const [generalSaved, setGeneralSaved] = useState(false);
  const [generalSaving, setGeneralSaving] = useState(false);

  // Admin Account Credentials State
  const [adminEmail, setAdminEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [credSubmitting, setCredSubmitting] = useState(false);
  const [credSuccess, setCredSuccess] = useState<string | null>(null);
  const [credError, setCredError] = useState<string | null>(null);

  // Initialize email from active authenticated user
  useEffect(() => {
    if (user?.email) {
      setAdminEmail(user.email);
    }
  }, [user?.email]);

  // Load general settings
  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(json => {
        if (json.success && json.data) {
          if (json.data.academyName) setAcademyName(json.data.academyName);
          if (json.data.whatsappNumber) setWhatsappNumber(json.data.whatsappNumber);
          if (json.data.level1Fee) setLevel1Fee(json.data.level1Fee);
          if (json.data.level2Fee) setLevel2Fee(json.data.level2Fee);
          if (json.data.masterclassFee) setMasterclassFee(json.data.masterclassFee);
        }
      })
      .catch(err => console.error('Error fetching settings:', err));
  }, []);

  // Save General Academy Settings
  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralSaving(true);
    try {
      const token = getMemoryToken();
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          academyName,
          whatsappNumber,
          level1Fee,
          level2Fee,
          masterclassFee
        })
      });

      if (res.ok) {
        setGeneralSaved(true);
        setTimeout(() => setGeneralSaved(false), 3000);
      }
    } catch (err) {
      console.error('Error saving settings:', err);
    } finally {
      setGeneralSaving(false);
    }
  };

  // Update Admin Login Credentials (Email & Password)
  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredError(null);
    setCredSuccess(null);

    // Validation
    const trimmedEmail = adminEmail.trim();
    if (!trimmedEmail) {
      setCredError('Administrator email address cannot be empty.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setCredError('Please enter a valid email address.');
      return;
    }

    const isEmailChanging = trimmedEmail.toLowerCase() !== (user?.email || '').toLowerCase();
    const isPasswordChanging = Boolean(newPassword);

    if (!isEmailChanging && !isPasswordChanging) {
      setCredError('No changes detected. Update your email or enter a new password to proceed.');
      return;
    }

    if (isPasswordChanging) {
      if (!currentPassword) {
        setCredError('Please enter your current password to authorize this password change.');
        return;
      }
      if (newPassword.length < 6) {
        setCredError('New password must be at least 6 characters long.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setCredError('New password and confirmation do not match.');
        return;
      }
    }

    setCredSubmitting(true);
    try {
      const token = getMemoryToken();
      const payload: { email?: string; currentPassword?: string; newPassword?: string } = {};

      if (isEmailChanging) {
        payload.email = trimmedEmail;
      }
      if (isPasswordChanging) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const res = await fetch('/api/auth/admin/credentials', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      });

      const resData = await res.json();

      if (res.ok && resData.success) {
        setCredSuccess(resData.message || 'Credentials updated successfully!');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');

        // Update the active session in AuthProvider so the header and navbar reflect the change immediately
        if (resData.user && resData.token) {
          login(resData.user, resData.token);
        }
      } else {
        setCredError(resData.message || 'Failed to update credentials. Please check your current password.');
      }
    } catch (err: any) {
      setCredError(err.message || 'Network error updating credentials. Please try again.');
    } finally {
      setCredSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Admin Settings &amp; Security</h1>
          <p className="text-sm text-slate-500 font-medium">
            Manage your Super Admin login credentials, official WhatsApp contact line, and academy fees.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        
        {/* Card 1: Admin Account & Login Credentials */}
        <Card className="border border-slate-200/80 shadow-sm">
          <Card.Header className="border-b border-slate-100 flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-navy/10 text-brand-navy flex items-center justify-center font-bold">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base">Admin Login Credentials</h3>
                <p className="text-xs text-slate-500">Change your sign-in email address &amp; password</p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-blue-100 text-blue-800 border border-blue-200">
              {user?.role || 'SUPER_ADMIN'}
            </span>
          </Card.Header>

          <Card.Content className="p-6">
            <form onSubmit={handleUpdateCredentials} className="space-y-4 text-xs sm:text-sm">
              
              {/* Current Active Account Indicator */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="text-slate-600 font-medium">Logged in as:</span>
                  <strong className="text-slate-900">{user?.name || 'Administrator'}</strong>
                </div>
                <span className="text-slate-400 font-mono text-[11px] truncate max-w-[140px] sm:max-w-none">
                  {user?.email}
                </span>
              </div>

              {/* Email Address Field */}
              <div>
                <label className="font-extrabold text-slate-700 block mb-1 flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-slate-500" /> Administrator Email Address *
                </label>
                <input 
                  type="email" 
                  required
                  value={adminEmail} 
                  onChange={e => setAdminEmail(e.target.value)} 
                  placeholder="admin@vijiskids.com"
                  className="w-full p-2.5 sm:p-3 rounded-xl border border-slate-300 font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-navy/20 focus:border-brand-navy"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  You will use this email address to log in to the Admin Portal.
                </p>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-4">
                <p className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Password Update (Optional)
                </p>

                {/* Current Password Field */}
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Current Password {newPassword ? <span className="text-rose-500 font-black">*</span> : '(Required if setting new password)'}
                  </label>
                  <div className="relative">
                    <input 
                      type={showCurrentPassword ? 'text' : 'password'}
                      value={currentPassword} 
                      onChange={e => setCurrentPassword(e.target.value)} 
                      placeholder="Enter current password..."
                      className="w-full p-2.5 sm:p-3 pr-10 rounded-xl border border-slate-300 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-navy/20 focus:border-brand-navy"
                    />
                    <button 
                      type="button" 
                      onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* New Password Field */}
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <input 
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword} 
                      onChange={e => setNewPassword(e.target.value)} 
                      placeholder="Leave blank to keep existing password"
                      className="w-full p-2.5 sm:p-3 pr-10 rounded-xl border border-slate-300 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-navy/20 focus:border-brand-navy"
                    />
                    <button 
                      type="button" 
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Minimum 6 characters.</p>
                </div>

                {/* Confirm Password Field */}
                {newPassword && (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Confirm New Password *
                    </label>
                    <div className="relative">
                      <input 
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword} 
                        onChange={e => setConfirmPassword(e.target.value)} 
                        placeholder="Re-enter new password..."
                        className="w-full p-2.5 sm:p-3 pr-10 rounded-xl border border-slate-300 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-navy/20 focus:border-brand-navy"
                      />
                      <button 
                        type="button" 
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Feedback messages */}
              {credError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl font-bold flex items-center gap-2 text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{credError}</span>
                </div>
              )}

              {credSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl font-bold flex items-center gap-2 text-xs">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{credSuccess}</span>
                </div>
              )}

              <Button 
                type="submit" 
                disabled={credSubmitting}
                className="w-full bg-brand-navy hover:bg-brand-navy/90 text-white font-extrabold rounded-xl py-3 flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
              >
                {credSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Updating Credentials...
                  </>
                ) : (
                  <>
                    <Shield className="w-4 h-4" />
                    Update Login Credentials
                  </>
                )}
              </Button>
            </form>
          </Card.Content>
        </Card>

        {/* Card 2: General Academy Configuration */}
        <Card className="border border-slate-200/80 shadow-sm">
          <Card.Header className="border-b border-slate-100 flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                <Save className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base">General Academy Settings</h3>
                <p className="text-xs text-slate-500">Configure academy title, WhatsApp contact line &amp; pricing</p>
              </div>
            </div>
          </Card.Header>

          <Card.Content className="p-6">
            <form onSubmit={handleSaveGeneral} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label className="font-extrabold text-slate-700 block mb-1">Academy Name</label>
                <input 
                  type="text" 
                  value={academyName} 
                  onChange={e => setAcademyName(e.target.value)} 
                  className="w-full p-2.5 sm:p-3 rounded-xl border border-slate-300 font-bold text-slate-800"
                />
              </div>

              <div className="p-4 bg-emerald-50/80 rounded-2xl border border-emerald-200 space-y-2">
                <label className="font-extrabold text-emerald-900 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-emerald-700" /> WhatsApp Contact Line *
                </label>
                <input 
                  type="text" 
                  value={whatsappNumber} 
                  onChange={e => setWhatsappNumber(e.target.value)} 
                  className="w-full p-2.5 sm:p-3 rounded-xl border border-emerald-300 font-black text-emerald-900 bg-white"
                />
                <p className="text-xs text-emerald-800">
                  Target WhatsApp URL: <code>https://wa.me/91{whatsappNumber}</code>
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <p className="text-xs font-black uppercase tracking-wider text-slate-400">
                  Course &amp; Masterclass Pricing
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Level 1 Monthly (₹)</label>
                    <input 
                      type="number" 
                      value={level1Fee} 
                      onChange={e => setLevel1Fee(Number(e.target.value))} 
                      className="w-full p-2 rounded-xl border border-slate-300 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Level 2 Monthly (₹)</label>
                    <input 
                      type="number" 
                      value={level2Fee} 
                      onChange={e => setLevel2Fee(Number(e.target.value))} 
                      className="w-full p-2 rounded-xl border border-slate-300 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Masterclass (₹)</label>
                    <input 
                      type="number" 
                      value={masterclassFee} 
                      onChange={e => setMasterclassFee(Number(e.target.value))} 
                      className="w-full p-2 rounded-xl border border-slate-300 font-bold"
                    />
                  </div>
                </div>
              </div>

              {generalSaved && (
                <div className="p-3 bg-emerald-100 text-emerald-800 rounded-xl font-bold flex items-center gap-2 text-xs">
                  <CheckCircle className="w-4 h-4 text-emerald-700" /> Academy settings updated successfully!
                </div>
              )}

              <Button 
                type="submit" 
                disabled={generalSaving}
                className="w-full bg-brand-navy hover:bg-slate-800 text-white font-bold rounded-xl py-3 flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
              >
                {generalSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" /> Save Academy Settings
                  </>
                )}
              </Button>
            </form>
          </Card.Content>
        </Card>

      </div>
    </div>
  );
};
