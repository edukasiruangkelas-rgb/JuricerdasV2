import { lazy, Suspense, useState, useRef } from "react";
import type { ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuthContext } from "./context/AuthContext";
import ErrorBoundary, { withErrorBoundary } from "./components/ErrorBoundary";
import { useSessionMonitor } from "./hooks/useSessionMonitor";

const LoginPage = lazy(() => import("./pages/LoginPage"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));
const Layout = lazy(() => import("./components/Layout"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const EventsPage = lazy(() => import("./pages/admin/EventsPage"));
const CategoriesPage = lazy(() => import("./pages/admin/CategoriesPage"));
const ParticipantsPage = lazy(() => import("./pages/admin/ParticipantsPage"));
const JurorsPage = lazy(() => import("./pages/admin/JurorsPage"));
const CriteriaPage = lazy(() => import("./pages/admin/CriteriaPage"));
const ScoringPage = lazy(() => import("./pages/admin/ScoringPage"));
const LeaderboardPage = lazy(() => import("./pages/admin/LeaderboardPage"));
const TimerPage = lazy(() => import("./pages/admin/TimerPage"));
const ReportsPage = lazy(() => import("./pages/admin/ReportsPage"));
const SettingsPage = lazy(() => import("./pages/admin/SettingsPage"));

// Wrap lazy components with per-page error boundary
const Dashboard = withErrorBoundary(DashboardPage);
const Events = withErrorBoundary(EventsPage);
const Categories = withErrorBoundary(CategoriesPage);
const Participants = withErrorBoundary(ParticipantsPage);
const Jurors = withErrorBoundary(JurorsPage);
const Criteria = withErrorBoundary(CriteriaPage);
const Scoring = withErrorBoundary(ScoringPage);
const Leaderboard = withErrorBoundary(LeaderboardPage);
const Timer = withErrorBoundary(TimerPage);
const Reports = withErrorBoundary(ReportsPage);
const Settings = withErrorBoundary(SettingsPage);

function RouteLoader() {
  return (
    <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
        <span className="text-sm font-semibold text-slate-500">Memuat halaman...</span>
      </div>
    </div>
  );
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuthContext();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-sm font-semibold text-slate-500">Memuat...</span>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function PublicRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuthContext();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#071120] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-sm font-semibold text-slate-400">Memuat...</span>
        </div>
      </div>
    );
  }

  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AdminLayout() {
  useSessionMonitor();
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  const showToast = (message: string, type: "success" | "error" | "info" = "info") => {
    setToast({ message, type });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  };

  return (
    <Suspense fallback={<RouteLoader />}>
      <Layout toast={toast}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/events" element={<Events showToast={showToast} />} />
          <Route path="/categories" element={<Categories showToast={showToast} />} />
          <Route path="/participants" element={<Participants showToast={showToast} />} />
          <Route path="/jurors" element={<Jurors showToast={showToast} />} />
          <Route path="/criteria" element={<Criteria showToast={showToast} />} />
          <Route path="/scoring" element={<Scoring showToast={showToast} />} />
          <Route path="/leaderboard" element={<Leaderboard showToast={showToast} />} />
          <Route path="/timer" element={<Timer showToast={showToast} />} />
          <Route path="/reports" element={<Reports showToast={showToast} />} />
          <Route path="/settings" element={<Settings showToast={showToast} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </Suspense>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Suspense fallback={<RouteLoader />}>
              <LoginPage />
            </Suspense>
          </PublicRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicRoute>
            <Suspense fallback={<RouteLoader />}>
              <RegisterPage />
            </Suspense>
          </PublicRoute>
        }
      />
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
