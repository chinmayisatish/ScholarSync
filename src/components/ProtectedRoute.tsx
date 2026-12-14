import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import type { UserRole } from '../types.ts';
import { PageSkeleton } from './LoadingSkeleton.tsx';

export function ProtectedRoute({
  allowedRole,
  children,
}: {
  allowedRole: UserRole;
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas p-8">
        <PageSkeleton />
      </div>
    );
  }

  if (!user) {
    const loginPath = allowedRole === 'admin' ? '/login/admin' : '/login/student';
    return <Navigate to={loginPath} state={{ from: location.pathname }} replace />;
  }

  if (user.role !== allowedRole) {
    return <Navigate to="/access-denied" replace />;
  }

  return <>{children}</>;
}
