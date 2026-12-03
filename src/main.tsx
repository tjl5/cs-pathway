import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { AppProvider } from './lib/app';
import { ToastProvider } from './components/ui/Toast';
import { App } from './App';
import './styles/base.css';
import './styles/shell.css';
import './styles/onboarding.css';
import './styles/dashboard.css';
import './styles/pages.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <AppProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AppProvider>
    </HashRouter>
  </StrictMode>,
);
