import { Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from './lib/app';
import { Ambient, AppShell } from './components/AppShell';
import { ComingSoon, Panel } from './components/ui/primitives';

function Placeholder({ title }: { title: string }) {
  return (
    <main className="page" id="main">
      <div className="page-head">
        <h1>{title}</h1>
      </div>
      <Panel title="Foundation ready">
        <p className="muted">This page is filled in by a later phase.</p>
        <ComingSoon name="Study timer" />
      </Panel>
    </main>
  );
}

export function App() {
  const { ready, user } = useApp();
  if (!ready) return <Ambient />;
  return (
    <>
      <Ambient />
      {user ? (
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Placeholder title="Dashboard" />} />
            <Route path="schedule" element={<Placeholder title="Schedule" />} />
            <Route path="about" element={<Placeholder title="About" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      ) : (
        <Placeholder title="Sign up (Phase 2)" />
      )}
    </>
  );
}
