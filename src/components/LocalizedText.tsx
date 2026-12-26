import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';
import { resolveContentLang } from '../lib/lang';

type LocalizedTextProps<T extends ElementType = 'span'> = {
  as?: T;
  lang?: string;
  /** Optional raw text used for fallback script detection when `lang` is omitted. */
  text?: string;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'lang' | 'children'>;

/**
 * Lightweight WCAG 2.2 Technique H58 wrapper that sets `lang` only when the
 * content language differs from the root document language (`ko`).
 */
export function LocalizedText<T extends ElementType = 'span'>({
  as,
  lang,
  text,
  children,
  ...rest
}: LocalizedTextProps<T>) {
  const Component = as ?? 'span';
  const fallbackText = text ?? (typeof children === 'string' ? children : undefined);
  const resolvedLang = resolveContentLang(lang, fallbackText);

  return (
    <Component {...rest} lang={resolvedLang}>
      {children}
    </Component>
  );
}
