import { useAppStore } from '../store/useAppStore';

export function ToastBanner() {
  const { toast, clearToast } = useAppStore();
  if (!toast) return null;

  const style =
    toast.tone === 'success'
      ? { background: '#1d3a24', borderColor: 'var(--ok)', color: 'var(--ink)' }
      : toast.tone === 'danger'
        ? { background: '#3d1d1a', borderColor: 'var(--danger)', color: 'var(--ink)' }
        : { background: 'var(--panel)', borderColor: 'var(--gold)', color: 'var(--ink)' };

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-3 max-w-md w-full pointer-events-none">
      <button
        type="button"
        onClick={clearToast}
        className="pointer-events-auto w-full text-center px-4 py-3 rounded-xl text-sm font-semibold shadow-lg border"
        style={style}
      >
        {toast.message}
      </button>
    </div>
  );
}
