import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SocketProvider } from './context/SocketContext';
import { ThemeProvider } from './context/ThemeContext';

// Layout
import Sidebar from './components/layout/Sidebar';
import Navbar from './components/layout/Navbar';
import MobileNav from './components/layout/MobileNav';

// Modals & PWA
import AddExpenseModal from './components/expenses/AddExpenseModal';
import CreateGroupModal from './components/groups/CreateGroupModal';
import JoinGroupModal from './components/groups/JoinGroupModal';
import InstallPrompt from './components/common/InstallPrompt';
import SplashScreen from './components/common/SplashScreen';

// Primary Pages (Eager loaded for instant first paint)
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Groups from './pages/Groups';

// Secondary & Admin Pages (Lazy loaded for fast mobile loading speed)
const GroupDetails = React.lazy(() => import('./pages/GroupDetails'));
const Analytics = React.lazy(() => import('./pages/Analytics'));
const Activity = React.lazy(() => import('./pages/Activity'));
const Profile = React.lazy(() => import('./pages/Profile'));
const JoinGroupDirect = React.lazy(() => import('./pages/JoinGroupDirect'));
const AdminLogin = React.lazy(() => import('./pages/admin/AdminLogin'));
const AdminDashboard = React.lazy(() => import('./pages/admin/AdminDashboard'));

// Smooth Suspense Page Loader
function PageLoadingFallback() {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 space-y-3">
      <div className="w-9 h-9 border-3 border-[#C6A15B]/30 border-t-[#C6A15B] rounded-full animate-spin"></div>
      <p className="text-xs font-semibold text-[#A9A49A] dark:text-[#A9A49A]">Loading view...</p>
    </div>
  );
}

// Route Guard
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F6F3EC] dark:bg-[#141414] gap-3">
        <div className="w-10 h-10 border-4 border-[#C6A15B]/30 border-t-[#C6A15B] rounded-full animate-spin"></div>
        <p className="text-xs font-semibold text-[#A9A49A] dark:text-[#A9A49A]">Verifying session...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

// Admin / Super Admin Route Guard (strictly verifies authenticated role from backend)
function AdminRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen min-h-dvh flex items-center justify-center bg-[#141414]">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const isAuthorizedAdmin =
    user.role === 'super_admin' || user.role === 'admin' || Boolean(user.is_admin);

  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-screen min-h-dvh flex items-center justify-center bg-[#F6F3EC] dark:bg-[#141414] p-6 text-center">
        <div className="campus-card max-w-md w-full p-8 space-y-4">
          <h1 className="text-xl font-black text-[#1B1B1B] dark:text-[#FAF7F0]">Access Denied</h1>
          <p className="text-sm text-[#A9A49A] dark:text-[#A9A49A]">
            You do not have administrator permissions to access this portal.
          </p>
          <a
            href="/dashboard"
            className="inline-block px-5 py-2.5 rounded-xl gradient-brand text-[#141414] font-bold text-xs shadow-md"
          >
            Back to Dashboard
          </a>
        </div>
      </div>
    );
  }

  return children;
}

// Root Entry Redirect based on authenticated role
function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'super_admin' || user.role === 'admin' || Boolean(user.is_admin)) {
    return <Navigate to="/admin" replace />;
  }
  return <Navigate to="/dashboard" replace />;
}

// Main App Layout
function AppLayout() {
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [isJoinGroupOpen, setIsJoinGroupOpen] = useState(false);
  const location = useLocation();

  // Get active page title
  const getPageTitle = () => {
    const path = location.pathname;
    if (path.startsWith('/groups/')) return 'Group Details';
    if (path === '/groups') return 'My Groups';
    if (path === '/activity') return 'Recent Activity';
    if (path === '/analytics') return 'Analytics & Reports';
    if (path === '/profile') return 'Profile Settings';
    return 'Dashboard';
  };

  const handleExpenseSuccess = () => {
    window.dispatchEvent(new Event('expense-updated'));
  };

  return (
    <div className="flex min-h-screen min-h-dvh bg-[#F6F3EC] dark:bg-[#141414] text-[#1B1B1B] dark:text-[#FAF7F0] font-sans transition-colors duration-200 overflow-x-clip">
      {/* Desktop Sidebar */}
      <Sidebar onOpenAddExpense={() => setIsAddExpenseOpen(true)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full">
        <Navbar
          title={getPageTitle()}
          onOpenAddExpense={() => setIsAddExpenseOpen(true)}
        />

        <main className="flex-1 min-w-0 overflow-x-clip app-content-offset-top">
          <React.Suspense fallback={<PageLoadingFallback />}>
            <Routes>
              <Route
                path="/dashboard"
                element={
                  <Dashboard
                    onOpenAddExpense={() => setIsAddExpenseOpen(true)}
                    onOpenCreateGroup={() => setIsCreateGroupOpen(true)}
                    onOpenJoinGroup={() => setIsJoinGroupOpen(true)}
                  />
                }
              />
              <Route path="/groups" element={<Groups />} />
              <Route path="/groups/:groupId" element={<GroupDetails />} />
              <Route path="/activity" element={<Activity />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </React.Suspense>
        </main>

        {/* Mobile Bottom Nav */}
        <MobileNav onOpenAddExpense={() => setIsAddExpenseOpen(true)} />
      </div>

      {/* Global Modals */}
      <AddExpenseModal
        isOpen={isAddExpenseOpen}
        onClose={() => setIsAddExpenseOpen(false)}
        onSuccess={handleExpenseSuccess}
      />

      <CreateGroupModal
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        onSuccess={() => window.dispatchEvent(new Event('groups-updated'))}
      />

      <JoinGroupModal
        isOpen={isJoinGroupOpen}
        onClose={() => setIsJoinGroupOpen(false)}
        onSuccess={() => window.dispatchEvent(new Event('groups-updated'))}
      />

      {/* PWA 1-Tap Mobile Install Prompt */}
      <InstallPrompt />
    </div>
  );
}

function AppContent() {
  const { loading } = useAuth();
  const [showSplash, setShowSplash] = useState(true);

  return (
    <>
      {showSplash && (
        <SplashScreen
          isReady={!loading}
          minDuration={900}
          onFinished={() => setShowSplash(false)}
        />
      )}
      <React.Suspense fallback={<PageLoadingFallback />}>
        <Routes>
          {/* Root entry: after Splash, route to Login (unauthenticated) or role dashboard */}
          <Route path="/" element={<HomeRedirect />} />

          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/join/:inviteCode" element={<JoinGroupDirect />} />
          <Route path="/admin/login" element={<AdminLogin />} />

          {/* Dedicated Super Admin Portal */}
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            }
          />

          {/* Standard Student App */}
          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          />
        </Routes>
      </React.Suspense>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <SocketProvider>
              <AppContent />
            </SocketProvider>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
