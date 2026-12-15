import React, { Suspense, lazy } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './context/AppContext';
import { OwnerLiveEditProvider } from './context/OwnerLiveEditContext';
import { PublicLayout } from './layouts/PublicLayout';
import { AiHubPage } from './pages/AiHubPage';
import { CompilationDetailPage } from './pages/CompilationDetailPage';
import { CurrentAffairDetailPage } from './pages/CurrentAffairDetailPage';
import { CurrentAffairsDatePage } from './pages/CurrentAffairsDatePage';
import { CurrentAffairsPage } from './pages/CurrentAffairsPage';
import { DynamicModulePage } from './pages/DynamicModulePage';
import { HomePage } from './pages/HomePage';
import { JobDetailPage } from './pages/JobDetailPage';
import { JobsPage } from './pages/JobsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SavedPage } from './pages/SavedPage';
import { SearchResultsPage } from './pages/SearchResultsPage';
import { TeamPage } from './pages/TeamPage';
import { VideoDetailPage } from './pages/VideoDetailPage';
import { VideosPage } from './pages/VideosPage';

// Strictly code-split private Owner Control Center (NEVER bundled into public initial JS!)
const OwnerPortal = lazy(() => import('./owner/OwnerPortal'));

function PortalRouter() {
  const { pathname, navigate } = useApp();

  // Secret Owner Control Center Route
  if (pathname === '/owner' || pathname.startsWith('/owner/')) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#0B1120] text-sm text-slate-300">
            Loading Control Center...
          </div>
        }
      >
        <OwnerPortal onExit={() => navigate('/')} />
      </Suspense>
    );
  }

  let page: React.ReactNode = <NotFoundPage />;
  if (pathname === '/' || pathname === '') {
    page = <HomePage />;
  } else if (pathname === '/jobs') {
    page = <JobsPage />;
  } else if (/^\/jobs\/([^/]+)$/.test(pathname)) {
    const slug = decodeURIComponent(pathname.replace(/^\/jobs\//, ''));
    page = <JobDetailPage slug={slug} />;
  } else if (pathname === '/exam-prep' || pathname === '/current-affairs' || pathname === '/subjects') {
    page = <CurrentAffairsPage />;
  } else if (/^\/(?:exam-prep|current-affairs|subjects)\/compilation\/([^/]+)\/([^/]+)$/.test(pathname)) {
    const match = /^\/(?:exam-prep|current-affairs|subjects)\/compilation\/([^/]+)\/([^/]+)$/.exec(pathname);
    if (match) {
      page = <CompilationDetailPage period={decodeURIComponent(match[1])} slug={decodeURIComponent(match[2])} />;
    }
  } else if (/^\/(?:exam-prep|current-affairs|subjects)\/date\/(\d{4}-\d{2}-\d{2})$/.test(pathname)) {
    const match = /^\/(?:exam-prep|current-affairs|subjects)\/date\/(\d{4}-\d{2}-\d{2})$/.exec(pathname);
    page = <CurrentAffairsDatePage date={match ? match[1] : ''} />;
  } else if (/^\/(?:exam-prep|current-affairs|subjects)\/([^/]+)$/.test(pathname)) {
    const slug = decodeURIComponent(pathname.replace(/^\/(?:exam-prep|current-affairs|subjects)\//, ''));
    page = <CurrentAffairDetailPage slug={slug} />;
  } else if (pathname === '/ai-hub' || pathname.startsWith('/ai-hub/')) {
    page = <AiHubPage />;
  } else if (pathname === '/videos') {
    page = <VideosPage />;
  } else if (/^\/videos\/([^/]+)$/.test(pathname)) {
    const slug = decodeURIComponent(pathname.replace(/^\/videos\//, ''));
    page = <VideoDetailPage slug={slug} />;
  } else if (pathname === '/saved') {
    page = <SavedPage />;
  } else if (pathname === '/search') {
    page = <SearchResultsPage />;
  } else if (pathname === '/team') {
    page = <TeamPage />;
  } else if (/^\/m\/([^/]+)\/([^/]+)$/.test(pathname)) {
    const match = /^\/m\/([^/]+)\/([^/]+)$/.exec(pathname);
    if (match) {
      page = <DynamicModulePage moduleKey={decodeURIComponent(match[1])} slug={decodeURIComponent(match[2])} />;
    }
  } else if (/^\/m\/([^/]+)$/.test(pathname)) {
    const match = /^\/m\/([^/]+)$/.exec(pathname);
    if (match) {
      page = <DynamicModulePage moduleKey={decodeURIComponent(match[1])} />;
    }
  }

  return <PublicLayout>{page}</PublicLayout>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <OwnerLiveEditProvider>
          <PortalRouter />
        </OwnerLiveEditProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}
