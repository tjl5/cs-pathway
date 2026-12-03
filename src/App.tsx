import { Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from './lib/app';
import { Ambient, AppShell } from './components/AppShell';
import { AuthPage } from './pages/AuthPage';
import { Onboarding } from './pages/Onboarding';
import { Dashboard } from './pages/Dashboard';
import { SchedulePage } from './pages/SchedulePage';
import { AboutPage } from './pages/AboutPage';

export function App() {
  const { ready, user, program } = useApp();
  let body = null;
  if (!ready) body = null;
  else if (!user) body = <AuthPage />;
  else if (!user.onboarding.done) body = <Onboarding />;
  else if (program)
    body = (
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="schedule" element={<SchedulePage />} />
          <Route path="about" element={<AboutPage />} />
          {/* 404 → Dashboard */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    );
  return (
    <>
      <Ambient />
      {body}
    </>
  );
}
