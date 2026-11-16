import type { Level } from '../../../shared/types';
import { LEVEL_LABEL } from '../logic/format';

export interface LevelBadgeProps {
  /** Niveau calculé d’une correspondance. */
  level: Level;
}

/** Pastille du niveau d’une correspondance : « élevée », « moyenne » ou « faible », avec sa couleur. */
export function LevelBadge({ level }: LevelBadgeProps) {
  return (
    <span className="badge badge--level" data-level={level}>
      {LEVEL_LABEL[level]}
    </span>
  );
}
