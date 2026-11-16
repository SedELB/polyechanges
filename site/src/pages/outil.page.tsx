import { Stepper } from '../components/Stepper';
import { CoursePicker } from '../screens/CoursePicker';
import { MyChoices } from '../screens/MyChoices';
import { Results } from '../screens/Results';
import { WorldMap } from '../screens/WorldMap';
import type { Step } from '../state';
import { useToolState } from '../toolState';
import type { DataPageProps, PageDefinition } from './types';

const STEPS: readonly Step[] = ['pays', 'cours', 'resultats', 'choix'];
const STEP_LABELS = ['Destination', 'Cours', 'Universités', 'Mes choix'] as const;

/** L’outil en quatre étapes : pays, cours, universités, mes choix. Son état vit au-dessus des pages (toolState). */
function OutilPage({ data, today }: DataPageProps) {
  const { state, dispatch, choices, choiceError, toggleChoice } = useToolState();

  return (
    <div className="page stack tool">
      <Stepper label="Étapes" steps={STEP_LABELS} current={STEPS.indexOf(state.step)} />
      {state.step === 'pays' && (
        <>
          <h1 className="question">Où voulez-vous aller ?</h1>
          <WorldMap universities={data.universities} onSelect={(countryCode) => dispatch({ type: 'chooseCountry', countryCode })} />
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
          />
        </>
      )}
      {state.step === 'choix' && (
        <>
          <button type="button" className="btn btn--ghost btn--back" onClick={() => dispatch({ type: 'goto', step: 'resultats' })}>
            Retour
          </button>
          <MyChoices
            data={data}
            ids={choices}
            term={state.term}
            selectedSigles={state.selectedSigles}
            onRemove={toggleChoice}
            onBack={() => dispatch({ type: 'goto', step: 'resultats' })}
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
