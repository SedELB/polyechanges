import { Stepper } from '../components/Stepper';
import { CoursePicker } from '../screens/CoursePicker';
import { MyChoices } from '../screens/MyChoices';
import { Results } from '../screens/Results';
import { WorldMap } from '../screens/WorldMap';
import type { Step } from '../state';
import { useToolState } from '../toolState';
import { ShareLink } from './outil/ShareLink';
import { SharedLinkNotice } from './outil/SharedLinkNotice';
import { STEP_LABELS, STEPS } from './outil/steps';
import { useSharedLink } from './outil/useSharedLink';
import type { DataPageProps, PageDefinition } from './types';

/**
 * L’outil en quatre étapes : pays (ou tous les pays), cours, universités, mes choix. Son état vit au-dessus des pages (toolState).
 * Une adresse avec un lien de partage (`#/outil?pays=TW&cours=…`) rouvre la sélection qu’il porte.
 */
function OutilPage({ data, today, query }: DataPageProps) {
  const { state, dispatch, choices, choiceError, toggleChoice } = useToolState();
  const shared = useSharedLink(query, data);
  // Lien de l’étape affichée, vers le chemin de cette page (et non celui de la racine, qui l’affiche aussi).
  const share = (
    <ShareLink
      toolPath={page.path}
      selection={{ countryCode: state.countryCode, term: state.term, sigles: state.selectedSigles, choices, step: state.step }}
    />
  );
  // Mes choix rouvert sans pays par un lien : le retour mène à l’étape la plus avancée qui peut s’ouvrir.
  const backFromChoices: Step = state.countryCode === null ? 'pays' : state.selectedSigles.length > 0 ? 'resultats' : 'cours';

  return (
    <div className="page stack tool">
      <Stepper label="Étapes" steps={STEPS.map((step) => STEP_LABELS[step])} current={STEPS.indexOf(state.step)} />
      <SharedLinkNotice notice={shared.notice} onRestore={shared.restore} onDismiss={shared.dismiss} />
      {state.step === 'pays' && (
        <>
          <h1 className="question">Où voulez-vous aller ?</h1>
          <WorldMap
            universities={data.universities}
            withAllCountries
            onSelect={(countryCode) => dispatch({ type: 'chooseCountry', countryCode })}
          />
        </>
      )}
      {state.step === 'cours' && (
        <>
          <button type="button" className="btn btn--ghost btn--back" onClick={() => dispatch({ type: 'goto', step: 'pays' })}>
            Retour
          </button>
          <CoursePicker
            courses={data.polyCourses}
            selected={state.selectedSigles}
            onChange={(sigles) => dispatch({ type: 'setCourses', sigles })}
            onNext={() => dispatch({ type: 'goto', step: 'resultats' })}
          />
        </>
      )}
      {state.step === 'resultats' && state.countryCode && (
        <>
          <button type="button" className="btn btn--ghost btn--back" onClick={() => dispatch({ type: 'goto', step: 'cours' })}>
            Retour
          </button>
          <Results
            data={data}
            countryCode={state.countryCode}
            term={state.term}
            selectedSigles={state.selectedSigles}
            today={today}
            onTermChange={(term) => dispatch({ type: 'setTerm', term })}
            onOtherCountry={() => dispatch({ type: 'goto', step: 'pays' })}
            choices={choices}
            choiceError={choiceError}
            onToggleChoice={toggleChoice}
            onOpenChoices={() => dispatch({ type: 'goto', step: 'choix' })}
            share={share}
          />
        </>
      )}
      {state.step === 'choix' && (
        <>
          <button type="button" className="btn btn--ghost btn--back" onClick={() => dispatch({ type: 'goto', step: backFromChoices })}>
            Retour
          </button>
          <MyChoices
            // Universités reprises après un lien : Mes choix relit leurs cours ajoutés à la main.
            key={shared.restoredCount}
            data={data}
            ids={choices}
            term={state.term}
            selectedSigles={state.selectedSigles}
            onRemove={toggleChoice}
            onBack={() => dispatch({ type: 'goto', step: backFromChoices })}
            share={share}
          />
        </>
      )}
    </div>
  );
}

export const page: PageDefinition = {
  path: '/outil',
  title: 'Trouver mes équivalences',
  nav: { label: 'Équivalences', order: 20 },
  Component: OutilPage,
};
