import type { PageProps } from '../types';
import { Audiences } from './Audiences';
import { Destinations } from './Destinations';
import { FinalCta } from './FinalCta';
import { Hero } from './Hero';
import { HowItWorks } from './HowItWorks';
import { KeyFigures } from './KeyFigures';
import { useLateData } from './useLateData';
import { WhyTrust } from './WhyTrust';
import './accueil.css';

/**
 * Accueil : ce que fait Polyéchanges, un exemple réel, les chiffres des données, les étapes de l’outil, les raisons
 * de s’y fier, les publics, les destinations et un dernier appel à commencer. La page s’affiche sans attendre les
 * données (`needsData: false`) : le texte est là tout de suite, et ce qui vient des données garde sa place jusqu’à
 * leur arrivée. Si elles tardent trop (chargement lent ou échoué), l’exemple invite à recharger la page.
 */
export function AccueilPage({ data }: PageProps) {
  const late = useLateData(data !== null);
  return (
    <div className="accueil" data-late={late ? 'true' : undefined}>
      <Hero data={data} late={late} />
      <KeyFigures data={data} />
      <HowItWorks />
      <WhyTrust />
      <Audiences />
      <Destinations data={data} />
      <FinalCta />
    </div>
  );
}
