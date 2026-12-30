import { MessageSquarePlus } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export function AppFooter() {
  const openFeedbackModal = useAppStore((s) => s.openFeedbackModal);

  return (
    <footer className="sg-footer">
      <div className="sg-footer-inner">
        <span className="sg-footer-brand">쏘라파 글라스</span>
        <button
          type="button"
          onClick={() => openFeedbackModal('bug')}
          className="sg-btn sg-footer-feedback-btn"
          aria-haspopup="dialog"
        >
          <MessageSquarePlus size={15} aria-hidden="true" />
          <span>버그 제보 · 건의</span>
        </button>
      </div>
    </footer>
  );
}
