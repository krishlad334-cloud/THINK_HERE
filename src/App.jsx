import React, { useEffect, useState } from 'react';
import { AppProvider } from './context/AppContext';
import { useApp } from './context/useApp';
import Navbar from './components/common/Navbar';
import Sidebar from './components/common/Sidebar';
import NewThoughtModal from './components/client/NewThoughtModal';
import ThoughtDetailModal from './components/client/ThoughtDetailModal';
import CallModal from './components/common/CallModal';
import ContactViolationAlert from './components/common/ContactViolationAlert';
import ToastContainer from './components/common/ToastContainer';
import AuthPage from './components/auth/AuthPage';
import LandingPage from './components/landing/LandingPage';
import Loader from './components/landing/Loader';
import { useReducedMotion } from './hooks/useReducedMotion';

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
    currentUser,
    toast,
    closeToast,
    logoutUser,
  } = useApp();

  const reducedMotion = useReducedMotion();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentView, setCurrentView] = useState('landing');
  const [authInitialMode, setAuthInitialMode] = useState('login');
  const [transitionKey, setTransitionKey] = useState(0);
  const [isPageLoading, setIsPageLoading] = useState(false);

  const isConsultantUncertified =
    isAuthenticated && role === 'consultant' && !currentUser?.assessmentPassed;

  // What is actually shown. Protected views are never rendered when logged out.
  let effectiveView = currentView;
  if (!isAuthenticated && PROTECTED_VIEWS.includes(currentView)) {
    effectiveView = 'landing';
  } else if (currentView === 'app' && isConsultantUncertified) {
    effectiveView = 'consultant_test';
  }

  const navigateView = (nextView, authMode) => {
    if (authMode) setAuthInitialMode(authMode);
    if (nextView === 'landing') closeToast();

    setIsSidebarOpen(false);
    setTransitionKey((key) => key + 1);
    setIsPageLoading(!reducedMotion);
    setCurrentView(nextView);
    window.scrollTo(0, 0);
  };

  const handleLogout = () => {
    logoutUser();
    navigateView('landing');
  };

  const handleAuthSuccess = (user, isNewRegistration) => {
    const nextRole = user?.role || role;
    const needsTest =
      nextRole === 'consultant' &&
      (isNewRegistration || !user?.assessmentPassed);

    navigateView(needsTest ? 'consultant_test' : 'app');
  };

  // Reset to the landing page after logout or session expiry
  useEffect(() => {
    if (!isAuthenticated && PROTECTED_VIEWS.includes(currentView)) {
      setCurrentView('landing');
      setIsSidebarOpen(false);
      window.scrollTo(0, 0);
    }
  }, [isAuthenticated, currentView]);

  // Keep the active tab valid for the user's role
  useEffect(() => {
    if (!isAuthenticated) return;

    const blockedTabs = isStaffRole(role)
      ? CLIENT_ONLY_TABS
      : CONSULTANT_ONLY_TABS;

    if (blockedTabs.includes(activeTab)) {
      setActiveTab(getHomeTab(role));
    }
  }, [role, activeTab, isAuthenticated, setActiveTab]);

  const renderCurrentTab = () => {
    if (activeTab === 'landing') {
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

    if (activeTab === 'messages') return <ChatWorkspace />;

    return isStaffRole(role)
      ? renderConsultantTab(activeTab)
      : renderClientTab(activeTab);
  };

  const renderShell = () => {
    if (effectiveView === 'landing') {
      return (
        <LandingPage
          isAuthenticated={isAuthenticated}
          currentUser={currentUser}
          skipLoader={transitionKey > 0}
          onGoToApp={() => navigateView('app')}
          onSignIn={() => navigateView('auth', 'login')}
          onStartThink={() => navigateView('auth', 'register')}
          onLogout={handleLogout}
        />
      );
    }

    if (effectiveView === 'auth') {
      return (
        <AuthPage
          initialMode={authInitialMode}
          onBackToLanding={() => navigateView('landing')}
          onSuccess={handleAuthSuccess}
        />
      );
    }

    if (effectiveView === 'consultant_test') {
      return (
        <ConsultantAssessmentView
          onBackToLanding={() => navigateView('landing')}
          onComplete={() => {
            setActiveTab('browse_thoughts');
            navigateView('app');
          }}
        />
      );
    }

    const isEdgeToEdge = activeTab === 'messages' || activeTab === 'chat';

    return (
      <div className="app-h-dvh w-full bg-[#f8fafc] flex flex-col font-sans text-slate-900 antialiased overflow-hidden">
        <Navbar
          onToggleSidebar={() => setIsSidebarOpen((open) => !open)}
          onGoToLanding={() => navigateView('landing')}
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
        <CallModal />
        <ContactViolationAlert />
      </div>
    );
  };

  return (
    <>
      {isPageLoading && (
        <Loader
          key={transitionKey}
          duration={460}
          reducedMotion={reducedMotion}
          onComplete={() => setIsPageLoading(false)}
        />
      )}

      {renderShell()}

      {effectiveView !== 'landing' && (
        <ToastContainer toast={toast} onClose={closeToast} />
      )}
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}