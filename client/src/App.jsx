import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout.jsx';
import { ApiKeysPage } from './pages/ApiKeysPage.jsx';
import { AuditLogsPage } from './pages/AuditLogsPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { FlagsPage } from './pages/FlagsPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { PlaygroundPage } from './pages/PlaygroundPage.jsx';
import { ProjectsPage } from './pages/ProjectsPage.jsx';
import { ProtectedRoute } from './routes/ProtectedRoute.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/flags" element={<FlagsPage />} />
        <Route path="/playground" element={<PlaygroundPage />} />
        <Route path="/audit-logs" element={<AuditLogsPage />} />
        <Route path="/api-keys" element={<ApiKeysPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
