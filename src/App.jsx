import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import Login from './pages/Login';
import Layout from './components/Layout';
import StudentManager from './pages/sponsor/StudentManager';
import GradeSheets from './pages/sponsor/GradeSheets';
import GradeSheetTemplate from './pages/it/GradeSheetTemplate';
import ItPortal from './pages/it/ItPortal';
import TeacherPortal from './pages/teacher/TeacherPortal';
import './index.css';

const IT_LINKS = [
  { to: '/it/template', label: 'Grade Sheet Template'   },
  { to: '/it/accounts', label: 'Accounts & Assignments' },
];

const SPONSOR_LINKS = [
  { to: '/sponsor/students',    label: '① Students & Teachers' },
  { to: '/sponsor/gradesheets', label: '② View Grade Sheets'   },
];

const TEACHER_LINKS = [
  { to: '/teacher', label: 'Submit Grades' },
];

function ProtectedRoute({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/login" replace />;
  return children;
}

function ItApp() {
  return (
    <Layout links={IT_LINKS}>
      <Routes>
        <Route path="template" element={<GradeSheetTemplate />} />
        <Route path="accounts" element={<ItPortal />} />
        <Route index element={<Navigate to="template" replace />} />
      </Routes>
    </Layout>
  );
}

function SponsorApp() {
  return (
    <Layout links={SPONSOR_LINKS}>
      <Routes>
        <Route path="students"    element={<StudentManager />} />
        <Route path="gradesheets" element={<GradeSheets />} />
        <Route index element={<Navigate to="students" replace />} />
      </Routes>
    </Layout>
  );
}

function TeacherApp() {
  return (
    <Layout links={TEACHER_LINKS}>
      <Routes>
        <Route index element={<TeacherPortal />} />
      </Routes>
    </Layout>
  );
}

function AppRoutes() {
  const { user } = useAuth();
  const defaultRedirect = () => {
    if (!user) return '/login';
    if (user.role === 'IT') return '/it';
    if (user.role === 'SPONSOR') return '/sponsor';
    return '/teacher';
  };

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={defaultRedirect()} replace /> : <Login />} />
      <Route path="/it/*"      element={<ProtectedRoute role="IT"><ItApp /></ProtectedRoute>} />
      <Route path="/sponsor/*" element={<ProtectedRoute role="SPONSOR"><SponsorApp /></ProtectedRoute>} />
      <Route path="/teacher/*" element={<ProtectedRoute role="TEACHER"><TeacherApp /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}