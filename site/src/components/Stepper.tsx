import './Stepper.css';

/** Étapes d’un parcours, à titre indicatif (rien n’y est cliquable) ; l’étape en cours porte `aria-current="step"`. */
export function Stepper({ label, steps, current }: { label: string; steps: readonly string[]; current: number }) {
  return (
    <ol className="stepper" aria-label={label}>
      {steps.map((step, i) => (
        <li
          key={step}
          className="stepper__step"
          data-state={i < current ? 'done' : i === current ? 'current' : 'todo'}
          aria-current={i === current ? 'step' : undefined}
        >
          <span className="stepper__num">{i + 1}</span> <span className="stepper__label">{step}</span>
        </li>
      ))}
    </ol>
  );
}
