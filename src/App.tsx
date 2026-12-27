import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { RoomsPage } from './pages/RoomsPage';
import { BookingsPage } from './pages/BookingsPage';
import { GuestsPage } from './pages/GuestsPage';
import { BillingPage } from './pages/BillingPage';
import { HousekeepingPage } from './pages/HousekeepingPage';
import { TeamPage } from './pages/TeamPage';
import { ProfilePage } from './pages/ProfilePage';
import { DocumentationPage } from './pages/DocumentationPage';
import { UserRole } from './types';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F5F0] dark:bg-[#08111D]">
        <span className="font-display text-3xl font-semibold text-[#0B192C] dark:text-[#FDFCFA]">
          Stay<span className="text-[#B68D40]">Scape</span>
        </span>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RoleGate({
  allowed,
  children,
}: {
  allowed: UserRole[];
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  if (!user || !allowed.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route
                path="/login"
                element={
                  <GuestOnly>
                    <LoginPage />
                  </GuestOnly>
                }
              />
              <Route
                path="/register"
                element={
                  <GuestOnly>
                    <RegisterPage />
                  </GuestOnly>
                }
              />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/documentation" element={<DocsRoute />} />

              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="rooms" element={<RoomsPage />} />
                <Route
                  path="bookings"
                  element={
                    <RoleGate
                      allowed={[
                        UserRole.SUPER_ADMIN,
                        UserRole.HOTEL_MANAGER,
                        UserRole.RECEPTIONIST,
                        UserRole.STAFF,
                        UserRole.GUEST,
                      ]}
                    >
                      <BookingsPage />
                    </RoleGate>
                  }
                />
                <Route
                  path="guests"
                  element={
                    <RoleGate
                      allowed={[
                        UserRole.SUPER_ADMIN,
                        UserRole.HOTEL_MANAGER,
                        UserRole.RECEPTIONIST,
                      ]}
                    >
                      <GuestsPage />
                    </RoleGate>
                  }
                />
                <Route
                  path="billing"
                  element={
                    <RoleGate
                      allowed={[
                        UserRole.SUPER_ADMIN,
                        UserRole.HOTEL_MANAGER,
                        UserRole.RECEPTIONIST,
                        UserRole.GUEST,
                      ]}
                    >
                      <BillingPage />
                    </RoleGate>
                  }
                />
                <Route
                  path="housekeeping"
                  element={
                    <RoleGate
                      allowed={[
                        UserRole.SUPER_ADMIN,
                        UserRole.HOTEL_MANAGER,
                        UserRole.RECEPTIONIST,
                        UserRole.HOUSEKEEPING,
                        UserRole.STAFF,
                      ]}
                    >
                      <HousekeepingPage />
                    </RoleGate>
                  }
                />
                <Route
                  path="team"
                  element={
                    <RoleGate allowed={[UserRole.SUPER_ADMIN, UserRole.HOTEL_MANAGER]}>
                      <TeamPage />
                    </RoleGate>
                  }
                />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="docs" element={<DocumentationPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

function DocsRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <DocumentationPage />;
  return <Navigate to="/docs" replace />;
}
