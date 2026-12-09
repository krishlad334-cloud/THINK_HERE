import React, { useEffect, useRef, useState } from 'react';
import { AppProvider } from './context/AppContext';
import { CallAndSocketProvider } from './context/CallAndSocketContext';
import { useApp } from './context/useApp';
import Navbar from './components/common/Navbar';
import Sidebar from './components/common/Sidebar';
import NewThoughtModal from './components/client/NewThoughtModal';
import ThoughtDetailModal from './components/client/ThoughtDetailModal';
import CallModal from './components/common/CallModal';
import IncomingCallModal from './components/common/IncomingCallModal';
import MediaPermissionModal from './components/common/MediaPermissionModal';
import WorkspacePermissionsModal from './components/common/WorkspacePermissionsModal';
import ContactViolationAlert from './components/common/ContactViolationAlert';
import { hasPromptedWebPermissions } from './utils/browserPermissions';
import ToastContainer from './components/common/ToastContainer';
import AuthPage from './components/auth/AuthPage';
import LinkValidationBlocked from './components/auth/LinkValidationBlocked';
import LandingPage from './components/landing/LandingPage';
import Loader from './components/landing/Loader';
import { useReducedMotion } from './hooks/useReducedMotion';
import {
  buildWorkspaceUrl,
  debugSessionLog,
  getTabSessionId,
  isProtectedRoutePath,
  markPageLeaveTimestamp,
  parseAppLocation,
  readStoredTabSession,
} from './utils/sessionSecurity';

import ClientChatView from './components/client/ClientChatView';
import MyThoughtsView from './components/client/MyThoughtsView';
import SavedSolutionsView from './components/client/SavedSolutionsView';
import ClientJobHub from './components/client/ClientJobHub';
import ClientFindConsultants from './components/client/ClientFindConsultants';
import ClientSettings from './components/client/ClientSettings';

import BrowseClientThoughts from './components/consultant/BrowseClientThoughts';
import MyConsultations from './components/consultant/MyConsultations';
import ConsultantProfileView from './components/consultant/ConsultantProfileView';
import ConsultantAnalytics from './components/consultant/ConsultantAnalytics';
import ConsultantAssessmentView from './components/consultant/ConsultantAssessmentView';

import ChatWorkspace from './components/chat/ChatWorkspace';

// Views that require a logged-in user
const PROTECTED_VIEWS = ['app', 'consultant_test'];

// Tabs each role is NOT allowed to stay on
const CONSULTANT_ONLY_TABS = [
  'browse_thoughts',
  'my_consultations',
  'profile',
  'analytics',
  'completed',
];

const CLIENT_ONLY_TABS = [
  'my_thoughts',
  'consultant_responses',
  'ai_responses',
  'saved_solutions',
  'jobs',
  'find_consultants',
  'assessment',
];

const isStaffRole = (role) => role === 'consultant' || role === 'admin';

const getHomeTab = (role) => (isStaffRole(role) ? 'browse_thoughts' : 'chat');

function renderClientTab(tab) {
  switch (tab) {
    case 'my_thoughts':
      return <MyThoughtsView filterMode="all" />;
    case 'consultant_responses':
      return <MyThoughtsView filterMode="consultant_responses" />;
    case 'ai_responses':
      return <MyThoughtsView filterMode="ai_responses" />;
    case 'saved_solutions':
      return <SavedSolutionsView />;
    case 'jobs':
      return <ClientJobHub />;
    case 'find_consultants':
      return <ClientFindConsultants />;
    case 'settings':
    case 'help':
      return <ClientSettings />;
    default:
      return <ClientChatView />;
  }
}

function renderConsultantTab(tab) {
  switch (tab) {
    case 'my_consultations':
    case 'completed':
      return <MyConsultations />;
    case 'profile':
      return <ConsultantProfileView />;
    case 'analytics':
      return <ConsultantAnalytics />;
    case 'settings':
      return <ClientSettings />;
    default:
      return <BrowseClientThoughts />;
  }
}

function AppContent() {
  const {
    role,
    activeTab,
    setActiveTab,
    isAuthenticated,
    isAuthLoading,
    sessionSid,
    linkBlockedInfo,
    setLinkBlockedInfo,
    clearLinkBlockedInfo,
    currentUser,
    toast,
    showToast,
    closeToast,
    logoutUser,
    setPendingLandingThought,
    workspaceTheme,
  } = useApp();

  const reducedMotion = useReducedMotion();
  const [initialLocation] = useState(() => parseAppLocation());
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentView, setCurrentView] = useState(() =>
    initialLocation.view === 'auth' ? 'auth' : 'landing'
  );
  const [authInitialMode, setAuthInitialMode] = useState(() => initialLocation.authMode || 'login');
  const [hasSeenLanding, setHasSeenLanding] = useState(false);
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);

  const isAuthenticatedRef = useRef(isAuthenticated);
  useEffect(() => {
    isAuthenticatedRef.current = isAuthenticated;
  }, [isAuthenticated]);

  const isConsultantUncertified =
    isAuthenticated && role === 'consultant' && !currentUser?.assessmentPassed;

  const blockedTabs = isStaffRole(role) ? CLIENT_ONLY_TABS : CONSULTANT_ONLY_TABS;
  const safeActiveTab =
    isAuthenticated && blockedTabs.includes(activeTab) ? getHomeTab(role) : activeTab;

  // Derive actual rendered view without needing synchronous setState effects
  let effectiveView = currentView;
  if (!isAuthenticated && PROTECTED_VIEWS.includes(currentView)) {
    effectiveView = 'landing';
  } else if (isAuthenticated) {
    effectiveView = isConsultantUncertified ? 'consultant_test' : 'app';
  }

  const navigateView = (nextView, authMode, { syncHistory = true, fromLanding = false } = {}) => {
    const resolvedAuthMode = authMode || authInitialMode;
    if (authMode) setAuthInitialMode(authMode);
    if (nextView === 'landing') closeToast();

    if (syncHistory && typeof window !== 'undefined') {
      if (nextView === 'auth') {
        const authPath = resolvedAuthMode === 'register' ? '/register' : '/login';
        window.history.pushState(
          { view: 'auth', authMode: resolvedAuthMode, fromLanding },
          '',
          authPath
        );
      } else if (nextView === 'landing') {
        window.history.pushState({ view: 'landing' }, '', '/');
      }
    }

    setIsSidebarOpen(false);
    if (nextView === 'landing') setHasSeenLanding(true);
    setCurrentView(nextView);
    window.scrollTo(0, 0);
  };

  const handleStartWithThought = (draftText, authMode = 'register') => {
    if (typeof draftText === 'string' && draftText.trim()) {
      setPendingLandingThought?.(draftText.trim());
    }
    navigateView('auth', authMode, { fromLanding: true });
  };

  const handleGoToAppWithThought = (draftText) => {
    if (typeof draftText === 'string' && draftText.trim()) {
      setPendingLandingThought?.(draftText.trim());
      setActiveTab('chat');
    }
    navigateView('app');
  };
  const handleReturnHomeFromApp = () => {
    logoutUser('back_to_home', { useKeepalive: true });
    if (typeof window !== 'undefined') {
      window.history.replaceState({ view: 'landing' }, '', '/');
    }
    navigateView('landing', undefined, { syncHistory: false });
    showToast(
      'Signed Out',
      'Session ended when returning to the home page. Please sign in again to continue.',
      'info'
    );
  };

  const handleLogout = () => {
    logoutUser('manual_logout');
    if (typeof window !== 'undefined') {
      window.history.replaceState({ view: 'landing' }, '', '/');
    }
    navigateView('landing', undefined, { syncHistory: false });
    showToast('Signed Out', 'You have been signed out successfully.', 'info');
  };

  const handleAuthSuccess = (user, isNewRegistration, sidFromAuth) => {
    const nextRole = user?.role || role;
    const needsTest =
      nextRole === 'consultant' &&
      (isNewRegistration || !user?.assessmentPassed);
    const targetView = needsTest ? 'consultant_test' : 'app';
    const targetTab = needsTest ? safeActiveTab : getHomeTab(nextRole);
    const resolvedSid = sidFromAuth || sessionSid || getTabSessionId();

    if (typeof window !== 'undefined' && resolvedSid) {
      const targetUrl = buildWorkspaceUrl(
        targetView,
        resolvedSid,
        targetView === 'app' ? targetTab : null
      );
      if (window.history.state?.fromLanding) {
        window.history.replaceState({ view: targetView, sid: resolvedSid }, '', targetUrl);
      } else {
        window.history.replaceState({ view: 'landing', fromDirectAuth: true }, '', '/');
        window.history.pushState({ view: targetView, sid: resolvedSid }, '', targetUrl);
      }
    }

    navigateView(targetView, undefined, { syncHistory: false });
    if (!hasPromptedWebPermissions()) {
      setShowPermissionsModal(true);
    }
  };

  const handleBlockedGoToLogin = () => {
    clearLinkBlockedInfo();
    if (typeof window !== 'undefined') {
      window.history.replaceState({ view: 'landing' }, '', '/');
      window.history.pushState({ view: 'auth', authMode: 'login', fromLanding: true }, '', '/login');
    }
    navigateView('auth', 'login', { syncHistory: false });
  };

  const handleBlockedGoToHome = () => {
    clearLinkBlockedInfo();
    if (typeof window !== 'undefined') {
      window.history.replaceState({ view: 'landing' }, '', '/');
    }
    navigateView('landing', undefined, { syncHistory: false });
  };

  // Keep browser address bar synced with active tab & sid while inside workspace
  useEffect(() => {
    if (isAuthLoading || linkBlockedInfo || !isAuthenticated || typeof window === 'undefined') {
      return;
    }
    const activeSid = sessionSid || getTabSessionId();
    if (!activeSid) return;

    if (effectiveView === 'app' || effectiveView === 'consultant_test') {
      const expectedUrl = buildWorkspaceUrl(
        effectiveView,
        activeSid,
        effectiveView === 'app' ? safeActiveTab : null
      );
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (currentUrl !== expectedUrl) {
        window.history.replaceState({ view: effectiveView, sid: activeSid }, '', expectedUrl);
      }
    }
  }, [isAuthLoading, linkBlockedInfo, isAuthenticated, effectiveView, sessionSid, safeActiveTab]);

  // Enforce compulsory logout when going back, returning from bfcache, or navigating history into closed workspace
  useEffect(() => {
    const handlePopState = () => {
      const loc = parseAppLocation();
      const authed = isAuthenticatedRef.current;

      if (authed && !isProtectedRoutePath(loc.pathname)) {
        debugSessionLog('POPSTATE_BACK_LOGOUT', { targetPath: loc.pathname }, 'warn');
        logoutUser('browser_back', { useKeepalive: true });
        setIsSidebarOpen(false);
        if (loc.view === 'auth') {
          setAuthInitialMode(loc.authMode);
          setCurrentView('auth');
        } else {
          setCurrentView('landing');
        }
        showToast(
          'Session Ended',
          'You went back, so your session ended automatically. Please sign in again.',
          'warning'
        );
        return;
      }

      if (!authed && (isProtectedRoutePath(loc.pathname) || loc.hasSidParam)) {
        const activeTabSession = readStoredTabSession();
        if (!activeTabSession || (loc.sid && loc.sid !== activeTabSession.sid)) {
          debugSessionLog(
            'POPSTATE_PROTECTED_URL_BLOCKED',
            { targetPath: loc.pathname, sid: loc.sid },
            'warn'
          );
          setLinkBlockedInfo({
            code: 'SESSION_ENDED_ON_LEAVE',
            sid: loc.sid,
            message:
              'This workspace link cannot be reopened after going back or logging out. Please sign in again.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
      }

      if (!authed) {
        clearLinkBlockedInfo();
        if (loc.view === 'auth') {
          setAuthInitialMode(loc.authMode);
          setCurrentView('auth');
        } else {
          setCurrentView('landing');
        }
      }
    };

    const handlePageHide = () => {
      if (isAuthenticatedRef.current) {
        markPageLeaveTimestamp();
      }
    };

    const handlePageShow = (event) => {
      if (event.persisted && isAuthenticatedRef.current) {
        debugSessionLog('PAGESHOW_BFCACHE_LOGOUT', { path: window.location.pathname }, 'warn');
        logoutUser('bfcache_return', { useKeepalive: true });
        window.history.replaceState({ view: 'auth', authMode: 'login' }, '', '/login');
        setAuthInitialMode('login');
        setCurrentView('auth');
        showToast(
          'Session Ended',
          'You returned after leaving OverThink. Please sign in again.',
          'warning'
        );
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [clearLinkBlockedInfo, logoutUser, setLinkBlockedInfo, showToast]);

  const renderCurrentTab = () => {
    if (safeActiveTab === 'landing') {
      return (
        <div className="w-full h-full overflow-y-auto">
          <LandingPage
            skipLoader
            onSignIn={() => setActiveTab(getHomeTab(role))}
            onStartThink={() => setActiveTab('chat')}
          />
        </div>
      );
    }

    if (safeActiveTab === 'messages') return <ChatWorkspace />;

    return isStaffRole(role)
      ? renderConsultantTab(safeActiveTab)
      : renderClientTab(safeActiveTab);
  };

  if (
    isAuthLoading &&
    (isProtectedRoutePath(initialLocation.pathname) || initialLocation.hasSidParam)
  ) {
    return (
      <Loader
        duration={1200}
        reducedMotion={reducedMotion}
        onComplete={() => {}}
      />
    );
  }

  if (linkBlockedInfo) {
    return (
      <>
        <LinkValidationBlocked
          blockedInfo={linkBlockedInfo}
          onGoToLogin={handleBlockedGoToLogin}
          onGoToHome={handleBlockedGoToHome}
        />
        <ToastContainer toast={toast} onClose={closeToast} />
      </>
    );
  }

  const renderShell = () => {
    if (effectiveView === 'landing') {
      return (
        <LandingPage
          isAuthenticated={isAuthenticated}
          currentUser={currentUser}
          skipLoader={hasSeenLanding}
          onGoToApp={handleGoToAppWithThought}
          onSignIn={() => navigateView('auth', 'login', { fromLanding: true })}
          onStartThink={(draft) => handleStartWithThought(draft, 'register')}
          onLogout={handleLogout}
        />
      );
    }

    if (effectiveView === 'auth') {
      return (
        <AuthPage
          key={authInitialMode}
          initialMode={authInitialMode}
          onModeChange={(nextMode) => {
            setAuthInitialMode(nextMode);
            if (typeof window !== 'undefined') {
              const nextPath = nextMode === 'register' ? '/register' : '/login';
              window.history.replaceState(
                { ...(window.history.state || {}), view: 'auth', authMode: nextMode },
                '',
                nextPath
              );
            }
          }}
          onBackToLanding={() => navigateView('landing')}
          onSuccess={handleAuthSuccess}
        />
      );
    }

    if (effectiveView === 'consultant_test') {
      return (
        <ConsultantAssessmentView
          onBackToLanding={handleReturnHomeFromApp}
          onComplete={() => {
            setActiveTab('browse_thoughts');
            const activeSid = sessionSid || getTabSessionId();
            if (typeof window !== 'undefined' && activeSid) {
              window.history.replaceState(
                { view: 'app', sid: activeSid },
                '',
                buildWorkspaceUrl('app', activeSid, 'browse_thoughts')
              );
            }
            navigateView('app', undefined, { syncHistory: false });
          }}
        />
      );
    }

    const isEdgeToEdge = safeActiveTab === 'messages' || safeActiveTab === 'chat';

    return (
      <div
        data-theme={workspaceTheme}
        className={`app-h-dvh w-full flex flex-col font-sans antialiased overflow-hidden ${
          workspaceTheme === 'dark'
            ? 'bg-[#0A0816] text-slate-100'
            : 'bg-[#f8fafc] text-slate-900'
        }`}
      >
        <Navbar
          onToggleSidebar={() => setIsSidebarOpen((open) => !open)}
          onGoToLanding={handleReturnHomeFromApp}
        />

        <div className="flex-1 min-h-0 flex w-full overflow-hidden relative">
          <Sidebar
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
          />

          <main
            className={`flex-1 min-w-0 h-full flex flex-col ${
              isEdgeToEdge
                ? 'p-0 bg-white overflow-hidden'
                : 'p-3.5 sm:p-6 lg:p-8 bg-slate-50/60 overflow-y-auto overflow-x-hidden overscroll-contain'
            }`}
          >
            {renderCurrentTab()}
          </main>
        </div>

        <NewThoughtModal />
        <ThoughtDetailModal />
        <ContactViolationAlert />
      </div>
    );
  };

  return (
    <>
      {renderShell()}

      {isAuthenticated && (
        <>
          <IncomingCallModal />
          <CallModal />
          <MediaPermissionModal />
          <WorkspacePermissionsModal
            isOpen={showPermissionsModal}
            onClose={() => setShowPermissionsModal(false)}
          />
        </>
      )}

      <ToastContainer toast={toast} onClose={closeToast} />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <CallAndSocketProvider>
        <AppContent />
      </CallAndSocketProvider>
    </AppProvider>
  );
}
