import type { Role } from '../auth/auth.types';

export const getRoleDashboardPath = (role: Role): string => {
  switch (role) {
    case 'SUPER_ADMIN':
    case 'ADMIN':
      return '/admin/dashboard';
    case 'TEACHER':
      return '/teacher/dashboard';
    case 'PARENT':
      return '/parent/dashboard';
    case 'STUDENT':
      return '/student/dashboard';
    default:
      return '/login';
  }
};
