import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { loadAsyncFonts } from './lib/loadFonts';
import { YEARS, prefetchInitialChronicle } from './data';
import { parseLocation } from './lib/location';
import './index.css';

loadAsyncFonts();
// React 마운트 전에 초기 경로를 해석하고 nav 매니페스트 + 목표 월 청크 fetch를 시작한다.
prefetchInitialChronicle(parseLocation(YEARS));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
