import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { TenantRoute } from "@/components/TenantRoute";
import { DashboardLayout } from "@/components/DashboardLayout";
import { PlatformAdminLayout } from "@/components/platform-admin/PlatformAdminLayout";
import { RecruiterLayout } from "@/components/recruiter/RecruiterLayout";
import { Loader2 } from "lucide-react";

// Lazy load page components for code splitting
const OverviewPage = lazy(() => import("./pages/OverviewPage"));
const JobsPage = lazy(() => import("./pages/JobsPage"));
const CandidatesPage = lazy(() => import("./pages/CandidatesPage"));
const CandidateProfilePage = lazy(() => import("./pages/CandidateProfilePage"));
const InterviewsPage = lazy(() => import("./pages/InterviewsPage"));
const TeamPage = lazy(() => import("./pages/TeamPage"));
const WorkflowPage = lazy(() => import("./pages/WorkflowPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const IntegrationsPage = lazy(() => import("./pages/IntegrationsPage"));
const UsagePage = lazy(() => import("./pages/UsagePage"));
const BillingPage = lazy(() => import("./pages/BillingPage"));

// Platform Admin pages
const PlatformOverviewPage = lazy(() => import("./pages/platform-admin/PlatformOverviewPage"));
const PlatformOrganizationsPage = lazy(() => import("./pages/platform-admin/PlatformOrganizationsPage"));
const PlatformOrgDetailPage = lazy(() => import("./pages/platform-admin/PlatformOrgDetailPage"));
const PlatformDomainsPage = lazy(() => import("./pages/platform-admin/PlatformDomainsPage"));
const PlatformAccessPage = lazy(() => import("./pages/platform-admin/PlatformAccessPage"));
const PlatformActivityPage = lazy(() => import("./pages/platform-admin/PlatformActivityPage"));
const PlatformUsagePage = lazy(() => import("./pages/platform-admin/PlatformUsagePage"));
const PlatformConfigPage = lazy(() => import("./pages/platform-admin/PlatformConfigPage"));

// Recruiter pages
const RecruiterDashboard = lazy(() => import("./pages/recruiter/RecruiterDashboard"));
const RecruiterJobs = lazy(() => import("./pages/recruiter/RecruiterJobs"));
const RecruiterJobWorkspace = lazy(() => import("./pages/recruiter/RecruiterJobWorkspace"));
const RecruiterCandidates = lazy(() => import("./pages/recruiter/RecruiterCandidates"));
const RecruiterInterviews = lazy(() => import("./pages/recruiter/RecruiterInterviews"));
const RecruiterPipelines = lazy(() => import("./pages/recruiter/RecruiterPipelines"));
const RecruiterQuestions = lazy(() => import("./pages/recruiter/RecruiterQuestions"));
const RecruiterActivity = lazy(() => import("./pages/recruiter/RecruiterActivity"));
const RecruiterNotifications = lazy(() => import("./pages/recruiter/RecruiterNotifications"));
const CandidateDetailedReport = lazy(() => import("./pages/recruiter/CandidateDetailedReport"));

// Public pages
const ApplyPage = lazy(() => import("./pages/public/ApplyPage"));
const CandidateStatusPage = lazy(() => import("./pages/public/CandidateStatusPage"));
const InterviewPage = lazy(() => import("./pages/public/InterviewPage"));

// Auth pages - keep these eager loaded for fast initial load
import LoginPage from "./pages/LoginPage";
import AuthCallbackPage from "./pages/AuthCallbackPage";
import NotFound from "./pages/NotFound";

// Loading fallback component
function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );
}

// Query client with optimized defaults
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // 30 seconds
      gcTime: 5 * 60 * 1000, // 5 minutes (formerly cacheTime)
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Root redirect to login */}
              <Route path="/" element={<Navigate to="/login" replace />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />

              {/* Public routes — no auth required */}
              <Route path="/apply/:token" element={<ApplyPage />} />
              <Route path="/interview/:token" element={<InterviewPage />} />
              <Route path="/status/:token" element={<CandidateStatusPage />} />

              {/* Platform Admin — dedicated layout (no org prefix) */}
              <Route element={
                <ProtectedRoute requirePlatformAdmin>
                  <PlatformAdminLayout />
                </ProtectedRoute>
              }>
                <Route path="/platform-admin" element={<PlatformOverviewPage />} />
                <Route path="/platform-admin/organizations" element={<PlatformOrganizationsPage />} />
                <Route path="/platform-admin/organizations/:id" element={<PlatformOrgDetailPage />} />
                <Route path="/platform-admin/domains" element={<PlatformDomainsPage />} />
                <Route path="/platform-admin/access" element={<PlatformAccessPage />} />
                <Route path="/platform-admin/activity" element={<PlatformActivityPage />} />
                <Route path="/platform-admin/usage" element={<PlatformUsagePage />} />
                <Route path="/platform-admin/configuration" element={<PlatformConfigPage />} />
              </Route>

              {/* Recruiter — org-scoped with /:orgSlug/r prefix */}
              <Route element={
                <TenantRoute>
                  <ProtectedRoute>
                    <RecruiterLayout />
                  </ProtectedRoute>
                </TenantRoute>
              }>
                <Route path="/:orgSlug/r" element={<RecruiterDashboard />} />
                <Route path="/:orgSlug/r/jobs" element={<RecruiterJobs />} />
                <Route path="/:orgSlug/r/jobs/:id" element={<RecruiterJobWorkspace />} />
                <Route path="/:orgSlug/r/candidates" element={<RecruiterCandidates />} />
                <Route path="/:orgSlug/r/interviews" element={<RecruiterInterviews />} />
                <Route path="/:orgSlug/r/pipelines" element={<RecruiterPipelines />} />
                <Route path="/:orgSlug/r/questions" element={<RecruiterQuestions />} />
                <Route path="/:orgSlug/r/activity" element={<RecruiterActivity />} />
                <Route path="/:orgSlug/r/notifications" element={<RecruiterNotifications />} />
                <Route path="/:orgSlug/r/candidates/:candidateId/report" element={<CandidateDetailedReport />} />
              </Route>

              {/* Org Owner — org-scoped with /:orgSlug prefix */}
              <Route element={
                <TenantRoute>
                  <ProtectedRoute>
                    <DashboardLayout />
                  </ProtectedRoute>
                </TenantRoute>
              }>
                <Route path="/:orgSlug" element={<OverviewPage />} />
                <Route path="/:orgSlug/jobs" element={<JobsPage />} />
                <Route path="/:orgSlug/candidates" element={<CandidatesPage />} />
                <Route path="/:orgSlug/candidates/:id" element={<CandidateProfilePage />} />
                <Route path="/:orgSlug/interviews" element={<InterviewsPage />} />
                <Route path="/:orgSlug/team" element={<TeamPage />} />
                <Route path="/:orgSlug/workflow" element={<WorkflowPage />} />
                <Route path="/:orgSlug/integrations" element={<IntegrationsPage />} />
                <Route path="/:orgSlug/usage" element={<UsagePage />} />
                <Route path="/:orgSlug/billing" element={<BillingPage />} />
                <Route path="/:orgSlug/settings" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
