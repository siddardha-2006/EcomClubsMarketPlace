import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types/models';
import { Loader3D } from './Loader3D';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles, children }) => {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="card-3d flex flex-col items-center gap-3 rounded-xl border border-border-gray bg-white px-8 py-7">
          <Loader3D size="md" label="Verifying session…" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    if (user.role === 'super_admin') {
      return <Navigate to="/super-admin" replace />;
    }
    if (user.role === 'club_admin') {
      return <Navigate to="/club-admin" replace />;
    }
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
};
