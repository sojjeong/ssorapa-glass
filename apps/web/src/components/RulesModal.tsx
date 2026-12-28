import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { RulesDetails } from './RulesDetails';

export function RulesModal() {
  const { rulesModalOpen, setRulesModalOpen } = useAppStore();

  useEffect(() => {
    if (!rulesModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRulesModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rulesModalOpen, setRulesModalOpen]);

  if (!rulesModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'var(--backdrop)' }}
      onClick={() => setRulesModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="쏘라파 글라스 규칙"
        className="sg-panel w-full max-w-2xl max-h-[85vh] overflow-y-auto space-y-3"
        style={{ borderColor: 'var(--accent)', boxShadow: 'var(--shadow-md)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-2" style={{ borderBottom: '1px solid var(--line)' }}>
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: 'var(--ink)' }}>
            쏘라파 글라스 규칙
          </h2>
          <button
            type="button"
            onClick={() => setRulesModalOpen(false)}
            className="sg-btn"
            style={{ padding: '6px 10px', minHeight: 36 }}
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <RulesDetails />
      </div>
    </div>
  );
}
