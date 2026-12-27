import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { FocusIssueStage } from '../src/components/FocusIssueStage';
import { IndexOverlay } from '../src/components/IndexOverlay';
import { LocalizedText } from '../src/components/LocalizedText';
import { UpdateBanner } from '../src/components/UpdateBanner';
import {
  detectContentLang,
  hasHangul,
  isValidBcp47,
  resolveContentLang,
} from '../src/lib/lang';
import type { IndexManifestItem, IssueItem, MonthMeta } from '../src/types/chronicle';

const ENGLISH_ISSUE: IssueItem = {
  id: '2026-w01-01',
  priority: 'lead',
  category: 'world',
  lang: 'en',
  region: 'Americas',
  date: '2026-01-03',
  headline: 'Global climate summit concludes with landmark agreement',
  summary: 'Delegates from 140 nations approved new emissions milestones.',
  image: {
    src: '/images/2026/2026-w01-01.webp',
    lang: 'en',
    alt: 'Summit hall during closing plenary',
    caption: 'Delegates applaud at the closing plenary session',
    credit: 'UN Photo',
    license: 'CC BY 2.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
  },
  sources: [
    {
      publisher: 'Reuters',
      title: 'Summit concludes',
      url: 'https://www.reuters.com/world/example',
    },
  ],
};

const KOREAN_ISSUE: IssueItem = {
  id: '2026-w53-slot-1',
  priority: 'lead',
  category: 'culture',
  lang: 'ko',
  region: 'Global',
  date: '2026-12-28',
  headline: '12월 넷째 주 · 문화 주요 소식 준비 중',
  summary: '한 해의 마무리, 크리스마스 주간 — 해당 주차의 주요 사건과 출처를 정리 중입니다.',
  sources: [],
};

const MONTHS: MonthMeta[] = [
  {
    month: 1,
    season: 'winter',
    accentColor: '#38bdf8',
    title: 'January',
    themeLine: '새해의 시작, 결빙의 계절',
  },
  {
    month: 12,
    season: 'winter',
    accentColor: '#94a3b8',
    title: 'December',
    themeLine: '한 해의 마무리, 크리스마스 주간',
  },
];

test('isValidBcp47 validates BCP 47 language tags', () => {
  assert.equal(isValidBcp47('en'), true);
  assert.equal(isValidBcp47('ko'), true);
  assert.equal(isValidBcp47('en-US'), true);
  assert.equal(isValidBcp47('zh-Hans'), true);
  assert.equal(isValidBcp47('es-419'), true);
  assert.equal(isValidBcp47(''), false);
  assert.equal(isValidBcp47('english'), false);
  assert.equal(isValidBcp47('123'), false);
  assert.equal(isValidBcp47('en_US'), false);
  assert.equal(isValidBcp47('en-'), false);
});

test('hasHangul detects Hangul characters', () => {
  assert.equal(hasHangul('한국어 테스트'), true);
  assert.equal(hasHangul('Mixed English 한글'), true);
  assert.equal(hasHangul('English only headline 2026'), false);
  assert.equal(hasHangul(''), false);
});

test('detectContentLang infers language from script', () => {
  assert.equal(detectContentLang('Global summit concludes'), 'en');
  assert.equal(detectContentLang('12월 넷째 주 소식'), 'ko');
  assert.equal(detectContentLang('AI 기술 발전'), 'ko');
  assert.equal(detectContentLang('2026-01-03'), undefined);
  assert.equal(detectContentLang('   '), undefined);
  assert.equal(detectContentLang(undefined), undefined);
});

test('resolveContentLang resolves explicit tags and omits document default ko', () => {
  assert.equal(resolveContentLang('en', 'Global summit'), 'en');
  assert.equal(resolveContentLang('fr', 'Sommet mondial'), 'fr');
  assert.equal(resolveContentLang('en-US', 'Global summit'), 'en-US');
  assert.equal(resolveContentLang('ko', '한글 제목'), undefined);
  assert.equal(resolveContentLang('ko-KR', '한글 제목'), undefined);
  assert.equal(resolveContentLang('KO', 'Global'), undefined);
  // Fallback when explicit lang is omitted or empty
  assert.equal(resolveContentLang(undefined, 'Unlabeled English headline'), 'en');
  assert.equal(resolveContentLang('', 'Unlabeled English headline'), 'en');
  assert.equal(resolveContentLang(undefined, '한글 헤드라인'), undefined);
});

test('LocalizedText renders lang only when differing from ko', () => {
  const enHtml = renderToStaticMarkup(
    <LocalizedText as="h2" lang="en">
      English Heading
    </LocalizedText>,
  );
  assert.match(enHtml, /<h2 lang="en">English Heading<\/h2>/);

  const koHtml = renderToStaticMarkup(
    <LocalizedText as="h2" lang="ko">
      한국어 제목
    </LocalizedText>,
  );
  assert.equal(koHtml, '<h2>한국어 제목</h2>');

  const fallbackEnHtml = renderToStaticMarkup(
    <LocalizedText>Fallback English</LocalizedText>,
  );
  assert.equal(fallbackEnHtml, '<span lang="en">Fallback English</span>');
});

test('FocusIssueStage sets lang="en" on English issue fields and lightbox', () => {
  const html = renderToStaticMarkup(
    <FocusIssueStage
      issue={ENGLISH_ISSUE}
      monthLabel="1월"
      monthTheme="새해의 시작, 결빙의 계절"
      monthAccent="#38bdf8"
      lightboxOpen={true}
      onCloseLightbox={() => {}}
      reduceMotion={true}
    />,
  );

  // Region, headline, summary
  assert.match(html, /<span[^>]*lang="en"[^>]*>Americas<\/span>/);
  assert.match(html, /<h1[^>]*lang="en"[^>]*>Global climate summit concludes with landmark agreement<\/h1>/);
  assert.match(html, /<p[^>]*lang="en"[^>]*>Delegates from 140 nations approved new emissions milestones\.<\/p>/);
  // Image alt and captions (both stage and lightbox)
  assert.match(html, /<img[^>]*alt="Summit hall during closing plenary"[^>]*lang="en"/);
  assert.match(html, /<span lang="en">Delegates applaud at the closing plenary session<\/span>/);
  assert.match(html, /<p[^>]*lang="en"[^>]*>Delegates applaud at the closing plenary session<\/p>/);
  // Korean chrome remains without lang="en"
  assert.doesNotMatch(html, /lang="en"[^>]*>출처/);
  assert.doesNotMatch(html, /lang="en"[^>]*>원본 사진/);
});

test('FocusIssueStage omits lang="en" on Korean issue entries', () => {
  const html = renderToStaticMarkup(
    <FocusIssueStage
      issue={KOREAN_ISSUE}
      monthLabel="12월"
      monthTheme="한 해의 마무리, 크리스마스 주간"
      monthAccent="#94a3b8"
      lightboxOpen={false}
      onCloseLightbox={() => {}}
      reduceMotion={true}
    />,
  );

  assert.doesNotMatch(html, /lang="en"/);
  assert.doesNotMatch(html, /lang="ko"/);
});

test('FocusIssueStage falls back to detectContentLang when issue.lang is omitted', () => {
  const unlabeledEnglishIssue: IssueItem = {
    ...ENGLISH_ISSUE,
    lang: undefined,
    image: ENGLISH_ISSUE.image ? { ...ENGLISH_ISSUE.image, lang: undefined } : undefined,
  };

  const html = renderToStaticMarkup(
    <FocusIssueStage
      issue={unlabeledEnglishIssue}
      monthLabel="1월"
      monthAccent="#38bdf8"
      lightboxOpen={false}
      onCloseLightbox={() => {}}
      reduceMotion={true}
    />,
  );

  assert.match(html, /<span[^>]*lang="en"[^>]*>Americas<\/span>/);
  assert.match(html, /<h1[^>]*lang="en"[^>]*>Global climate summit concludes with landmark agreement<\/h1>/);
  assert.match(html, /<p[^>]*lang="en"[^>]*>Delegates from 140 nations approved new emissions milestones\.<\/p>/);
  assert.match(html, /<img[^>]*alt="Summit hall during closing plenary"[^>]*lang="en"/);
  assert.match(html, /<span lang="en">Delegates applaud at the closing plenary session<\/span>/);
});

test('IndexOverlay sets lang="en" on English headlines and images, omits on Korean entries', () => {
  const items: IndexManifestItem[] = [
    {
      index: 0,
      id: ENGLISH_ISSUE.id,
      month: 1,
      date: ENGLISH_ISSUE.date,
      category: ENGLISH_ISSUE.category,
      lang: ENGLISH_ISSUE.lang,
      headline: ENGLISH_ISSUE.headline,
      image: ENGLISH_ISSUE.image
        ? {
            src: ENGLISH_ISSUE.image.src,
            alt: ENGLISH_ISSUE.image.alt,
            lang: ENGLISH_ISSUE.image.lang,
          }
        : undefined,
    },
    {
      index: 1,
      id: KOREAN_ISSUE.id,
      month: 12,
      date: KOREAN_ISSUE.date,
      category: KOREAN_ISSUE.category,
      lang: KOREAN_ISSUE.lang,
      headline: KOREAN_ISSUE.headline,
    },
  ];

  const html = renderToStaticMarkup(
    <IndexOverlay
      open={true}
      items={items}
      months={MONTHS}
      activeId={ENGLISH_ISSUE.id}
      activeMonth={1}
      onSelectIndex={() => {}}
      onClose={() => {}}
      reduceMotion={true}
    />,
  );

  assert.match(html, /<img[^>]*alt="Summit hall during closing plenary"[^>]*lang="en"/);
  assert.match(html, /<span[^>]*lang="en"[^>]*>Global climate summit concludes with landmark agreement<\/span>/);
  assert.match(html, /<span[^>]*>12월 넷째 주 · 문화 주요 소식 준비 중<\/span>/);
  assert.doesNotMatch(html, /lang="en"[^>]*>12월 넷째 주 · 문화 주요 소식 준비 중/);
  assert.doesNotMatch(html, /lang="en"[^>]*>· 새해의 시작, 결빙의 계절/);
});

test('UpdateBanner sets lang="en" on UPDATE and UPDATED badges while keeping Korean text in ko', () => {
  const updatingHtml = renderToStaticMarkup(
    <UpdateBanner
      status="updating"
      accentColor="#38bdf8"
      onApplyUpdate={() => {}}
      onDeferUpdate={() => {}}
      onDismiss={() => {}}
      reduceMotion={true}
    />,
  );
  assert.match(updatingHtml, /<span lang="en">UPDATE<\/span>/);
  assert.doesNotMatch(updatingHtml, /lang="en"[^>]*>새 버전 적용 중/);

  const updatedHtml = renderToStaticMarkup(
    <UpdateBanner
      status="updated"
      accentColor="#38bdf8"
      onApplyUpdate={() => {}}
      onDeferUpdate={() => {}}
      onDismiss={() => {}}
      reduceMotion={true}
    />,
  );
  assert.match(updatedHtml, /<span lang="en">UPDATED<\/span>/);
  assert.doesNotMatch(updatedHtml, /lang="en"[^>]*>최신 버전으로 업데이트되었습니다/);
});
