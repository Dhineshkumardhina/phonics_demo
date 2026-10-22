import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import {
  Users, GraduationCap, Calendar,
  MessageSquare, BookOpen, ArrowRight, CheckCircle2,
  CreditCard, RefreshCw,
  TrendingUp, ShieldCheck,
  UserCheck, Inbox, Upload
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { PhonicsService, getWhatsAppLink } from '../../services/phonicsService';
import { AdminAnalyticsService } from '../../services/adminAnalyticsService';
import type {
  AdminDashboardData,
  TimeRangeFilter
} from '../../services/adminAnalyticsService';
import type { DemoRequest, AdmissionRequest } from '../../types/phonics.types';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();

  // Instant cache initialization
  const [analytics, setAnalytics] = useState<AdminDashboardData | null>(() => {
    try {
      const cached = sessionStorage.getItem('vka_admin_analytics_cache_all');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>('all');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [showCustomPicker, setShowCustomPicker] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(() => {
    try {
      return !sessionStorage.getItem('vka_admin_analytics_cache_all');
    } catch {
      return true;
    }
  });
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Activity tab state
  const [activeTab, setActiveTab] = useState<'demos' | 'payments'>('demos');

  // Fallback demo & admission requests from phonics service
  const [demoRequests, setDemoRequests] = useState<DemoRequest[]>(() => {
    try {
      return PhonicsService.getDemoRequests();
    } catch {
      return [];
    }
  });
  const [admissionRequests, setAdmissionRequests] = useState<AdmissionRequest[]>(() => {
    try {
      return PhonicsService.getAdmissionRequests();
    } catch {
      return [];
    }
  });

  const analyticsRef = React.useRef<AdminDashboardData | null>(analytics);
  useEffect(() => {
    analyticsRef.current = analytics;
  }, [analytics]);

  const fetchAnalytics = useCallback(async (range: TimeRangeFilter, cStart?: string, cEnd?: string) => {
    try {
      const cacheKey = `vka_admin_analytics_cache_${range}`;
      const localCached = sessionStorage.getItem(cacheKey);
      if (!analyticsRef.current && localCached) {
        try {
          setAnalytics(JSON.parse(localCached));
          setLoading(false);
        } catch {
          setLoading(true);
        }
      } else if (!analyticsRef.current && !localCached) {
        setLoading(true);
      }

      setError(null);

      const params: { timeRange?: TimeRangeFilter; startDate?: string; endDate?: string } = {
        timeRange: range,
      };

      if (range === 'custom') {
        if (cStart) params.startDate = new Date(cStart).toISOString();
        if (cEnd) params.endDate = new Date(cEnd).toISOString();
      }

      const data = await AdminAnalyticsService.getDashboardAnalytics(params);
      setAnalytics(data);

      try {
        sessionStorage.setItem(cacheKey, JSON.stringify(data));
      } catch {
        // Ignore quota limits
      }

      try {
        const [apiDemos, apiAdmissions] = await Promise.all([
          PhonicsService.fetchDemoRequests(),
          PhonicsService.fetchAdmissionRequests(),
        ]);
        setDemoRequests(apiDemos);
        setAdmissionRequests(apiAdmissions);
      } catch {
        setDemoRequests(PhonicsService.getDemoRequests());
        setAdmissionRequests(PhonicsService.getAdmissionRequests());
      }
    } catch (err: any) {
      console.error('Failed to load admin analytics:', err);
      const msg = err.response?.data?.message || err.message || 'Failed to fetch dashboard metrics';
      if (!analyticsRef.current) {
        setError(msg);
      }
    } finally {
      setLoading(false);
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics(timeRange, customStart, customEnd);
  }, [timeRange, customStart, customEnd, fetchAnalytics]);

  const handleSyncData = async () => {
    setIsSyncing(true);
    try {
      await PhonicsService.refreshAllData();
      await fetchAnalytics(timeRange, customStart, customEnd);
    } catch (e) {
      console.error('Error refreshing data:', e);
      setIsSyncing(false);
    }
  };

  const handleRangeChange = (newRange: TimeRangeFilter) => {
    if (newRange === 'custom') {
      setShowCustomPicker(true);
      setTimeRange('custom');
    } else {
      setShowCustomPicker(false);
      setTimeRange(newRange);
    }
  };

  const handleApplyCustomDate = () => {
    if (!customStart || !customEnd) return;
    fetchAnalytics('custom', customStart, customEnd);
  };

  const isSuperAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  if (!isSuperAdmin) {
    return (
      <div className="p-8 max-w-lg mx-auto text-center space-y-4">
        <div className="w-14 h-14 bg-slate-100 text-slate-700 rounded-2xl flex items-center justify-center mx-auto">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Administrator Access Required</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          This dashboard is reserved for authorized academy directors and administrative staff.
        </p>
        <div className="pt-2">
          <Link to="/admin/phonics">
            <Button className="bg-brand-navy text-white hover:bg-slate-800 text-xs font-bold rounded-xl">
              Go to Inquiries &rarr;
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const formatCurrency = (amt: number) => {
    return `₹${amt.toLocaleString('en-IN')}`;
  };

  const timeFilterLabels: Array<{ key: TimeRangeFilter; label: string }> = [
    { key: 'all', label: 'All Time' },
    { key: 'today', label: 'Today' },
    { key: '7d', label: 'Last 7 Days' },
    { key: '30d', label: 'Last 30 Days' },
    { key: '90d', label: 'Last 90 Days' },
    { key: 'year', label: 'Past Year' },
    { key: 'custom', label: 'Custom' },
  ];

  const totalInquiriesCount = demoRequests.length + admissionRequests.length || (analytics?.recentActivity.demos.length ?? 0) + (analytics?.recentActivity.admissions.length ?? 0);

  return (
    <div className="space-y-6">

      {/* Academy Overview Header */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Academy Overview</h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            {analytics ? (
              `${analytics.users.totalStudents} ${analytics.users.totalStudents === 1 ? 'Student' : 'Students'} • ${analytics.users.totalTeachers} ${analytics.users.totalTeachers === 1 ? 'Tutor' : 'Tutors'} • ${analytics.coursesAndClasses.activeCourses} Active Courses • ${analytics.enrollments.totalEnrollments} Total Enrollments`
            ) : (
              'Comprehensive overview of enrollments, student attendance, and academy performance.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
          <Button
            onClick={handleSyncData}
            disabled={isSyncing || loading}
            variant="outline"
            className="text-xs font-bold text-slate-700 border-slate-300 hover:bg-slate-50 rounded-xl gap-1.5 h-9"
            title="Refresh latest data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Refreshing...' : 'Refresh Data'}
          </Button>

          <Link to="/admin/resources?upload=true">
            <Button className="bg-brand-yellow hover:bg-yellow-400 text-brand-navy text-xs font-black rounded-xl h-9 shadow-xs flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" /> Upload Document
            </Button>
          </Link>

          <Link to="/admin/resources">
            <Button variant="outline" className="text-xs font-bold text-slate-700 border-slate-300 hover:bg-slate-50 rounded-xl h-9">
              Documents Hub
            </Button>
          </Link>

          <Link to="/admin/phonics">
            <Button className="bg-brand-navy hover:bg-slate-800 text-white text-xs font-bold rounded-xl h-9 shadow-xs">
              Inquiries ({totalInquiriesCount})
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200">
          {error}
        </div>
      )}

      {/* Date Filter Bar */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex flex-col gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-2">Filter:</span>
          {timeFilterLabels.map(({ key, label }) => {
            const isActive = timeRange === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleRangeChange(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-brand-navy text-white font-bold shadow-xs'
                    : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Custom Date Pickers */}
        {showCustomPicker && (
          <div className="flex flex-wrap items-center gap-2 text-xs pt-1 border-t border-slate-100">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-medium">From:</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-brand-navy"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-medium">To:</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-brand-navy"
              />
            </div>
            <Button
              size="sm"
              onClick={handleApplyCustomDate}
              disabled={!customStart || !customEnd || loading}
              className="bg-brand-navy text-white hover:bg-slate-800 text-xs px-3 py-1 rounded-lg"
            >
              Apply Filter
            </Button>
          </div>
        )}
      </div>

      {/* Loading Skeleton */}
      {loading && !analytics && (
        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="h-28 bg-slate-200 rounded-2xl" />
            ))}
          </div>
        </div>
      )}

      {/* KPI Stat Cards (Clean, Professional, Non-Rainbow) */}
      {analytics && (
        <>
          {/* Row 1: Academy Community & Enrollment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

            {/* Students */}
            <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all">
              <Card.Content className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Students</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">
                      {analytics.users.totalStudents}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                    <Users className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                  <span className="text-slate-500 font-medium">Active Learners</span>
                  <Link to="/admin/students" className="text-brand-navy font-bold hover:underline inline-flex items-center gap-1">
                    Manage Students &rarr;
                  </Link>
                </div>
              </Card.Content>
            </Card>

            {/* Teachers */}
            <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all">
              <Card.Content className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Faculty &amp; Tutors</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">
                      {analytics.users.totalTeachers}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                  <span className="text-slate-500 font-medium">Assigned Educators</span>
                  <Link to="/admin/teachers" className="text-brand-navy font-bold hover:underline inline-flex items-center gap-1">
                    Manage Faculty &rarr;
                  </Link>
                </div>
              </Card.Content>
            </Card>

            {/* Parents */}
            <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all">
              <Card.Content className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Parent Accounts</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">
                      {analytics.users.totalParents}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                    <UserCheck className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                  <span className="text-slate-500 font-medium">Registered Guardians</span>
                  <Link to="/admin/students" className="text-brand-navy font-bold hover:underline inline-flex items-center gap-1">
                    Manage Parents &rarr;
                  </Link>
                </div>
              </Card.Content>
            </Card>

            {/* Enrollments */}
            <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all">
              <Card.Content className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Enrollments</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">
                      {analytics.enrollments.totalEnrollments}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                    <BookOpen className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                  <span className="text-slate-500 font-medium">{analytics.coursesAndClasses.activeCourses} Active Courses</span>
                  <span className="text-slate-400 font-medium">+{analytics.enrollments.newEnrollmentsInRange} in range</span>
                </div>
              </Card.Content>
            </Card>

          </div>

          {/* Row 2: Operations, Attendance & Revenue */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

            {/* Classes Today */}
            <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all">
              <Card.Content className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Today's Classes</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">
                      {analytics.coursesAndClasses.todayClasses}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                    <Calendar className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                  <span className="text-slate-500 font-medium">{analytics.coursesAndClasses.upcomingLiveClasses} upcoming sessions</span>
                  <Link to="/admin/classes" className="text-brand-navy font-bold hover:underline">
                    View Schedule &rarr;
                  </Link>
                </div>
              </Card.Content>
            </Card>

            {/* Fee Collections */}
            <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all">
              <Card.Content className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Fee Collections</p>
                    <p className="text-2xl font-black text-emerald-700 mt-1">
                      {formatCurrency(analytics.financials.successfulPaymentsAmount)}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-700">
                    <CreditCard className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                  <span className="text-emerald-700 font-semibold">{analytics.financials.successfulPaymentsCount} paid</span>
                  <span className="text-amber-700 font-semibold">{analytics.financials.pendingPaymentsCount} pending</span>
                </div>
              </Card.Content>
            </Card>

            {/* Attendance Rate */}
            <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all">
              <Card.Content className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Attendance Rate</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">
                      {analytics.attendance.totalSessions > 0 ? `${analytics.attendance.attendanceRate}%` : '0%'}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                  <span className="text-slate-500 font-medium">{analytics.attendance.totalSessions} sessions logged</span>
                  <span className="text-slate-500 font-semibold bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                    Educator Portal
                  </span>
                </div>
              </Card.Content>
            </Card>

            {/* Inquiries */}
            <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all">
              <Card.Content className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pending Inquiries</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">
                      {totalInquiriesCount}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                    <Inbox className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                  <span className="text-slate-500 font-medium">Demo &amp; Admissions</span>
                  <Link to="/admin/phonics" className="text-brand-navy font-bold hover:underline">
                    Review Inquiries &rarr;
                  </Link>
                </div>
              </Card.Content>
            </Card>

          </div>

          {/* Main Visual Section: Monthly Chart & Live Activity Stream */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* Growth Trends Chart */}
            <Card className="lg:col-span-2 border border-slate-200 shadow-xs">
              <Card.Header className="flex justify-between items-center border-b border-slate-100">
                <div>
                  <Card.Title className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-brand-navy" />
                    Enrollment &amp; Revenue Trends
                  </Card.Title>
                  <p className="text-xs text-slate-500 mt-0.5">Historical breakdown over the past 6 months</p>
                </div>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-full bg-brand-navy inline-block" /> Enrollments
                  </span>
                  <span className="flex items-center gap-1.5 text-emerald-700">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Revenue (₹)
                  </span>
                </div>
              </Card.Header>
              <Card.Content className="p-6">
                {analytics.chartData.some((d) => d.enrollments > 0 || d.revenue > 0) ? (
                  <div className="h-[280px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics.chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} domain={[0, 'auto']} />
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#fff',
                            borderRadius: '12px',
                            border: '1px solid #e2e8f0',
                            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                            fontSize: '12px'
                          }}
                          formatter={(val: any, name: any) => [
                            name === 'revenue' ? `₹${Number(val).toLocaleString('en-IN')}` : val,
                            name === 'revenue' ? 'Revenue' : 'Enrollments'
                          ]}
                        />
                        <Area
                          type="monotone"
                          dataKey="enrollments"
                          stroke="#1B2956"
                          strokeWidth={2.5}
                          fillOpacity={0.15}
                          fill="#1B2956"
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#10b981"
                          strokeWidth={2}
                          fillOpacity={0.15}
                          fill="#10b981"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-[280px] w-full flex flex-col items-center justify-center text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200 p-6 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                      <TrendingUp className="w-6 h-6 stroke-[1.5]" />
                    </div>
                    <p className="text-sm font-bold text-slate-700">No enrollment or revenue activity yet</p>
                    <p className="text-xs text-slate-400 max-w-sm mt-1">
                      Monthly 6-month growth curves will automatically generate here once student enrollments and fee payments are logged.
                    </p>
                  </div>
                )}
              </Card.Content>
            </Card>

            {/* Live Activity Stream */}
            <Card className="flex flex-col border border-slate-200 shadow-xs">
              <Card.Header className="border-b border-slate-100 flex flex-col gap-2">
                <Card.Title className="text-base font-bold text-slate-900">Recent Inquiries &amp; Activity</Card.Title>
                <div className="flex gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setActiveTab('demos')}
                    className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                      activeTab === 'demos' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Inquiries ({totalInquiriesCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('payments')}
                    className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                      activeTab === 'payments' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Payments ({analytics.recentActivity.payments.length})
                  </button>
                </div>
              </Card.Header>

              <Card.Content className="p-0 flex-grow flex flex-col overflow-y-auto max-h-[340px] divide-y divide-slate-100">
                {activeTab === 'demos' && (
                  totalInquiriesCount === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2 min-h-[240px]">
                      <CheckCircle2 className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-xs text-slate-500 font-medium">No pending inquiries. All caught up!</p>
                    </div>
                  ) : (
                    [
                      ...demoRequests.slice(0, 3).map(r => ({ ...r, kind: 'Demo' })),
                      ...admissionRequests.slice(0, 3).map(a => ({ ...a, kind: 'Admission' })),
                      ...(demoRequests.length === 0 && admissionRequests.length === 0 ? analytics.recentActivity.demos.map(d => ({ ...d, kind: 'Demo' })) : [])
                    ].slice(0, 5).map((req: any) => (
                      <div key={req.id} className="p-3.5 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl font-bold flex items-center justify-center shrink-0 text-sm bg-slate-100 text-slate-800">
                            {(req.parentName || 'P').charAt(0)}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-bold text-slate-900">{req.parentName}</p>
                              <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-slate-100 text-slate-700">
                                {req.kind}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500">Child: {req.childName} • {req.courseLevel}</p>
                            <p className="text-[10px] text-slate-400">{req.phone}</p>
                          </div>
                        </div>
                        <a
                          href={getWhatsAppLink(`Hello ${req.parentName}, regarding your ${req.kind.toLowerCase()} inquiry for ${req.childName} at Vijis Kids Academy!`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer transition-all shrink-0"
                          title="WhatsApp Parent"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    ))
                  )
                )}

                {activeTab === 'payments' && (
                  analytics.recentActivity.payments.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2 min-h-[240px]">
                      <CreditCard className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-xs text-slate-500 font-medium">No completed payments found for this period.</p>
                    </div>
                  ) : (
                    analytics.recentActivity.payments.map((p) => (
                      <div key={p.id} className="p-3.5 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 font-bold flex items-center justify-center shrink-0">
                            <CreditCard className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-900">{p.userName}</p>
                            <p className="text-[11px] text-slate-500">{p.userEmail}</p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-black text-emerald-700">{formatCurrency(p.amount)}</p>
                          <span className="text-[10px] text-slate-500 font-medium">
                            {p.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )
                )}
              </Card.Content>

              <Card.Footer className="bg-slate-50 border-t border-slate-100 p-3 text-center">
                <Link to="/admin/phonics" className="text-xs font-bold text-brand-navy hover:underline inline-flex items-center gap-1">
                  View Full Inquiries &amp; Admissions <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </Card.Footer>
            </Card>

          </div>
        </>
      )}

      {/* Academy Management Shortcuts (Clean, Professional White Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all rounded-2xl p-6 bg-white">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center mb-3">
            <BookOpen className="w-5 h-5 text-brand-navy" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Phonics Curriculum &amp; Levels</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4 leading-relaxed">
            Manage Level 1 &amp; Level 2 course modules, fee structures, and weekly timing slots.
          </p>
          <Link to="/admin/phonics">
            <Button className="w-full rounded-xl bg-brand-navy hover:bg-slate-800 text-white font-bold text-xs py-2.5">
              Open Phonics Management &rarr;
            </Button>
          </Link>
        </Card>

        <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all rounded-2xl p-6 bg-white">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center mb-3">
            <Upload className="w-5 h-5 text-amber-600" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Document Upload &amp; Library</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4 leading-relaxed">
            Upload new worksheets, study notes, practice materials, and assign or distribute to students.
          </p>
          <Link to="/admin/resources?upload=true">
            <Button className="w-full rounded-xl bg-brand-yellow hover:bg-yellow-400 text-brand-navy font-black text-xs py-2.5">
              Upload Document Now &rarr;
            </Button>
          </Link>
        </Card>

        <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all rounded-2xl p-6 bg-white">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
            <MessageSquare className="w-5 h-5 text-emerald-600" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Official WhatsApp Line</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4 leading-relaxed">
            Direct academy contact active at 8220853392. Send messages and updates to parents.
          </p>
          <a
            href={getWhatsAppLink('Hello! This is Vijis Kids Academy Admin.')}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2.5">
              Launch WhatsApp (8220853392) &rarr;
            </Button>
          </a>
        </Card>
      </div>

    </div>
  );
};
