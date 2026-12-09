import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { Login } from './pages/Login';
import { Storefront } from './pages/Storefront';
import { ClubArtists } from './pages/club-admin/ClubArtists';
import { ClubOrders } from './pages/club-admin/ClubOrders';
import { ClubProducts } from './pages/club-admin/ClubProducts';
import { AllProducts } from './pages/super-admin/AllProducts';
import { ManageCategories } from './pages/super-admin/ManageCategories';
import { ManageClubs } from './pages/super-admin/ManageClubs';
import { ManageUsers } from './pages/super-admin/ManageUsers';
import { SuperDashboard } from './pages/super-admin/SuperDashboard';

const APP_MODE = ((import.meta.env.VITE_APP_MODE as string | undefined) || 'all').toLowerCase();

export const App: React.FC = () => {
  const showStorefront = APP_MODE === 'all' || APP_MODE === 'storefront';
  const showAdmin = APP_MODE === 'all' || APP_MODE === 'admin';

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {showStorefront && (
            <>
              <Route path="/" element={<Storefront />} />
              <Route path="/login" element={<Storefront initialTab="account" />} />
            </>
          )}

          {showAdmin && (
            <>
              {!showStorefront && (
                <Route path="/" element={<Navigate to="/admin/login" replace />} />
              )}
              {/* Admin Portal Routes */}
              <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
              <Route path="/admin/login" element={<Login />} />

              <Route
                path="/super-admin"
                element={
                  <ProtectedRoute allowedRoles={['super_admin']}>
                    <SuperDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/super-admin/clubs"
                element={
                  <ProtectedRoute allowedRoles={['super_admin']}>
                    <ManageClubs />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/super-admin/users"
                element={
                  <ProtectedRoute allowedRoles={['super_admin']}>
                    <ManageUsers />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/super-admin/categories"
                element={
                  <ProtectedRoute allowedRoles={['super_admin']}>
                    <ManageCategories />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/super-admin/products"
                element={
                  <ProtectedRoute allowedRoles={['super_admin']}>
                    <AllProducts />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/club-admin"
                element={
                  <ProtectedRoute allowedRoles={['club_admin']}>
                    <ClubProducts />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/club-admin/artists"
                element={
                  <ProtectedRoute allowedRoles={['club_admin']}>
                    <ClubArtists />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/club-admin/orders"
                element={
                  <ProtectedRoute allowedRoles={['club_admin']}>
                    <ClubOrders />
                  </ProtectedRoute>
                }
              />
            </>
          )}

          <Route
            path="*"
            element={<Navigate to={showStorefront ? '/' : '/admin/login'} replace />}
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
