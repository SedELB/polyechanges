import type { ReactNode } from 'react';

export interface StatProps {
  /** Valeur mise en avant : « 15 », « 4 pays ». */
  value: ReactNode;
  /** Ce que mesure la valeur : « universités partenaires ». */
  label: ReactNode;
  /** Précision facultative : source, date, mode de calcul. */
  hint?: ReactNode;
}

/** Chiffre clé : grande valeur, libellé et précision facultative. À ranger dans une grille (`.grid--3`, `.grid--4`). */
export function Stat({ value, label, hint }: StatProps) {
  return (
    <div className="stat">
      <p className="stat__value">{value}</p>
      <p className="stat__label">{label}</p>
      {hint ? <p className="stat__hint">{hint}</p> : null}
    </div>
  );
}
