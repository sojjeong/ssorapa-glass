import { useAppStore } from '../store/useAppStore';

export function ToastBanner() {
  const { toast, clearToast } = useAppStore();
  if (!toast) return null;

  const style =
    toast.tone === 'success'
      ? { background: 'var(--ok-bg)', borderColor: 'var(--ok)', color: 'var(--ink)' }
      : toast.tone === 'danger'
        ? { background: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--ink)' }
        : { background: 'var(--panel)', borderColor: 'var(--accent)', color: 'var(--ink)' };

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-3 max-w-md w-full pointer-events-none">
      <button
        type="button"
        onClick={clearToast}
        className="pointer-events-auto w-full text-center px-4 py-3.5 rounded-xl font-bold border"
        style={{ ...style, fontSize: 14.5, boxShadow: 'var(--shadow-md)' }}
      >
        {toast.message}
      </button>
    </div>
  );
}
