/**
 * Apprend le moteur d'appariement et le mesure contre la méthode d'avant : `data/appariement/modele.json` et `BANC.md`.
 * À relancer après de nouvelles relectures ou de nouveaux cours. Rien n'est téléchargé.
 *
 * Usage : npm run banc
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { seuilsParNotion } from '../../criterion/content.js';
import { RELECTURE } from '../../mvp/config.js';
import { lireRelecture } from '../../mvp/partenaires/relecture.js';
import { categorie, confiance, LIBELLES_CATEGORIES, TEXTE_MINIMUM, type Categorie, type Confiance } from '../analyse.js';
import { calibration, ecartBootstrap, fusionDeRangs, qualite, RANGS, rappels, seuils, type Intervalle, type Qualite } from '../banc.js';
import { noterCorpus } from '../corpus.js';
import { exemples, type Exemple } from '../exemples.js';
import { auc, fiabilite, kappaPondere, moyenne, precisionMoyenne } from '../mesures.js';
import { entrainer, modelesParPli, plisParGroupe, probabilite, validationCroisee, type Modele } from '../modele.js';
import { MODELE, SIGNAUX_NOTION, type Moteur } from '../moteur.js';
import { LIBELLES_SIGNAUX, SIGNAUX, signauxDe, type Signal } from '../signaux.js';
import { lireVerite } from '../verite.js';

const RAPPORT = 'data/appariement/BANC.md';
const AVEUGLE = 'data/appariement/lecture-aveugle.json';
const PLIS = 5;
const debut = Date.now();
const chrono: [string, number][] = [];
let derniere = debut;
const etape = (nom: string): void => {
  const t = Date.now();
  chrono.push([nom, t - derniere]);
  console.log(`${nom} : ${((t - derniere) / 1000).toFixed(1)} s`);
  derniere = t;
};

const c = await noterCorpus();
const { tableau: t, ressemblances: r, poly, hotes } = c;
etape('Corpus et signaux de toutes les paires');

const { lus, perdus } = exemples(lireRelecture(RELECTURE), poly.map((p) => p.sigle), hotes, c.page);
const universites = hotes.map((h) => h.universite);
const x = lus.map((e) => signauxDe(t, e.p, e.h));
const y = lus.map((e) => e.bonne);
const parUniversite = lus.map((e) => universites[e.h]);
const parCours = lus.map((e) => poly[e.p].sigle);
const noms = [...SIGNAUX];

// La méthode d'avant : le % du critère gelé, avec ses seuils de notions presque synonymes.
const { detectThreshold, nearSynonyms } = c.critere.params;
const seuilsGeles = poly.flatMap((_, p) => seuilsParNotion(r.vecteursNotions.slice(r.debut[p], r.debut[p + 1]), detectThreshold, nearSynonyms));
const pourcentages = new Float32Array(poly.length * hotes.length);
poly.forEach((_, p) => {
  const n = r.debut[p + 1] - r.debut[p];
  for (let h = 0; h < hotes.length; h++) {
    let trouvees = 0;
    for (let k = r.debut[p]; k < r.debut[p + 1]; k++) if (r.atteint(k, h, seuilsGeles[k])) trouvees++;
    pourcentages[p * hotes.length + h] = trouvees / n;
  }
});
const avant = (p: number, h: number): number => pourcentages[p * hotes.length + h];

// Un modèle par pli : chaque université n'est notée que par un modèle qui n'a lu aucune de ses paires.
const pli = plisParGroupe(parUniversite, PLIS);
const modeles = modelesParPli(noms, x, y, pli, PLIS);
const pliDe = new Map(parUniversite.map((u, i) => [u, pli[i]]));
const prevue = (p: number, h: number): number => probabilite(modeles[pliDe.get(universites[h]) ?? 0], signauxDe(t, p, h));
const prob = lus.map((e) => prevue(e.p, e.h));
const probCours = validationCroisee(noms, x, y, parCours, PLIS);
etape('Validation croisée');

const doubles = lus.filter((e) => e.avis.length === 2);
const accord = moyenne(doubles.map((e) => Number(e.avis[0] >= 2 === e.avis[1] >= 2)));
const kappa = kappaPondere(doubles.map((e) => e.avis[0]), doubles.map((e) => e.avis[1]), 4);
const s = seuils(y, prob, accord);

const verite = lireVerite(poly, r.debut, hotes);
const xn = verite.map((v) => [t.notionsSens[v.notion * hotes.length + v.h], t.notionsMots[v.notion * hotes.length + v.h]]);
const paires = verite.map((v) => v.paire);
const PLIS_NOTIONS = 11;
const apprendreNotion = (minimum: number): { modele: Modele; p: number[] } => {
  const yn = verite.map((v) => Number(v.note >= minimum));
  return { modele: entrainer(SIGNAUX_NOTION, xn, yn), p: validationCroisee(SIGNAUX_NOTION, xn, yn, paires, PLIS_NOTIONS) };
};
const [ecrite, evoquee] = [apprendreNotion(2), apprendreNotion(1)];

const arrondir = (m: Modele): Modele => {
  const a = (v: number): number => Number(v.toPrecision(8));
  return { signaux: m.signaux, moyennes: m.moyennes.map(a), ecarts: m.ecarts.map(a), poids: m.poids.map(a), biais: a(m.biais) };
};
const seuil3 = (v: number): number => Math.round(v * 1000) / 1000;
const moteur: Moteur = {
  methode:
    'Écrit par npm run banc. Régressions logistiques apprises sur des avis d’intelligences artificielles (data/mvp/relecture-LOG.json) et sur des notions étiquetées à la main ; aucune décision de Poly n’y entre. Mesures : BANC.md.',
  entraineLe: new Date().toISOString().slice(0, 10),
  corpus: { poly: poly.length, hotes: hotes.length, paires: lus.length, bonnes: y.reduce((n, v) => n + v, 0) },
  pertinence: arrondir(entrainer(noms, x, y)),
  seuils: { forte: seuil3(s.forte), probable: s.probable, possible: seuil3(s.possible) },
  notions: { ecrite: arrondir(ecrite.modele), evoquee: arrondir(evoquee.modele) },
};
mkdirSync(dirname(MODELE), { recursive: true });
writeFileSync(MODELE, `${JSON.stringify(moteur, null, 1)}\n`);
etape('Modèle final');

// ---------------------------------------------------------------- rapport
const f = (v: number, d = 3): string => (Number.isNaN(v) ? '–' : v.toFixed(d).replace('.', ','));
const pc = (v: number, d = 1): string => (Number.isNaN(v) ? '–' : `${(v * 100).toFixed(d).replace('.', ',')} %`);
const ic = (i: Intervalle): string => `${i.median >= 0 ? '+' : ''}${f(i.median)} [${f(i.bas)} ; ${f(i.haut)}]`;
const l: string[] = [];
const tableauMd = (tetes: string[], lignes: string[][]): void => {
  l.push('', `| ${tetes.join(' | ')} |`, `| ${tetes.map((_, i) => (i === 0 ? '---' : '---:')).join(' | ')} |`, ...lignes.map((x) => `| ${x.join(' | ')} |`), '');
};
const ligneQualite = (nom: string, q: Qualite): string[] => [nom, f(q.auc), f(q.ap), f(q.p1), f(q.mrr), f(q.ndcg5), f(q.map), f(q.aucElevee)];

const j = (n: Signal): number => SIGNAUX.indexOf(n);
const seul = (n: Signal) => (p: number, h: number): number => signauxDe(t, p, h)[j(n)];
const parU = new Map<string, number[]>();
universites.forEach((u, h) => parU.set(u, [...(parU.get(u) ?? []), h]));
const rrfGardes = new Map<string, Map<number, number>>();
const rrf = (p: number, h: number): number => {
  const cle = `${p}|${universites[h]}`;
  if (!rrfGardes.has(cle)) rrfGardes.set(cle, fusionDeRangs((['mots', 'sujet', 'notionsSens'] as const).map((n) => (q: number) => seul(n)(p, q)), parU.get(universites[h])!));
  return rrfGardes.get(cle)!.get(h)!;
};
const methodes: [string, (p: number, h: number) => number][] = [
  ['**Avant** : % du critère v2', avant],
  ['BM25 seul', seul('mots')],
  ['Cours entiers seuls (MiniLM)', seul('sujet')],
  ['BM25 + sens, fusion de rangs (RRF)', rrf],
  ['**Moteur** (universités jamais vues)', prevue],
];

l.push('# Banc d’essai du moteur d’appariement', '');
l.push('Écrit par `npm run banc`, jamais à la main. La « bonne réponse » est l’avis de juges IA qui ont lu les deux descriptions');
l.push('(`data/mvp/relecture-LOG.json`, le plus sévère des deux). **Aucune décision de Poly n’est connue** : ces mesures disent si le');
l.push('moteur prévoit ces juges, pas si Poly accepterait le cours.', '');
l.push(`- ${poly.length} cours de Poly, ${hotes.length} cours de ${parU.size} universités : ${(poly.length * hotes.length).toLocaleString('fr-CA')} paires notées.`);
l.push(`- ${lus.length} paires lues, dont ${moteur.corpus.bonnes} bonnes (équivalence élevée ou moyenne) ; ${perdus} autres écartées : un des deux cours n’est plus comparé, ou son texte a changé.`);
l.push(`- Deux juges sur ${doubles.length} paires : d’accord sur « équivalent ou non » ${pc(accord)} du temps (kappa pondéré ${f(kappa, 2)}). C’est le plafond.`);
l.push(`- Chaque université est notée par un modèle qui n’a lu aucune de ses paires (${PLIS} plis).`);

l.push('', '## Avant et après', '');
l.push('Classement des paires lues. AP : précision moyenne ; P@1, MRR, NDCG, MAP : par cours de Poly et par université, quand il existe une bonne paire.');
const qAvant = qualite(lus, lus.map((e) => avant(e.p, e.h)), universites);
tableauMd(
  ['Méthode', 'AUC', 'AP', 'P@1', 'MRR', 'NDCG@5', 'MAP', 'Élevée ou moyenne ? (AUC)'],
  [...methodes.map(([nom, note]) => ligneQualite(nom, nom.startsWith('**Avant') ? qAvant : qualite(lus, lus.map((e) => note(e.p, e.h)), universites))), ligneQualite('**Moteur** (cours de Poly jamais vus)', qualite(lus, probCours, universites))],
);
const notesAvant = lus.map((e) => avant(e.p, e.h));
const ecartDe = (mesure: (y: number[], s: number[]) => number): Intervalle =>
  ecartBootstrap(parUniversite, (ids) => mesure(ids.map((i) => y[i]), ids.map((i) => prob[i])) - mesure(ids.map((i) => y[i]), ids.map((i) => notesAvant[i])));
l.push(`Gain du moteur sur la méthode d’avant, intervalle à 95 % (tirage d’universités entières) : AUC ${ic(ecartDe(auc))}, AP ${ic(ecartDe(precisionMoyenne))}.`);
etape('Avant et après');

l.push('', '## Retrouver les bons cours', '');
l.push('Rappel parmi **tous** les cours de l’université, lus ou non : part des bonnes paires connues dans les k premiers. Un cours');
l.push('jamais lu mieux classé compte comme une erreur : c’est un minimum. Les paires lues ayant été choisies en partie avec la');
l.push('méthode d’avant, ce tableau la favorise.');
tableauMd(['Méthode', ...RANGS.map((k) => `R@${k}`)], methodes.map(([nom, note]) => [nom, ...rappels(lus, note, universites).map((v) => f(v))]));
etape('Rappel');

l.push('## Ce que chaque signal apporte', '');
l.push('Le moteur, sans un signal à la fois.');
const sansSignal = SIGNAUX.map((n) => {
  const garde = noms.filter((m) => m !== n);
  const p = validationCroisee(garde, x.map((v) => garde.map((m) => v[j(m as Signal)])), y, parUniversite, PLIS);
  return { n, auc: auc(y, p), ap: precisionMoyenne(y, p) };
});
const [a0, ap0] = [auc(y, prob), precisionMoyenne(y, prob)];
tableauMd(
  ['Signal retiré', 'Poids', 'AUC', 'AP', 'AP perdue'],
  [['(aucun)', '', f(a0, 4), f(ap0, 4), ''], ...sansSignal.map((v) => [LIBELLES_SIGNAUX[v.n], f(moteur.pertinence.poids[j(v.n)], 2), f(v.auc, 4), f(v.ap, 4), f(ap0 - v.ap, 4)])],
);
etape('Ablations');

const cal = calibration(y, prob);
l.push('## La probabilité dit-elle vrai ?', '');
l.push(`Brier ${f(cal.brier, 4)} ; erreur de calibration ${f(cal.ece, 4)}. Une paire annoncée à 70 % doit être bonne 7 fois sur 10.`);
tableauMd(['Annoncée', 'Paires', 'Moyenne annoncée', 'Bonnes'], fiabilite(y, prob).map((q) => [`${pc(q.de, 0)} à ${pc(q.a, 0)}`, String(q.n), pc(q.annoncee), pc(q.observee)]));

// Les paires lues ont été choisies avec la méthode d'avant : celles-ci, tirées selon le moteur, le vérifient ailleurs.
const aveugle = (JSON.parse(readFileSync(AVEUGLE, 'utf8')) as { paires: { sigle: string; universite: string; cours: string; bonne: boolean }[] }).paires;
const rangSigle = new Map(poly.map((p, i) => [p.sigle, i]));
const rangHote = new Map(hotes.map((h, i) => [`${h.universite} ${h.id}`, i]));
const lueParJuge = new Set(lus.map((e) => e.p * hotes.length + e.h));
const horsBassin = aveugle.flatMap(({ sigle, universite, cours, bonne }) => {
  const [p, h] = [rangSigle.get(sigle), rangHote.get(`${universite} ${cours}`)];
  if (p === undefined || h === undefined || lueParJuge.has(p * hotes.length + h)) return [];
  return [{ p: probabilite(moteur.pertinence, signauxDe(t, p, h)), bonne: Number(bonne) }];
});
const BANDES = [[0.5, 1.01], [0.3, 0.5], [0.1, 0.3], [0.02, 0.1], [0, 0.02]] as const;
const nonLues = BANDES.map(() => 0);
for (let p = 0; p < poly.length; p++) {
  for (let h = 0; h < hotes.length; h++) {
    if (lueParJuge.has(p * hotes.length + h)) continue;
    const v = probabilite(moteur.pertinence, signauxDe(t, p, h));
    nonLues[BANDES.findIndex(([a]) => v >= a)]++;
  }
}
l.push(`Hors des paires déjà lues : ${horsBassin.length} paires qu’aucun juge n’avait vues, lues ensuite à l’aveugle par une seule IA (\`${AVEUGLE.split('/').pop()}\`).`);
tableauMd(
  ['Annoncée', 'Paires jamais lues', 'Lues ici', 'Moyenne annoncée', 'Bonnes'],
  BANDES.map(([a, b], i) => {
    const siennes = horsBassin.filter((v) => v.p >= a && v.p < b);
    return [`${pc(a, 0)} à ${pc(Math.min(b, 1), 0)}`, String(nonLues[i]), String(siennes.length), pc(moyenne(siennes.map((v) => v.p))), pc(moyenne(siennes.map((v) => v.bonne)))];
  }),
);
etape('Hors des paires lues');

const total = y.reduce((n, v) => n + v, 0);
const auDessus = (v: number): string[] => {
  const ids = prob.flatMap((p, i) => (p >= v ? [i] : []));
  const b = ids.filter((i) => y[i]).length;
  return [String(ids.length), pc(b / ids.length), pc(b / total)];
};
l.push('## Seuils et catégories', '');
l.push('Tirés des paires, pas choisis à l’œil : « forte » commence où le moteur se trompe aussi peu qu’un juge face à l’autre,');
l.push('« probable » à une chance sur deux, « possible » garde 95 % des bonnes paires.');
tableauMd(['Seuil', 'Probabilité', 'Paires au-dessus', 'Bonnes', 'Part de toutes les bonnes'], [['Forte', f(s.forte), ...auDessus(s.forte)], ['Probable', f(s.probable), ...auDessus(s.probable)], ['Possible', f(s.possible), ...auDessus(s.possible)]]);
const longueur = (e: Exemple): number => hotes[e.h].textes.description.length + (hotes[e.h].textes.plan ?? '').length;
const sansAvis = lus.map((e, i) => categorie({ probabilite: prob[i], obstacles: [], longueur: longueur(e), avis: [] }, moteur.seuils));
l.push('Catégories données sans connaître l’avis des juges, et ce que les juges en ont dit :');
tableauMd(
  ['Catégorie', 'Paires', 'Bonnes', 'dont élevées'],
  (['forte', 'probable', 'partielle', 'faible', 'information-insuffisante'] as Categorie[]).map((k) => {
    const ids = lus.filter((_, i) => sansAvis[i] === k);
    return [LIBELLES_CATEGORIES[k], String(ids.length), pc(moyenne(ids.map((e) => e.bonne))), pc(moyenne(ids.map((e) => Number(e.gain === 3))))];
  }),
);
const courts = lus.filter((e) => longueur(e) < TEXTE_MINIMUM);
l.push(`Textes de moins de ${TEXTE_MINIMUM} caractères : ${courts.length} paires, ${courts.filter((e) => e.bonne).length} bonnes (${pc(moyenne(courts.map((e) => e.bonne)))}, contre ${pc(moyenne(lus.filter((e) => longueur(e) >= TEXTE_MINIMUM).map((e) => e.bonne)))} ailleurs) : on n’y conclut pas.`, '');

l.push('## La confiance', '');
l.push('Mesurée sur les paires lues par deux juges : après le premier avis, le second dit-il la même chose (équivalent ou non) ?');
const niveauDe = (e: Exemple, i: number): Confiance => confiance({ probabilite: prob[i], longueur: longueur(e), avis: [e.avis[0]] }, moteur.seuils);
tableauMd(
  ['Premier juge et moteur', 'Paires', 'Second juge du même avis'],
  (['moyenne', 'basse'] as const).map((k) => {
    const ids = lus.flatMap((e, i) => (e.avis.length === 2 && niveauDe(e, i) === k ? [e] : []));
    return [k === 'moyenne' ? 'D’accord : confiance moyenne' : 'En désaccord, ou texte trop court : confiance basse', String(ids.length), pc(moyenne(ids.map((e) => Number(e.avis[0] >= 2 === e.avis[1] >= 2))))];
  }),
);
const experts = lus.filter((e, i) => categorie({ probabilite: prob[i], obstacles: [], longueur: longueur(e), avis: e.avis }, moteur.seuils) === 'avis-expert');
l.push(`${experts.length} paires (${pc(experts.length / lus.length)}) opposent les juges entre eux, ou les juges au moteur : à faire lire par une personne d’abord.`, '');

l.push('## Ordre à avis égal', '');
l.push('Le site range les cours par avis. À avis retenu égal, le cours que l’autre juge a trouvé meilleur devrait passer devant.');
tableauMd(
  ['Avis retenu', 'Paires', 'AUC du %', 'AUC du moteur'],
  ([[2, 'Moyenne'], [1, 'Faible']] as const).map(([g, nom]) => {
    const ids = lus.flatMap((e, i) => (e.avis.length === 2 && e.gain === g ? [i] : []));
    const mieux = ids.map((i) => Number(Math.max(...lus[i].avis) > g));
    return [nom, String(ids.length), f(auc(mieux, ids.map((i) => notesAvant[i]))), f(auc(mieux, ids.map((i) => prob[i])))];
  }),
);

// Le même cours de Poly, le même avis retenu, et un autre juge qui préfère un des deux : la note le met-elle devant ?
const duels = lus.flatMap((e, i) => (e.avis.length === 2 && (e.gain === 2 || e.gain === 1) ? [{ i, e, haut: Math.max(...e.avis) }] : []));
const devant = (a: number, b: number): number => (a > b ? 1 : a === b ? 0.5 : 0);
const lignesDuels = ([[2, 'Moyenne'], [1, 'Faible']] as const).flatMap(([g, nom]) =>
  ([[true, 'dans une même université'], [false, 'entre deux universités']] as const).map(([meme, ou]) => {
    let n = 0;
    let avec = 0;
    let sans = 0;
    const duMemeAvis = duels.filter((d) => d.e.gain === g);
    for (const p of new Set(duMemeAvis.map((d) => d.e.p))) {
      const liste = duMemeAvis.filter((d) => d.e.p === p);
      for (const bon of liste) {
        for (const autre of liste) {
          if (bon.haut <= autre.haut || (universites[bon.e.h] === universites[autre.e.h]) !== meme) continue;
          n++;
          sans += devant(notesAvant[bon.i], notesAvant[autre.i]);
          avec += devant(prob[bon.i], prob[autre.i]);
        }
      }
    }
    return [`${nom}, ${ou}`, String(n), pc(sans / n), pc(avec / n)];
  }),
);
l.push('Pour un même cours de Poly, deux cours de même avis que l’autre juge départage : part mise dans le bon ordre.');
tableauMd(['Avis retenu', 'Duels', 'Par le %', 'Par le moteur'], lignesDuels);
l.push('Le site suit le moteur dans une même université, et garde le % pour ranger les universités entre elles.', '');

l.push('## Par langue, région et longueur de texte', '');
l.push('Le moteur est-il aussi bon partout ? (Universités jamais vues.)');
const LANGUES: Record<string, string> = { en: 'anglais', fr: 'français', ko: 'coréen', zh: 'chinois', autre: 'autre langue' };
const tranches: [string, (e: Exemple) => boolean][] = [
  ...Object.entries(LANGUES).map(([k, nom]): [string, (e: Exemple) => boolean] => [`Description en ${nom}`, (e) => hotes[e.h].langueDescription === k]),
  ['Asie', (e) => /-(cn|hk|in|jp|kr|my|sg|th|tw|vn)$/.test(universites[e.h])],
  ['Europe', (e) => !/-(cn|hk|in|jp|kr|my|sg|th|tw|vn)$/.test(universites[e.h])],
  ['Moins de 300 caractères', (e) => longueur(e) < 300],
  ['300 à 800', (e) => longueur(e) >= 300 && longueur(e) < 800],
  ['Plus de 800', (e) => longueur(e) >= 800],
  ['Paires tirées au hasard (témoins)', (e) => e.temoin],
];
tableauMd(
  ['Tranche', 'Paires', 'Bonnes', 'AUC avant', 'AUC moteur', 'AP avant', 'AP moteur', 'Annoncé − observé'],
  tranches.map(([nom, garde]) => {
    const ids = lus.flatMap((e, i) => (garde(e) ? [i] : []));
    const yy = ids.map((i) => y[i]);
    const [a, b] = [ids.map((i) => notesAvant[i]), ids.map((i) => prob[i])];
    const n = yy.reduce((q, v) => q + v, 0);
    const assez = n >= 10;
    return [nom, String(ids.length), String(n), assez ? f(auc(yy, a)) : '–', assez ? f(auc(yy, b)) : '–', assez ? f(precisionMoyenne(yy, a)) : '–', assez ? f(precisionMoyenne(yy, b)) : '–', pc(moyenne(b) - moyenne(yy))];
  }),
);
l.push('« – » : moins de dix bonnes paires, trop peu pour mesurer.', '');

l.push('## Repérer une notion', '');
const veritePaires = new Set(paires).size;
l.push(`${verite.length} notions de ${veritePaires} paires, étiquetées par une IA qui ne voyait ni ressemblance ni avis (\`notions-verite.json\`).`);
const gele = verite.map((v) => r.atteint(v.notion, v.h, seuilsGeles[v.notion]));
const etats = verite.map((_, i) => (ecrite.p[i] >= 0.5 ? 2 : evoquee.p[i] >= 0.5 ? 1 : 0));
const prf = (nom: string, dit: boolean[], vrai: boolean[]): string[] => {
  const justes = dit.filter((d, i) => d && vrai[i]).length;
  const [n, m] = [dit.filter(Boolean).length, vrai.filter(Boolean).length];
  return [nom, String(n), pc(justes / n), pc(justes / m), f((2 * justes) / (n + m), 2)];
};
const [vraiEcrite, vraiEvoquee] = [verite.map((v) => v.note === 2), verite.map((v) => v.note >= 1)];
tableauMd(
  ['Règle', 'Repérées', 'Précision', 'Rappel', 'F1'],
  [
    prf('Avant : « couverte » = écrite', gele, vraiEcrite),
    prf('Moteur : écrite', etats.map((e) => e === 2), vraiEcrite),
    prf('Avant : « couverte » = écrite ou évoquée', gele, vraiEvoquee),
    prf('Moteur : écrite ou évoquée', etats.map((e) => e >= 1), vraiEvoquee),
  ],
);
const notes = verite.map((v) => v.note);
l.push(`Accord avec l’étiquette à trois états (kappa pondéré) : ${f(kappaPondere(notes, etats, 3), 2)}, contre ${f(kappaPondere(notes, gele.map((g) => (g ? 2 : 0)), 3), 2)} avant.`, '');

l.push('## Plus grandes erreurs', '');
l.push('Où regarder d’abord : ce que le moteur croit bon et que les juges refusent, puis l’inverse.');
const pire = (bonneOuNon: 0 | 1): number[] => lus.flatMap((e, i) => (e.bonne === bonneOuNon ? [i] : [])).sort((a, b) => (bonneOuNon ? prob[a] - prob[b] : prob[b] - prob[a])).slice(0, 10);
const AVIS = ['pas équivalent', 'faible', 'moyenne', 'élevée'];
tableauMd(
  ['Cours de Poly', 'Université', 'Cours', 'Moteur', 'Juges'],
  [...pire(0), ...pire(1)].map((i) => {
    const e = lus[i];
    return [poly[e.p].sigle, universites[e.h], `${hotes[e.h].id} ${hotes[e.h].titre}`.replace(/\|/g, '/').slice(0, 70), pc(prob[i], 0), e.avis.map((v) => AVIS[v]).join(', ')];
  }),
);
etape('Tranches et erreurs');

l.push('## Temps de calcul', '');
l.push(`Sur la machine qui a écrit ce rapport, vecteurs déjà gardés dans \`data/raw/vecteurs\` ; ${((Date.now() - debut) / 1000).toFixed(0)} s en tout. Aucun appel payant.`);
tableauMd(['Étape', 'Secondes'], chrono.map(([nom, ms]) => [nom, f(ms / 1000, 1)]));
writeFileSync(RAPPORT, `${l.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`);
console.log(`${MODELE} et ${RAPPORT} écrits : AUC ${f(qAvant.auc)} -> ${f(a0)}, AP ${f(qAvant.ap)} -> ${f(ap0)}`);
