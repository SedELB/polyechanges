import type { ReactNode } from 'react';

export type CalloutTone = 'info' | 'warning' | 'success';

export interface CalloutProps {
  /** `info` (bleu), `warning` (ambre, mise en garde) ou `success` (vert). */
  tone: CalloutTone;
  /** Titre court, en gras, de la couleur du ton. */
  title?: ReactNode;
  children: ReactNode;
}

const ICONS: Record<CalloutTone, ReactNode> = {
  info: (
    <>
      <circle cx="10" cy="10" r="8.25" />
      <path d="M10 9v5M10 6.25v.01" />
    </>
  ),
  warning: (
    <>
      <path d="M10 2.75 18.25 17H1.75z" />
      <path d="M10 8v4M10 14.5v.01" />
    </>
  ),
  success: (
    <>
      <circle cx="10" cy="10" r="8.25" />
      <path d="m6.5 10.25 2.25 2.25 4.75-5" />
    </>
  ),
};

/** Encadré d’information, de mise en garde ou de réussite, avec une icône décorative et un titre facultatif. */
export function Callout({ tone, title, children }: CalloutProps) {
  return (
    <div className="callout" data-tone={tone}>
      <svg
        className="callout__icon"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        {ICONS[tone]}
      </svg>
      <div className="callout__body">
        {title ? <p className="callout__title">{title}</p> : null}
        <div className="callout__content">{children}</div>
      </div>
    </div>
  );
}
