import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import LandingPage from './pages/LandingPage';
import StallDashboard from './pages/StallDashboard';
import VendorOnboarding from './pages/VendorOnboarding';
import StallMenuPage from './pages/StallMenuPage';
import TrackingPage from './pages/TrackingPage';
import UserDashboard from './pages/UserDashboard';
import AdminPortal from './pages/AdminPortal';
import Navbar from './components/Navbar';

function PrivateRoute({ children, role, redirectTo }: { children: React.ReactNode, role?: 'customer' | 'vendor' | 'admin', redirectTo?: string }) {
  const { user, profile, loading } = useAuth();
  
  if (loading) return <div className="h-screen flex items-center justify-center bg-dark-bg text-brand font-black animate-pulse">BOOTING...</div>;
  if (!user) return <Navigate to="/" />;

  // Precise role-based redirection
  if (role && profile?.role !== role) {
    if (redirectTo) return <Navigate to={redirectTo} />;
    
    // Default smart redirects based on user's identity
    if (profile?.role === 'vendor') return <Navigate to="/dashboard" />;
    if (profile?.role === 'customer') return <Navigate to="/me" />;
    return <Navigate to="/" />;
  }
  
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-dark-bg font-sans text-white selection:bg-brand selection:text-black">
          <Navbar />
          <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-12">
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/s/:stallId" element={<StallMenuPage />} />
              <Route path="/order/:orderId" element={<TrackingPage />} />
              
              {/* Customer Protected Routes */}
              <Route 
                path="/me" 
                element={
                  <PrivateRoute role="customer">
                    <UserDashboard />
                  </PrivateRoute>
                } 
              />

              {/* Admin Protected Routes */}
              <Route 
                path="/admin" 
                element={
                  <PrivateRoute>
                    <AdminPortal />
                  </PrivateRoute>
                } 
              />
              
              {/* Vendor Protected Routes */}
              <Route 
                path="/onboard" 
                element={
                  <PrivateRoute>
                    <RoleBasedRedirect role="vendor" to="/dashboard">
                      <VendorOnboarding />
                    </RoleBasedRedirect>
                  </PrivateRoute>
                } 
              />
              <Route 
                path="/dashboard" 
                element={
                  <PrivateRoute role="vendor">
                    <StallDashboard />
                  </PrivateRoute>
                } 
              />
              <Route 
                path="/dashboard/edit" 
                element={
                  <PrivateRoute role="vendor">
                    <VendorOnboarding editMode={true} />
                  </PrivateRoute>
                } 
              />
            </Routes>
          </main>
          <Toaster position="bottom-right" />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

function RoleBasedRedirect({ role, to, children }: { role: string, to: string, children: React.ReactNode }) {
  const { profile } = useAuth();
  if (profile?.role === role) return <Navigate to={to} />;
  return <>{children}</>;
}
