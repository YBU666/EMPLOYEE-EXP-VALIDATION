import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import EmployeeDashboard from './pages/EmployeeDashboard';
import EmployerDashboard from './pages/EmployerDashboard';
import VerificationPage from './pages/VerificationPage';
import AdminDashboard from './pages/AdminDashboard';

// Role-based route guard
function RequireAuth({ children, roles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={getRoleHome(user.role)} replace />;
  return children;
}

function getRoleHome(role) {
  return { admin: '/admin', employer: '/employer', employee: '/employee', verifier: '/verify' }[role] || '/login';
}

// Authenticated layout with sidebar
function AppLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-gray-950">
      <Navbar />
      <div className="flex flex-1 w-full">
        <Sidebar />
        <main className="flex-1 p-6 overflow-auto max-w-6xl">
          {children}
        </main>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={getRoleHome(user.role)} /> : <Login />} />

      <Route path="/employee/*" element={
        <RequireAuth roles={['employee']}>
          <AppLayout><EmployeeDashboard /></AppLayout>
        </RequireAuth>
      } />

      <Route path="/employer/*" element={
        <RequireAuth roles={['employer']}>
          <AppLayout><EmployerDashboard /></AppLayout>
        </RequireAuth>
      } />

      <Route path="/verify/*" element={
        <RequireAuth roles={['verifier', 'admin']}>
          <AppLayout><VerificationPage /></AppLayout>
        </RequireAuth>
      } />

      <Route path="/admin/*" element={
        <RequireAuth roles={['admin']}>
          <AppLayout><AdminDashboard /></AppLayout>
        </RequireAuth>
      } />

      <Route path="/" element={user ? <Navigate to={getRoleHome(user.role)} /> : <Navigate to="/login" />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
