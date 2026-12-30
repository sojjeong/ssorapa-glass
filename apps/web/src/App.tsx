import { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppFooter } from './components/AppFooter';
import { AuthModal } from './components/AuthModal';
import { FeedbackModal } from './components/FeedbackModal';
import { RulesModal } from './components/RulesModal';
import { ToastBanner } from './components/ToastBanner';
import { TopBar } from './components/TopBar';
import { supabase } from './lib/supabase';
import { AdminFeedbackPage } from './pages/AdminFeedbackPage';
import { MultiplayerLobbyPage } from './pages/MultiplayerLobbyPage';
import { MultiplayerRoomPage } from './pages/MultiplayerRoomPage';
import { ShareSnapshotPage } from './pages/ShareSnapshotPage';
import { SingleplayPage } from './pages/SingleplayPage';
import { StatsPage } from './pages/StatsPage';
import { authApi } from './services/api';
import { applyThemeDom, useAppStore } from './store/useAppStore';

export function App() {
  const { themeMode, setAuth } = useAppStore();

  useEffect(() => {
    applyThemeDom(themeMode);
  }, [themeMode]);

  useEffect(() => {
    let active = true;

    const loadSession = async () => {
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user?.id;
      if (!userId) {
        if (active) setAuth(null, false);
        return;
      }
      const profile = await authApi.getMyProfile(userId);
      if (active) setAuth(profile, false);
    };

    loadSession();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setAuth(null, false);
      } else {
        authApi.getMyProfile(session.user.id).then((p) => setAuth(p, false));
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [setAuth]);

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col">
        <TopBar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<SingleplayPage />} />
            <Route path="/multi" element={<MultiplayerLobbyPage />} />
            <Route path="/multi/:code" element={<MultiplayerRoomPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/s/:shortCode" element={<ShareSnapshotPage />} />
            <Route path="/admin" element={<AdminFeedbackPage />} />
            <Route path="/admin/feedback" element={<AdminFeedbackPage />} />
          </Routes>
        </main>
        <AppFooter />
        <AuthModal />
        <RulesModal />
        <FeedbackModal />
        <ToastBanner />
      </div>
    </BrowserRouter>
  );
}
