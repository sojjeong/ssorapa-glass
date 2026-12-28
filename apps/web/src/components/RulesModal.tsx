import { useAppStore } from '../store/useAppStore';
import { RulesDetails } from './RulesDetails';

export function RulesModal() {
  const { rulesModalOpen, setRulesModalOpen } = useAppStore();
  if (!rulesModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(10, 7, 18, 0.78)' }}
      onClick={() => setRulesModalOpen(false)}
    >
      <div
        className="sg-panel w-full max-w-lg max-h-[85vh] overflow-y-auto"
        style={{ borderColor: 'var(--gold)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--ink)' }}>
            쏘라파 글라스 규칙
          </h2>
          <button
            type="button"
            onClick={() => setRulesModalOpen(false)}
            className="sg-btn"
            style={{ padding: '5px 10px', fontSize: 13 }}
            aria-label="닫기"
          >
            ✕
          </button>
        </div>
        <RulesDetails />
      </div>
    </div>
  );
}
