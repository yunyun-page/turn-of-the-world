import { memo } from 'react';

interface EmptyStateProps {
  year: number;
}

export const EmptyState = memo(function EmptyState({ year }: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="font-display text-2xl font-bold text-paper">{year}년 등록된 사건이 없습니다</h1>
      <p className="max-w-md text-sm text-paper-dim">
        아직 해당 연도의 연대기 데이터가 준비되지 않았습니다. 다른 연도를 선택해 주세요.
      </p>
    </div>
  );
});
