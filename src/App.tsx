/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { DashboardLayout } from './components/DashboardLayout.tsx';
import { ProtectedRoute } from './components/ProtectedRoute.tsx';
import { PublicLayout } from './components/PublicLayout.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import {
  AdminLoginPage,
  AdminRegisterPage,
  ForgotPasswordPage,
  PortalSelectionPage,
  ResetPasswordPage,
  StudentLoginPage,
  StudentRegisterPage,
  VerifyEmailPage,
} from './pages/AuthPages.tsx';
import { CalendarPage } from './pages/CalendarPage.tsx';
import { EventDetailsPage } from './pages/EventDetailsPage.tsx';
import { ExploreEventsPage } from './pages/ExploreEventsPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import {
  AboutPage,
  AccessDeniedPage,
  ContactPage,
  FaqPage,
  NotFoundPage,
  PrivacyPage,
  TermsPage,
} from './pages/PublicInfoPages.tsx';
import { VerifyCertificatePage } from './pages/VerifyCertificatePage.tsx';
import { AdminAttendancePage } from './pages/admin/AdminAttendancePage.tsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.tsx';
import { AdminEventFormPage } from './pages/admin/AdminEventFormPage.tsx';
import { AdminEventsPage } from './pages/admin/AdminEventsPage.tsx';
import {
  AdminAnnouncementsPage,
  AdminAuditLogsPage,
  AdminCertificatesPage,
  AdminReportsPage,
  AdminSettingsPage,
} from './pages/admin/AdminOpsPages.tsx';
import { AdminRegistrationsPage, AdminStudentsPage } from './pages/admin/AdminStudentsRegsPage.tsx';
import { DigitalPassPage } from './pages/student/DigitalPassPage.tsx';
import { MyRegistrationsPage } from './pages/student/MyRegistrationsPage.tsx';
import { StudentDashboardPage } from './pages/student/StudentDashboardPage.tsx';
import {
  MyCertificatesPage,
  NotificationsPage,
  SavedEventsPage,
  StudentProfilePage,
  StudentSettingsPage,
} from './pages/student/StudentSubPages.tsx';
import { StudyPlannerPage } from './pages/student/StudyPlannerPage.tsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function PublicShell() {
  return (
    <PublicLayout>
      <Outlet />
    </PublicLayout>
  );
}

function StudentShell() {
  return (
    <ProtectedRoute allowedRole="student">
      <DashboardLayout role="student">
        <Outlet />
      </DashboardLayout>
    </ProtectedRoute>
  );
}

function AdminShell() {
  return (
    <ProtectedRoute allowedRole="admin">
      <DashboardLayout role="admin">
        <Outlet />
      </DashboardLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              {/* Auth routes (dedicated portal framing) */}
              <Route path="/login" element={<PortalSelectionPage />} />
              <Route path="/login/student" element={<StudentLoginPage />} />
              <Route path="/register" element={<StudentRegisterPage />} />
              <Route path="/login/admin" element={<AdminLoginPage />} />
              <Route path="/register/admin" element={<AdminRegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />

              {/* Public routes */}
              <Route element={<PublicShell />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/events" element={<ExploreEventsPage />} />
                <Route path="/events/:id" element={<EventDetailsPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/faq" element={<FaqPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/verify" element={<VerifyCertificatePage />} />
                <Route path="/verify/:code" element={<VerifyCertificatePage />} />
                <Route path="/access-denied" element={<AccessDeniedPage />} />
                <Route path="/404" element={<NotFoundPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Student Portal */}
              <Route path="/student" element={<StudentShell />}>
                <Route index element={<StudentDashboardPage />} />
                <Route path="events" element={<ExploreEventsPage inPortal />} />
                <Route path="events/:id" element={<EventDetailsPage inPortal />} />
                <Route path="registrations" element={<MyRegistrationsPage />} />
                <Route path="registrations/:id/pass" element={<DigitalPassPage />} />
                <Route path="calendar" element={<CalendarPage inPortal role="student" />} />
                <Route path="planner" element={<StudyPlannerPage />} />
                <Route path="certificates" element={<MyCertificatesPage />} />
                <Route path="saved" element={<SavedEventsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="profile" element={<StudentProfilePage />} />
                <Route path="settings" element={<StudentSettingsPage />} />
                <Route path="*" element={<Navigate to="/student" replace />} />
              </Route>

              {/* Admin Portal */}
              <Route path="/admin" element={<AdminShell />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="events" element={<AdminEventsPage />} />
                <Route path="events/new" element={<AdminEventFormPage />} />
                <Route path="events/:id/edit" element={<AdminEventFormPage />} />
                <Route path="students" element={<AdminStudentsPage />} />
                <Route path="registrations" element={<AdminRegistrationsPage />} />
                <Route path="attendance" element={<AdminAttendancePage />} />
                <Route path="certificates" element={<AdminCertificatesPage />} />
                <Route path="calendar" element={<CalendarPage inPortal role="admin" />} />
                <Route path="announcements" element={<AdminAnnouncementsPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
                <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
