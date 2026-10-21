import React from 'react';
import { useLocation } from 'react-router-dom';

export const PortalPlaceholder: React.FC = () => {
  const location = useLocation();
  const pathParts = location.pathname.split('/').filter(Boolean);
  const title = pathParts[pathParts.length - 1] 
    ? pathParts[pathParts.length - 1].charAt(0).toUpperCase() + pathParts[pathParts.length - 1].slice(1)
    : 'Page';

  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[50vh] bg-white rounded-2xl border border-slate-100 shadow-sm p-8 text-center">
      <h1 className="text-3xl font-bold text-slate-800 mb-2">{title} Management</h1>
      <p className="text-slate-500">This module is currently under construction.</p>
    </div>
  );
};
