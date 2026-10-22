import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './app/providers';
import { ProtectedRoute } from './security/ProtectedRoute';

// Public Layout & Core Pages - Directly imported for 0ms instantaneous first paint
import { PublicLayout } from './public/layouts/PublicLayout';
import { Home } from './public/pages/Home';
const PhonicsPage = lazy(() => import('./public/pages/PhonicsPage').then(m => ({ default: m.PhonicsPage })));
const PhonicsMasterclassPage = lazy(() => import('./public/pages/PhonicsMasterclassPage').then(m => ({ default: m.PhonicsMasterclassPage })));
const PublicProductsPage = lazy(() => import('./public/pages/PublicProductsPage').then(m => ({ default: m.PublicProductsPage })));
const About = lazy(() => import('./public/pages/Placeholders').then(m => ({ default: m.About })));
const Gallery = lazy(() => import('./public/pages/Placeholders').then(m => ({ default: m.Gallery })));
const Blog = lazy(() => import('./public/pages/Placeholders').then(m => ({ default: m.Blog })));
const Contact = lazy(() => import('./public/pages/Placeholders').then(m => ({ default: m.Contact })));
const CheckoutPage = lazy(() => import('./public/pages/CheckoutPage').then(m => ({ default: m.CheckoutPage })));


// Separate Authentication Pages
const StudentLogin = lazy(() => import('./auth/pages/StudentLogin').then(m => ({ default: m.StudentLogin })));
const StudentRegister = lazy(() => import('./auth/pages/StudentRegister').then(m => ({ default: m.StudentRegister })));
const ParentLogin = lazy(() => import('./auth/pages/ParentLogin').then(m => ({ default: m.ParentLogin })));
const TeacherLogin = lazy(() => import('./auth/pages/TeacherLogin').then(m => ({ default: m.TeacherLogin })));
const AdminLogin = lazy(() => import('./auth/pages/AdminLogin').then(m => ({ default: m.AdminLogin })));
const CommonLogin = lazy(() => import('./auth/pages/CommonLogin').then(m => ({ default: m.CommonLogin })));
const ForgotPassword = lazy(() => import('./auth/pages/ForgotPassword').then(m => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import('./auth/pages/ResetPassword').then(m => ({ default: m.ResetPassword })));

// Admin Portal
const AdminLayout = lazy(() => import('./admin/layouts/AdminLayout').then(m => ({ default: m.AdminLayout })));
const AdminDashboard = lazy(() => import('./admin/pages/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const AdminPhonicsManagement = lazy(() => import('./admin/pages/AdminPhonicsManagement').then(m => ({ default: m.AdminPhonicsManagement })));
const AdminMasterclassManagement = lazy(() => import('./admin/pages/AdminMasterclassManagement').then(m => ({ default: m.AdminMasterclassManagement })));
const AdminStudentsManagement = lazy(() => import('./admin/pages/AdminStudentsManagement').then(m => ({ default: m.AdminStudentsManagement })));
const AdminTeachersManagement = lazy(() => import('./admin/pages/AdminTeachersManagement').then(m => ({ default: m.AdminTeachersManagement })));
const AdminClassesManagement = lazy(() => import('./admin/pages/AdminClassesManagement').then(m => ({ default: m.AdminClassesManagement })));
const AdminFeesManagement = lazy(() => import('./admin/pages/AdminFeesManagement').then(m => ({ default: m.AdminFeesManagement })));
const AdminNoticesManagement = lazy(() => import('./admin/pages/AdminNoticesManagement').then(m => ({ default: m.AdminNoticesManagement })));
const AdminSettings = lazy(() => import('./admin/pages/AdminSettings').then(m => ({ default: m.AdminSettings })));
const AdminAuditLogs = lazy(() => import('./admin/pages/AdminAuditLogs').then(m => ({ default: m.AdminAuditLogs })));
const AdminResourcesManagement = lazy(() => import('./admin/pages/AdminResourcesManagement').then(m => ({ default: m.AdminResourcesManagement })));
const AdminAttendanceManagement = lazy(() => import('./admin/pages/AdminAttendanceManagement').then(m => ({ default: m.AdminAttendanceManagement })));
const AdminParentsManagement = lazy(() => import('./admin/pages/AdminParentsManagement').then(m => ({ default: m.AdminParentsManagement })));

// Teacher Portal
const TeacherLayout = lazy(() => import('./teacher/layouts/TeacherLayout').then(m => ({ default: m.TeacherLayout })));
const TeacherDashboard = lazy(() => import('./teacher/pages/TeacherDashboard').then(m => ({ default: m.TeacherDashboard })));

// Parent Portal
const ParentLayout = lazy(() => import('./parent/layouts/ParentLayout').then(m => ({ default: m.ParentLayout })));
const ParentDashboard = lazy(() => import('./parent/pages/ParentDashboard').then(m => ({ default: m.ParentDashboard })));
const ParentCourses = lazy(() => import('./parent/pages/ParentCourses').then(m => ({ default: m.ParentCourses })));
const ParentLiveClasses = lazy(() => import('./parent/pages/ParentLiveClasses').then(m => ({ default: m.ParentLiveClasses })));
const ParentAttendance = lazy(() => import('./parent/pages/ParentAttendance').then(m => ({ default: m.ParentAttendance })));
const ParentAssignments = lazy(() => import('./parent/pages/ParentAssignments').then(m => ({ default: m.ParentAssignments })));
const ParentPayments = lazy(() => import('./parent/pages/ParentPayments').then(m => ({ default: m.ParentPayments })));
const ParentNotifications = lazy(() => import('./parent/pages/ParentNotifications').then(m => ({ default: m.ParentNotifications })));
const ParentNotices = lazy(() => import('./parent/pages/ParentNotices').then(m => ({ default: m.ParentNotices })));

// Student Portal
const StudentLayout = lazy(() => import('./student/layouts/StudentLayout').then(m => ({ default: m.StudentLayout })));
const StudentDashboard = lazy(() => import('./student/pages/StudentDashboard').then(m => ({ default: m.StudentDashboard })));
const StudentSchedule = lazy(() => import('./student/pages/StudentSubPages').then(m => ({ default: m.StudentSchedule })));
const StudentMeetings = lazy(() => import('./student/pages/StudentSubPages').then(m => ({ default: m.StudentMeetings })));
const StudentAssignments = lazy(() => import('./student/pages/StudentSubPages').then(m => ({ default: m.StudentAssignments })));
const StudentAttendance = lazy(() => import('./student/pages/StudentSubPages').then(m => ({ default: m.StudentAttendance })));
const StudentNotices = lazy(() => import('./student/pages/StudentSubPages').then(m => ({ default: m.StudentNotices })));
const StudentProfile = lazy(() => import('./student/pages/StudentSubPages').then(m => ({ default: m.StudentProfile })));
const StudentDocumentsPage = lazy(() => import('./student/pages/StudentDocumentsPage').then(m => ({ default: m.StudentDocumentsPage })));

// Placeholder
const PortalPlaceholder = lazy(() => import('./components/PortalPlaceholder').then(m => ({ default: m.PortalPlaceholder })));

// Premium White Loading Screen
const RouteLoadingFallback = () => (
  <div
    className="min-h-screen flex flex-col items-center justify-center font-sans select-none bg-white"
  >
    {/* Subtle background tint */}
    <div className="absolute inset-0 pointer-events-none bg-slate-50/50" />

    <div className="relative flex flex-col items-center gap-8">
      {/* Orbital rings + logo */}
      <div className="relative flex items-center justify-center">
        {/* Outer spinning ring — brand navy */}
        <div
          className="absolute"
          style={{
            width: 108,
            height: 108,
            borderRadius: '50%',
            border: '2px solid transparent',
            borderTopColor: '#122144',
            borderRightColor: 'rgba(18,33,68,0.18)',
            borderBottomColor: 'transparent',
            borderLeftColor: 'rgba(18,33,68,0.08)',
            animation: 'vka-spin 1.4s cubic-bezier(0.4,0,0.6,1) infinite',
          }}
        />
        {/* Inner counter ring — brand orange accent */}
        <div
          className="absolute"
          style={{
            width: 88,
            height: 88,
            borderRadius: '50%',
            border: '1.5px solid transparent',
            borderBottomColor: 'rgba(247,140,107,0.5)',
            borderLeftColor: 'rgba(247,140,107,0.2)',
            animation: 'vka-spin-rev 2s linear infinite',
          }}
        />
        {/* Logo card */}
        <div
          className="w-[68px] h-[68px] rounded-2xl bg-white border border-slate-100 flex items-center justify-center"
          style={{
            boxShadow: '0 4px 24px rgba(18,33,68,0.10), 0 1px 4px rgba(18,33,68,0.06)',
            animation: 'vka-breathe 3s ease-in-out infinite',
          }}
        >
          <img src="/vka-logo.png" alt="Vijis Kids Academy" className="h-11 w-auto object-contain" />
        </div>
      </div>

      {/* Academy name */}
      <div className="text-center space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-navy tracking-tight">
          Vijis Kids <span className="text-brand-orange">Academy</span>
        </h1>
        <p className="text-[11px] text-slate-400 font-semibold tracking-[0.2em] uppercase">
          Phonics &amp; Early Learning
        </p>
      </div>

      {/* Slim progress bar */}
      <div className="w-44 sm:w-56 h-[3px] rounded-full bg-slate-100 overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{
            width: '100%',
            backgroundColor: '#122144',
          }}
        />
      </div>

      {/* Status text */}
      <p
        className="text-[11px] text-slate-400 font-semibold tracking-widest uppercase"
        style={{ animation: 'vka-fade 1.6s ease-in-out infinite alternate' }}
      >
        Loading...
      </p>
    </div>

    {/* Keyframes */}
    <style>{`
      @keyframes vka-spin {
        to { transform: rotate(360deg); }
      }
      @keyframes vka-spin-rev {
        to { transform: rotate(-360deg); }
      }
      @keyframes vka-breathe {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.05); }
      }
      @keyframes vka-shimmer {
        0% { background-position: 200% 0; }
        100% { background-position: -200% 0; }
      }
      @keyframes vka-fade {
        0% { opacity: 0.3; }
        100% { opacity: 0.8; }
      }
    `}</style>
  </div>
);

// Idle prefetching for instantaneous page transitions
if (typeof window !== 'undefined') {
  const prefetchPublicRoutes = () => {
    import('./public/pages/PhonicsPage').catch(() => {});
    import('./public/pages/PublicProductsPage').catch(() => {});
    import('./public/pages/PhonicsMasterclassPage').catch(() => {});
  };
  if ('requestIdleCallback' in window) {
    (window as any).requestIdleCallback(prefetchPublicRoutes, { timeout: 2500 });
  } else {
    setTimeout(prefetchPublicRoutes, 1800);
  }
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            {/* Public Marketing Routes */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/phonics" element={<PhonicsPage />} />
              <Route path="/products" element={<PublicProductsPage />} />
              <Route path="/documents-products" element={<PublicProductsPage />} />
              <Route path="/resources" element={<PublicProductsPage />} />
              <Route path="/study-notes" element={<PublicProductsPage />} />
              <Route path="/downloads" element={<PublicProductsPage />} />
              <Route path="/phonics-masterclass" element={<PhonicsMasterclassPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/payment" element={<Navigate to="/checkout" replace />} />
              <Route path="/about" element={<About />} />
              <Route path="/programs" element={<Navigate to="/phonics" replace />} />
              <Route path="/admissions" element={<Navigate to="/phonics" replace />} />
              <Route path="/register" element={<Navigate to="/student/register" replace />} />
              <Route path="/registrations" element={<Navigate to="/student/register" replace />} />
              <Route path="/gallery" element={<Gallery />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/resources" element={<Navigate to="/" replace />} />
              <Route path="/downloads" element={<Navigate to="/" replace />} />
            </Route>
            
            {/* Dedicated Login Routes & Aliases */}
            <Route path="/student/login" element={<StudentLogin />} />
            <Route path="/student-login" element={<Navigate to="/student/login" replace />} />
            <Route path="/login/student" element={<Navigate to="/student/login" replace />} />

            <Route path="/parent/login" element={<ParentLogin />} />
            <Route path="/parent-login" element={<Navigate to="/parent/login" replace />} />
            <Route path="/login/parent" element={<Navigate to="/parent/login" replace />} />

            <Route path="/teacher/login" element={<TeacherLogin />} />
            <Route path="/teachers/login" element={<Navigate to="/teacher/login" replace />} />
            <Route path="/teacher-login" element={<Navigate to="/teacher/login" replace />} />
            <Route path="/login/teacher" element={<Navigate to="/teacher/login" replace />} />

            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin-login" element={<Navigate to="/admin/login" replace />} />
            <Route path="/login/admin" element={<Navigate to="/admin/login" replace />} />

            {/* General fallback login */}
            <Route path="/login" element={<CommonLogin />} />

            {/* Student Registration Routes */}
            <Route path="/student/register" element={<StudentRegister />} />
            <Route path="/register" element={<StudentRegister />} />
            <Route path="/register-student" element={<StudentRegister />} />
            <Route path="/student-register" element={<StudentRegister />} />

            {/* Password Management */}
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            
            {/* Admin Portal Protected Routes */}
            <Route path="/admin" element={
              <ProtectedRoute allowedRoles={['ADMIN', 'SUPER_ADMIN']}>
                <AdminLayout />
              </ProtectedRoute>
            }>
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="phonics" element={<AdminPhonicsManagement />} />
              <Route path="resources" element={<AdminResourcesManagement />} />
              <Route path="phonics-masterclass" element={<AdminMasterclassManagement />} />
              <Route path="students" element={<AdminStudentsManagement />} />
              <Route path="parents" element={<AdminParentsManagement />} />
              <Route path="teachers" element={<AdminTeachersManagement />} />
              <Route path="classes" element={<AdminClassesManagement />} />
              <Route path="attendance" element={<Navigate to="/teacher/attendance" replace />} />
              <Route path="fees" element={<AdminFeesManagement />} />
              <Route path="notices" element={<AdminNoticesManagement />} />
              <Route path="audit-logs" element={<AdminAuditLogs />} />
              <Route path="settings" element={<AdminSettings />} />

              {/* Registration, Admission, Demo & Inquiry aliases smoothly redirecting to desired admin sections */}
              <Route path="registrations" element={<Navigate to="/admin/phonics?tab=ADMISSIONS" replace />} />
              <Route path="course-registrations" element={<Navigate to="/admin/phonics?tab=ADMISSIONS" replace />} />
              <Route path="admissions" element={<Navigate to="/admin/phonics?tab=ADMISSIONS" replace />} />
              <Route path="admission-applications" element={<Navigate to="/admin/phonics?tab=ADMISSIONS" replace />} />
              <Route path="demos" element={<Navigate to="/admin/phonics?tab=DEMO_REQUESTS" replace />} />
              <Route path="demo-requests" element={<Navigate to="/admin/phonics?tab=DEMO_REQUESTS" replace />} />
              <Route path="inquiries" element={<Navigate to="/admin/phonics?tab=ADMISSIONS" replace />} />

              {/* Document upload & library aliases */}
              <Route path="upload" element={<Navigate to="/admin/resources?upload=true" replace />} />
              <Route path="upload-document" element={<Navigate to="/admin/resources?upload=true" replace />} />
              <Route path="document-upload" element={<Navigate to="/admin/resources?upload=true" replace />} />
              <Route path="documents" element={<Navigate to="/admin/resources" replace />} />
              <Route path="document" element={<Navigate to="/admin/resources" replace />} />

              {/* Legacy & schedule aliases smoothly redirecting to canonical sections */}
              <Route path="programs" element={<Navigate to="/admin/phonics" replace />} />
              <Route path="meetings" element={<Navigate to="/admin/classes" replace />} />
              <Route path="schedule" element={<Navigate to="/admin/classes" replace />} />
              <Route path="class-schedule" element={<Navigate to="/admin/classes" replace />} />
              <Route path="timetable" element={<Navigate to="/admin/classes" replace />} />
              <Route path="reports" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="security" element={<Navigate to="/admin/audit-logs" replace />} />
              <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
            </Route>
            
            {/* Teacher Portal Protected Routes */}
            <Route path="/teacher" element={
              <ProtectedRoute allowedRoles={['TEACHER', 'ADMIN', 'SUPER_ADMIN']}>
                <TeacherLayout />
              </ProtectedRoute>
            }>
              <Route index element={<Navigate to="/teacher/dashboard" replace />} />
              <Route path="dashboard" element={<TeacherDashboard />} />
              <Route path="phonics" element={<AdminPhonicsManagement hideCourses={true} />} />
              <Route path="classes" element={<AdminClassesManagement />} />
              <Route path="resources" element={<AdminResourcesManagement />} />
              <Route path="phonics-masterclass" element={<AdminMasterclassManagement />} />
              <Route path="students" element={<AdminStudentsManagement />} />
              <Route path="parents" element={<AdminParentsManagement />} />
              <Route path="attendance" element={<AdminAttendanceManagement />} />
              <Route path="notices" element={<AdminNoticesManagement />} />

              {/* Registration & Demo booking aliases */}
              <Route path="registrations" element={<Navigate to="/teacher/phonics?tab=ADMISSIONS" replace />} />
              <Route path="course-registrations" element={<Navigate to="/teacher/phonics?tab=ADMISSIONS" replace />} />
              <Route path="admissions" element={<Navigate to="/teacher/phonics?tab=ADMISSIONS" replace />} />
              <Route path="admission-applications" element={<Navigate to="/teacher/phonics?tab=ADMISSIONS" replace />} />
              <Route path="demos" element={<Navigate to="/teacher/phonics?tab=DEMO_REQUESTS" replace />} />
              <Route path="demo-requests" element={<Navigate to="/teacher/phonics?tab=DEMO_REQUESTS" replace />} />
              <Route path="inquiries" element={<Navigate to="/teacher/phonics?tab=ADMISSIONS" replace />} />

              {/* Legacy navigation aliases */}
              <Route path="meetings" element={<Navigate to="/teacher/classes" replace />} />
              <Route path="schedule" element={<Navigate to="/teacher/classes" replace />} />
              <Route path="class-schedule" element={<Navigate to="/teacher/classes" replace />} />
              <Route path="timetable" element={<Navigate to="/teacher/classes" replace />} />
              <Route path="assignments" element={<Navigate to="/teacher/resources" replace />} />
              <Route path="*" element={<Navigate to="/teacher/dashboard" replace />} />
            </Route>

            {/* Parent Portal Protected Routes */}
            <Route path="/parent" element={
              <ProtectedRoute allowedRoles={['PARENT', 'SUPER_ADMIN', 'ADMIN']}>
                <ParentLayout />
              </ProtectedRoute>
            }>
              <Route index element={<Navigate to="/parent/dashboard" replace />} />
              <Route path="dashboard" element={<ParentDashboard />} />
              <Route path="courses" element={<ParentCourses />} />
              <Route path="live-classes" element={<ParentLiveClasses />} />
              <Route path="classes" element={<Navigate to="/parent/live-classes" replace />} />
              <Route path="meetings" element={<Navigate to="/parent/live-classes" replace />} />
              <Route path="schedule" element={<Navigate to="/parent/live-classes" replace />} />
              <Route path="class-schedule" element={<Navigate to="/parent/live-classes" replace />} />
              <Route path="timetable" element={<Navigate to="/parent/live-classes" replace />} />
              <Route path="attendance" element={<ParentAttendance />} />
              <Route path="assignments" element={<ParentAssignments />} />
              <Route path="payments" element={<ParentPayments />} />
              <Route path="invoices" element={<Navigate to="/parent/payments" replace />} />
              <Route path="notices" element={<ParentNotices />} />
              <Route path="notice-board" element={<Navigate to="/parent/notices" replace />} />
              <Route path="announcements" element={<Navigate to="/parent/notices" replace />} />
              <Route path="notifications" element={<ParentNotifications />} />
              <Route path="*" element={<PortalPlaceholder />} />
            </Route>
            
            {/* Student Portal Protected Routes */}
            <Route path="/student" element={
              <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN', 'SUPER_ADMIN']}>
                <StudentLayout />
              </ProtectedRoute>
            }>
              <Route index element={<Navigate to="/student/dashboard" replace />} />
              <Route path="dashboard" element={<StudentDashboard />} />
              <Route path="documents" element={<StudentDocumentsPage />} />
              <Route path="study-materials" element={<Navigate to="/student/documents" replace />} />
              <Route path="notes" element={<Navigate to="/student/documents" replace />} />
              <Route path="worksheets" element={<Navigate to="/student/documents" replace />} />
              <Route path="schedule" element={<StudentSchedule />} />
              <Route path="classes" element={<Navigate to="/student/schedule" replace />} />
              <Route path="class-schedule" element={<Navigate to="/student/schedule" replace />} />
              <Route path="timetable" element={<Navigate to="/student/schedule" replace />} />
              <Route path="meetings" element={<StudentMeetings />} />
              <Route path="assignments" element={<StudentAssignments />} />
              <Route path="attendance" element={<StudentAttendance />} />
              <Route path="notices" element={<StudentNotices />} />
              <Route path="profile" element={<StudentProfile />} />
              <Route path="*" element={<PortalPlaceholder />} />
            </Route>
            
            {/* Catch-all Redirects */}
            <Route path="/teachers/*" element={<Navigate to="/teacher" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
