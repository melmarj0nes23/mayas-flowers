import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ClerkAppProvider } from './auth/ClerkAuthContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ClerkAppProvider>
    <App />
  </ClerkAppProvider>
);
