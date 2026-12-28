import { useCallback, useEffect, useState } from 'react';
import { singleplayApi } from '../services/api';

export function useDailyChallenge() {
  const [date, setDate] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);

  const refresh = useCallback(() => {
    setDate(null);
    setError(false);
    setRefreshCount((count) => count + 1);
  }, []);

  useEffect(() => {
    let active = true;
    let pending = false;
    let deadline = 0;
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      if (pending) return;
      pending = true;
      clearTimeout(timer);
      try {
        const challenge = await singleplayApi.fetchTodayChallenge();
        if (!active) return;
        const remaining = challenge.nextAt - challenge.serverNow;
        deadline = performance.now() + remaining;
        if (remaining > 0) setDate(challenge.date);
        setError(false);
        timer = setTimeout(onBoundary, Math.max(50, remaining));
      } catch {
        if (!active) return;
        setError(true);
        timer = setTimeout(load, 15_000);
      } finally {
        pending = false;
      }
    }

    function onBoundary() {
      setDate(null);
      void load();
    }

    function onVisible() {
      if (document.visibilityState !== 'visible') return;
      if (performance.now() >= deadline) onBoundary();
      else void load();
    }

    void load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refreshCount]);

  return { date, error, refresh };
}
