import { Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from './lib/app';
import { Ambient, AppShell } from './components/AppShell';
import { ComingSoon, Panel } from './components/ui/primitives';
import { AuthPage } from './pages/AuthPage';
import { Onboarding } from './pages/Onboarding';
import { Dashboard } from './pages/Dashboard';

function Placeholder({ title }: { title: string }) {
  return (
    <main className="page" id="main">
      <div className="page-head">
        <h1>{title}</h1>
      </div>
      <Panel title="Coming in the next phase">
        <ComingSoon name={title} />
      </Panel>
    </main>
  );
}

export function App() {
  const { ready, user, program } = useApp();
  if (!ready) return <Ambient />;
  let body;
  if (!user) body = <AuthPage />;
  else if (!user.onboarding.done) body = <Onboarding />;
  else if (!program) body = null;
  else
    body = (
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="schedule" element={<Placeholder title="Schedule" />} />
          <Route path="about" element={<Placeholder title="About" />} />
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
