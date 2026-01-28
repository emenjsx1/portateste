import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { HelmetProvider } from 'react-helmet-async';
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { CurrencyProvider } from "@/context/CurrencyContext";
import { AutoLogoutProvider } from "@/components/auth/AutoLogoutProvider";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { SuperAdminLayout } from "@/components/layout/SuperAdminLayout";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import Dashboard from "./pages/dashboard/Dashboard";
import Visitors from "./pages/dashboard/Visitors";
import Departments from "./pages/dashboard/Departments";
import QRCodes from "./pages/dashboard/QRCodes";
import Reports from "./pages/dashboard/Reports";
import Campaigns from "./pages/dashboard/Campaigns";
import Settings from "./pages/dashboard/Settings";
import CheckIn from "./pages/dashboard/CheckIn";
import Templates from "./pages/dashboard/Templates";
import UsersManagement from "./pages/dashboard/UsersManagement";
import WhatsApp from "./pages/dashboard/WhatsApp";

import PublicCheckIn from "./pages/public/PublicCheckIn";
import Checkout from "./pages/Checkout";
import NotFound from "./pages/NotFound";
import Feedback from "./pages/public/Feedback";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Sectors from "./pages/Sectors";
import Terms from "./pages/legal/Terms";
import Privacy from "./pages/legal/Privacy";
import VisitorApproval from "./pages/public/VisitorApproval";
import AcceptInvite from "./pages/AcceptInvite";
import ConfirmRecovery from "./pages/ConfirmRecovery";

// Super Admin Pages
import SuperAdminDashboard from "./pages/super-admin/SuperAdminDashboard";
import SuperAdminCompanies from "./pages/super-admin/SuperAdminCompanies";
import SuperAdminPlans from "./pages/super-admin/SuperAdminPlans";
import SuperAdminUsers from "./pages/super-admin/SuperAdminUsers";
import SuperAdminReports from "./pages/super-admin/SuperAdminReports";
import SuperAdminWhatsApp from "./pages/super-admin/SuperAdminWhatsApp";
import SuperAdminSettings from "./pages/super-admin/SuperAdminSettings";
import PaymentSettings from "./pages/super-admin/PaymentSettings";
import PaymentHistory from "./pages/super-admin/PaymentHistory";
import SuperAdminCommunication from "./pages/super-admin/SuperAdminCommunication";
import SuperAdminTemplates from "./pages/super-admin/SuperAdminTemplates";
import SuperAdminCoupons from "./pages/super-admin/SuperAdminCoupons";
import SuperAdminChat from "./pages/super-admin/SuperAdminChat";

const queryClient = new QueryClient();

function LoadingSpinner() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, isSuperAdmin, roleLoading } = useAuth();

  if (loading || roleLoading) return <LoadingSpinner />;
  if (!user) return <Navigate to="/auth" replace />;
  if (isSuperAdmin) return <Navigate to="/super-admin" replace />;

  return <DashboardLayout>{children}</DashboardLayout>;
}

function SuperAdminRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, isSuperAdmin, roleLoading } = useAuth();

  // Show loading while checking authentication and role
  if (loading || roleLoading) return <LoadingSpinner />;
  
  // Redirect to auth if not logged in
  if (!user) {
    console.warn('[SuperAdminRoute] No user, redirecting to auth');
    return <Navigate to="/auth" replace />;
  }
  
  // CRITICAL: Redirect to dashboard if not super admin
  // This is a security check - must be strict
  if (!isSuperAdmin) {
    console.warn(`[SuperAdminRoute] User ${user.email} (${user.id}) is not super admin, redirecting to dashboard`);
    return <Navigate to="/dashboard" replace />;
  }

  console.log(`[SuperAdminRoute] User ${user.email} is super admin, allowing access`);
  return <SuperAdminLayout>{children}</SuperAdminLayout>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/auth" element={<Auth />} />
      <Route path="/auth/forgot-password" element={<ForgotPassword />} />
      <Route path="/auth/confirm-recovery" element={<ConfirmRecovery />} />
      <Route path="/auth/reset-password" element={<ResetPassword />} />
      <Route path="/checkout" element={<Checkout />} />
      <Route path="/checkin" element={<PublicCheckIn />} />
      <Route path="/checkin/:companyId" element={<PublicCheckIn />} />
      <Route path="/feedback/:visitorId" element={<Feedback />} />
      <Route path="/accept-invite/:token" element={<AcceptInvite />} />
      <Route path="/sectors" element={<Sectors />} />
      <Route path="/legal/terms" element={<Terms />} />
      <Route path="/legal/privacy" element={<Privacy />} />
      <Route path="/approve-visitor/:id" element={<VisitorApproval />} />



      {/* Dashboard Routes */}
      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/dashboard/visitors" element={<ProtectedRoute><Visitors /></ProtectedRoute>} />
      <Route path="/dashboard/departments" element={<ProtectedRoute><Departments /></ProtectedRoute>} />
      <Route path="/dashboard/qrcodes" element={<ProtectedRoute><QRCodes /></ProtectedRoute>} />
      <Route path="/dashboard/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
      <Route path="/dashboard/campaigns" element={<ProtectedRoute><Campaigns /></ProtectedRoute>} />
      <Route path="/dashboard/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
      <Route path="/dashboard/checkin" element={<ProtectedRoute><CheckIn /></ProtectedRoute>} />
      <Route path="/dashboard/templates" element={<ProtectedRoute><Templates /></ProtectedRoute>} />
      <Route path="/dashboard/users" element={<ProtectedRoute><UsersManagement /></ProtectedRoute>} />
      <Route path="/dashboard/whatsapp" element={<ProtectedRoute><WhatsApp /></ProtectedRoute>} />

      <Route path="/dashboard/kiosk" element={<ProtectedRoute><CheckIn /></ProtectedRoute>} />

      {/* Super Admin Routes */}
      <Route path="/super-admin" element={<SuperAdminRoute><SuperAdminDashboard /></SuperAdminRoute>} />
      <Route path="/super-admin/companies" element={<SuperAdminRoute><SuperAdminCompanies /></SuperAdminRoute>} />
      <Route path="/super-admin/plans" element={<SuperAdminRoute><SuperAdminPlans /></SuperAdminRoute>} />
      <Route path="/super-admin/users" element={<SuperAdminRoute><SuperAdminUsers /></SuperAdminRoute>} />
      <Route path="/super-admin/templates" element={<SuperAdminRoute><SuperAdminTemplates /></SuperAdminRoute>} />
      <Route path="/super-admin/coupons" element={<SuperAdminRoute><SuperAdminCoupons /></SuperAdminRoute>} />
      <Route path="/super-admin/reports" element={<SuperAdminRoute><SuperAdminReports /></SuperAdminRoute>} />
      <Route path="/super-admin/whatsapp" element={<SuperAdminRoute><SuperAdminWhatsApp /></SuperAdminRoute>} />
      <Route path="/super-admin/settings" element={<SuperAdminRoute><SuperAdminSettings /></SuperAdminRoute>} />
      <Route path="/super-admin/settings/payments" element={<SuperAdminRoute><PaymentSettings /></SuperAdminRoute>} />
      <Route path="/super-admin/finance/history" element={<SuperAdminRoute><PaymentHistory /></SuperAdminRoute>} />
      <Route path="/super-admin/communication" element={<SuperAdminRoute><SuperAdminCommunication /></SuperAdminRoute>} />
      <Route path="/super-admin/whatsapp/chat" element={<SuperAdminRoute><SuperAdminChat /></SuperAdminRoute>} />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <HelmetProvider>
      <AuthProvider>
        <CurrencyProvider>
          <BrowserRouter>
            <AutoLogoutProvider>
              <TooltipProvider>
                <Toaster />
                <Sonner />
                <AppRoutes />
              </TooltipProvider>
            </AutoLogoutProvider>
          </BrowserRouter>
        </CurrencyProvider>
      </AuthProvider>
    </HelmetProvider>
  </QueryClientProvider>
);

export default App;
