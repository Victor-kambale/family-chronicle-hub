import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import ProtectedRoute from "@/components/ProtectedRoute";
import ErrorBoundary from "@/components/ErrorBoundary";
import PageTracker from "@/hooks/usePageTracking";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import AuthPage from "./pages/AuthPage";
import AppLayout from "./components/AppLayout";
import AdminLayout from "./components/AdminLayout";
import DashboardPage from "./pages/DashboardPage";
import EventsPage from "./pages/EventsPage";
import TimelinePage from "./pages/TimelinePage";
import AnalyticsPage from "./pages/AnalyticsPage";
import VideoVaultPage from "./pages/VideoVaultPage";
import MessagesPage from "./pages/MessagesPage";
import ActivityPage from "./pages/ActivityPage";
import MembersPage from "./pages/MembersPage";
import PaymentsPage from "./pages/PaymentsPage";
import SettingsPage from "./pages/SettingsPage";
import FamilyPage from "./pages/FamilyPage";
import ForumPage from "./pages/ForumPage";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminEvents from "./pages/admin/AdminEvents";
import AdminTransactions from "./pages/admin/AdminTransactions";
import AdminWithdrawals from "./pages/admin/AdminWithdrawals";
import AdminVideos from "./pages/admin/AdminVideos";
import AdminContent from "./pages/admin/AdminContent";
import AdminAnalytics from "./pages/admin/AdminAnalytics";
import AdminPaymentMethods from "./pages/admin/AdminPaymentMethods";
import AdminRefundLog from "./pages/admin/AdminRefundLog";
import AdminAuditLog from "./pages/admin/AdminAuditLog";
import AdminAds from "./pages/admin/AdminAds";
import AdminErrors from "./pages/admin/AdminErrors";
import CheckoutPage from "./pages/CheckoutPage";
import PaymentSuccessPage from "./pages/PaymentSuccessPage";
import AdminVerifyPage from "./pages/AdminVerifyPage";
import ReceiptPage from "./pages/ReceiptPage";
import LegalLayout from "./pages/legal/LegalLayout";
import Terms from "./pages/legal/Terms";
import Privacy from "./pages/legal/Privacy";
import CookiesPage from "./pages/legal/Cookies";
import DMCA from "./pages/legal/DMCA";
import Payouts from "./pages/legal/Payouts";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <PageTracker />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/admin-verify" element={<AdminVerifyPage />} />
            <Route path="/legal" element={<LegalLayout />}>
              <Route index element={<Terms />} />
              <Route path="terms" element={<Terms />} />
              <Route path="privacy" element={<Privacy />} />
              <Route path="cookies" element={<CookiesPage />} />
              <Route path="dmca" element={<DMCA />} />
              <Route path="payouts" element={<Payouts />} />
            </Route>
            <Route path="/checkout" element={<ProtectedRoute><CheckoutPage /></ProtectedRoute>} />
            <Route path="/receipt/:id" element={<ProtectedRoute><ReceiptPage /></ProtectedRoute>} />
            <Route path="/payment-success" element={<ProtectedRoute><PaymentSuccessPage /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><ErrorBoundary scope="Dashboard"><AppLayout /></ErrorBoundary></ProtectedRoute>}>
              <Route index element={<DashboardPage />} />
              <Route path="events" element={<EventsPage />} />
              <Route path="timeline" element={<TimelinePage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="videos" element={<VideoVaultPage />} />
              <Route path="messages" element={<MessagesPage />} />
              <Route path="activity" element={<ActivityPage />} />
              <Route path="family" element={<FamilyPage />} />
              <Route path="forum" element={<ForumPage />} />
              <Route path="members" element={<MembersPage />} />

              <Route path="payments" element={<PaymentsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="/admin" element={<ProtectedRoute requireAdmin><ErrorBoundary scope="Admin"><AdminLayout /></ErrorBoundary></ProtectedRoute>}>
              <Route index element={<AdminOverview />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="events" element={<AdminEvents />} />
              <Route path="transactions" element={<AdminTransactions />} />
              <Route path="withdrawals" element={<AdminWithdrawals />} />
              <Route path="content" element={<AdminContent />} />
              <Route path="payments" element={<AdminPaymentMethods />} />
              <Route path="analytics" element={<AdminAnalytics />} />
              <Route path="refunds" element={<AdminRefundLog />} />
              <Route path="audit-log" element={<AdminAuditLog />} />
              <Route path="videos" element={<AdminVideos />} />
              <Route path="ads" element={<AdminAds />} />
              <Route path="errors" element={<AdminErrors />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
