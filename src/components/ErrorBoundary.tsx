import { Component, type ErrorInfo, type ReactNode } from 'react';
import { t } from '../lib/i18n';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

const ISSUE_URL =
  'https://github.com/yunyun-page/turn-of-the-world/issues/new?template=bug_report.md';

/**
 * 렌더 단계에서 발생한 예기치 못한 예외를 포착해 앱 전체 백지 화면을 방지하고,
 * 새로고침·문제 제보 경로를 제공한다.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : t('error.boundaryUnknown'),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[totw] render error', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        role="alert"
        className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-ink p-6 text-center font-sans text-paper"
      >
        <h1 className="font-display text-2xl font-bold">{t('error.boundaryTitle')}</h1>
        <p className="max-w-md text-sm text-paper-dim">{this.state.message}</p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg bg-paper px-4 py-2 text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
          >
            {t('error.reload')}
          </button>
          <a
            href={ISSUE_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="rounded-lg bg-panel px-4 py-2 text-sm font-medium text-paper ring-1 ring-outline hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
          >
            {t('error.report')}
          </a>
        </div>
      </div>
    );
  }
}
