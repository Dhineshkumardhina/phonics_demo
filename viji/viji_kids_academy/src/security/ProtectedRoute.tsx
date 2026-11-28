import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../app/providers';
import type { Role } from '../auth/auth.types';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: Role[];
  redirectTo?: string;
}

import { getRoleDashboardPath } from './roleUtils';
export { getRoleDashboardPath };

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ 
  children, 
  allowedRoles,
  redirectTo = '/login'
}) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-brand-light">
        <div className="relative flex items-center justify-center mb-4">
          <div className="w-16 h-16 rounded-full border-4 border-brand-yellow/30 border-t-brand-navy animate-spin" />
          <img src="/demo-mark.svg" alt="Demo Platform" className="absolute w-8 h-8 object-contain" />
        </div>
        <p className="text-sm font-bold text-brand-navy tracking-wide">
          Verifying security session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    // Unauthenticated user: redirect directly to the specific login page based on URL prefix
    let targetLogin = redirectTo;
    if (location.pathname.startsWith('/admin')) {
      targetLogin = '/admin/login';
    } else if (location.pathname.startsWith('/teacher')) {
      targetLogin = '/teacher/login';
    } else if (location.pathname.startsWith('/parent')) {
      targetLogin = '/parent/login';
    } else if (location.pathname.startsWith('/student')) {
      targetLogin = '/student/login';
    }
    return <Navigate to={targetLogin} state={{ from: location }} replace />;
  }

  const isAllowed = !allowedRoles || allowedRoles.some((r) => {
    if ((r === 'ADMIN' || r === 'SUPER_ADMIN') && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN')) {
      return true;
    }
    return user.role === r;
  });

  if (!isAllowed) {
    // Authenticated user with the WRONG role: redirect to their own dashboard
    const ownDashboard = getRoleDashboardPath(user.role);
    return <Navigate to={ownDashboard} replace />;
  }

  return <>{children}</>;
};
