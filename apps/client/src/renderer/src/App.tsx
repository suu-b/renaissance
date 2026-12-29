import { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom';
import { FiLayout } from 'react-icons/fi';
// import { FiCompass, FiBook } from "react-icons/fi" // Commented out since sidebar items are disabled

import Welcome from './pages/Welcome';
import Dashboard from './pages/Dashboard';
import CommitDiff from './pages/CommitDiff';

import TopBar from './components/common/TopBar';
import Sidebar, { SidebarItem } from './components/common/Sidebar';
import StickyNotesBoard from './components/common/StickyNotesBoard';
import Project from './pages/Project';
import Chapter from './pages/Chapter';
import ProjectLayout from './pages/ProjectLayout';
import { BreadcrumbProvider, useBreadcrumb } from './context/BreadcrumbContext';
import { config } from './config';

function App(): React.JSX.Element {
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);
  const sidebarItems: SidebarItem[] = [
    {
      title: 'Dashboard',
      path: '/dashboard',
      icon: <FiLayout />
    }
    // {
    //   title: "Explore Hub",
    //   path: "/explore",
    //   icon: <FiCompass />
    // },
    // {
    //   title: "Documentation",
    //   path: "/documentation",
    //   icon: <FiBook />
    // }
  ];

  return (
    <HashRouter>
      <AppWithProvider
        sidebarItems={sidebarItems}
        isSidebarExpanded={isSidebarExpanded}
        setIsSidebarExpanded={setIsSidebarExpanded}
      />
    </HashRouter>
  );
}

function AppContent({
  sidebarItems,
  isSidebarExpanded,
  setIsSidebarExpanded
}: {
  sidebarItems: SidebarItem[];
  isSidebarExpanded: boolean;
  setIsSidebarExpanded: (expanded: boolean) => void;
}): React.JSX.Element {
  const location = useLocation();
  const { setBreadcrumbs } = useBreadcrumb();

  useEffect(() => {
    const path = location.pathname;

    if (path === '/dashboard') {
      setBreadcrumbs([{ label: 'Dashboard' }]);
    } else if (!path.startsWith('/project/')) {
      setBreadcrumbs([]);
    }
  }, [location, setBreadcrumbs]);

  const isWelcomePage = location.pathname === '/';

  if (isWelcomePage) {
    return (
      <Routes>
        <Route path="/" element={<Welcome />} />
      </Routes>
    );
  }

  return (
    <div className="flex flex-col h-screen">
      <TopBar onMenuClick={() => setIsSidebarExpanded(!isSidebarExpanded)} />
      <div className="flex flex-1 overflow-hidden">
        {config.ENABLE_NAVIGATION && (
          <Sidebar items={sidebarItems} isExpanded={isSidebarExpanded} />
        )}
        <div className="relative flex-1 flex overflow-hidden">
          <StickyNotesBoard />
          <div className="flex-1 overflow-auto transition-all duration-500 ease-in-out">
            <Routes>
              <Route path="/" element={<Welcome />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/project/:projectId" element={<ProjectLayout />}>
                <Route index element={<Project />} />
                <Route path="chapter/:chapterId" element={<Chapter />} />
                <Route path="diff/:hash" element={<CommitDiff />} />
              </Route>
            </Routes>
          </div>
        </div>
      </div>
    </div>
  );
}

function AppWithProvider({
  sidebarItems,
  isSidebarExpanded,
  setIsSidebarExpanded
}: {
  sidebarItems: SidebarItem[];
  isSidebarExpanded: boolean;
  setIsSidebarExpanded: (expanded: boolean) => void;
}): React.JSX.Element {
  return (
    <BreadcrumbProvider>
      <AppContent
        sidebarItems={sidebarItems}
        isSidebarExpanded={isSidebarExpanded}
        setIsSidebarExpanded={setIsSidebarExpanded}
      />
    </BreadcrumbProvider>
  );
}

export default App;
