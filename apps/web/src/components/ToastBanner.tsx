import { useAppStore } from '../store/useAppStore';

export function ToastBanner() {
  const { toast, clearToast } = useAppStore();
  if (!toast) return null;

  const bg =
    toast.tone === 'success'
      ? 'var(--status-success)'
      : toast.tone === 'danger'
        ? 'var(--status-danger)'
        : 'var(--accent-primary)';

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 max-w-md w-full pointer-events-none">
      <button
        type="button"
        onClick={clearToast}
        className="pointer-events-auto w-full text-center px-4 py-2.5 rounded-xl text-sm font-semibold shadow-lg text-white"
        style={{ backgroundColor: bg }}
      >
        {toast.message}
      </button>
    </div>
  );
}
