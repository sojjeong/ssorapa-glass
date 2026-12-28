import { X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export function RulesModal() {
  const { rulesModalOpen, setRulesModalOpen } = useAppStore();
  if (!rulesModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      onClick={() => setRulesModalOpen(false)}
    >
      <div
        className="surface-card w-full max-w-lg max-h-[85vh] overflow-y-auto p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">쏘라파 글라스 규칙 안내</h2>
          <button
            type="button"
            onClick={() => setRulesModalOpen(false)}
            className="btn-subtle p-1.5 rounded-lg"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <section className="space-y-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
          <h3 className="font-bold" style={{ color: 'var(--text-primary)' }}>
            1. 유리 배치 5가지 규칙
          </h3>
          <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
            <li>격자 일치: 90° 회전과 좌우 뒤집기만 가능하며 꼭짓점이 격자점에 맞아야 합니다.</li>
            <li>창틀 내부 배치: 10×8 격자 밖으로 벗어나거나 조각끼리 겹칠 수 없습니다.</li>
            <li>변 접촉 금지: 조각의 변끼리 맞닿을 수 없습니다. (꼭짓점 접촉은 가능)</li>
            <li>완전 은폐 금지: 모든 조각은 적어도 하나의 포트에서 비춘 빛이 닿아야 합니다.</li>
          </ul>
        </section>

        <section className="space-y-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
          <h3 className="font-bold" style={{ color: 'var(--text-primary)' }}>
            2. 랜턴 비추기 & 재질문
          </h3>
          <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
            <li>
              <strong>나가는 위치·색 묻기</strong>: 출구 좌표와 최종 혼합 색상을 확인합니다.
            </li>
            <li>
              <strong>반사 횟수 묻기</strong>: 창틀 밖으로 나오기까지 반사된 횟수만 확인합니다.
            </li>
            <li>같은 포트+같은 방식의 재질문은 싱글플레이에서 트라이가 증가하지 않습니다.</li>
          </ul>
        </section>

        <section className="space-y-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
          <h3 className="font-bold" style={{ color: 'var(--text-primary)' }}>
            3. 공통 3회 제출 기회 & 멀티플레이
          </h3>
          <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
            <li>싱글플레이(한 시도당)와 멀티플레이(한 라운드당) 모두 <strong>최대 3회</strong> 제출할 수 있습니다.</li>
            <li>1·2번째 오답 시 정답을 공개하지 않고 추리를 계속하며, 3번째 오답 시 실패(멀티플레이는 관전 전환) 처리됩니다.</li>
            <li>멀티플레이에서는 시스템이 공통 문제를 자동 출제하며, 질문 결과는 실시간 공유되지만 개인 추리 시트와 오답 배치는 비공개입니다.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
