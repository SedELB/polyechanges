/**
 * Les mots d'un texte anglais, prêts pour la recherche par mots : sans accents ni mots vides, ramenés à une forme simple,
 * et avec les sigles de l'informatique écrits au long (« OS » vaut « operating systems »).
 */

/** Mots vides, et mots de catalogue qui ne disent rien du sujet (« course », « students », « introduction »). */
const VIDES = new Set(
  (
    'a an the of and or to in for with on by is are be been was were this that these those which who whom it its as at from into ' +
    'their they them there then than can could may might will would shall should must do does done have has had not no nor but if ' +
    'such also other others another between through via using use used uses how what when where why while both each any all some ' +
    'more most many much various several different within about over under after before during per etc eg ie one two three ' +
    'we you your our us he she his her ' +
    'course courses student students lecture lectures class classes topic topics include includes including included cover covers ' +
    'covered introduction introduce introduced introduces introductory basic basics concept concepts fundamental fundamentals ' +
    'learn learning-outcomes understand understanding knowledge able ability skills main general overview study studied studies ' +
    'provide provides provided given give gives aim aims objective objectives goal goals semester week weeks hour hours credit ' +
    'credits exam exams examination homework grading assignment assignments prerequisite prerequisites teaching taught'
  ).split(/\s+/),
);

/** Sigles et abréviations, écrits au long. Seulement ceux qui n'ont qu'un sens dans un catalogue de génie. */
const SIGLES: Readonly<Record<string, string>> = {
  ai: 'artificial intelligence',
  ml: 'machine learning',
  nlp: 'natural language processing',
  oop: 'object oriented programming',
  ood: 'object oriented design',
  os: 'operating system',
  dbms: 'database management system',
  rdbms: 'relational database management system',
  hci: 'human computer interaction',
  gui: 'graphical user interface',
  ui: 'user interface',
  ux: 'user experience',
  cnn: 'convolutional neural network',
  rnn: 'recurrent neural network',
  dnn: 'deep neural network',
  gan: 'generative adversarial network',
  mdp: 'markov decision process',
  rl: 'reinforcement learning',
  svm: 'support vector machine',
  pca: 'principal component analysis',
  fem: 'finite element method',
  pde: 'partial differential equation',
  ode: 'ordinary differential equation',
  svd: 'singular value decomposition',
  lp: 'linear programming',
  ip: 'internet protocol',
  dsp: 'digital signal processing',
  fsm: 'finite state machine',
  hvac: 'heating ventilation air conditioning',
  lca: 'life cycle assessment',
  iot: 'internet of things',
  vr: 'virtual reality',
  ar: 'augmented reality',
  xr: 'extended reality',
  anova: 'analysis of variance',
  doe: 'design of experiments',
  ci: 'continuous integration',
  uml: 'unified modeling language',
  api: 'application programming interface',
  ids: 'intrusion detection system',
};

/** Forme simple d'un mot : pluriels, puis « -ing » et « -ed », puis « -isation » et « -ization » confondues. */
export function racine(mot: string): string {
  let m = mot;
  if (m.length <= 3 || /\d/.test(m)) return m;
  m = m.replace(/isation(s?)$/, 'ization$1').replace(/(?<=[a-z]{3})ise(s|d|r)?$/, 'ize$1').replace(/our$/, 'or');
  if (/[^aeiou]ies$/.test(m)) m = `${m.slice(0, -3)}y`;
  else if (/(ss|x|ch|sh|z)es$/.test(m)) m = m.slice(0, -2);
  else if (/[^sui]s$/.test(m)) m = m.slice(0, -1);
  if (m.length > 6 && m.endsWith('ing')) m = m.slice(0, -3);
  else if (m.length > 5 && m.endsWith('ed')) m = m.slice(0, -2);
  if (m.length > 4 && /([bdfglmnprt])\1$/.test(m)) m = m.slice(0, -1);
  if (m.length > 4 && m.endsWith('e')) m = m.slice(0, -1);
  return m;
}

/** « C++ », « C# » et « .NET » sont des mots ; un nombre seul n'en est pas un. */
const MOT = /\.net\b|[a-z][a-z0-9]*(?:\+\+|#)?/g;

export function mots(texte: string): string[] {
  const net = texte.normalize('NFKD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');
  const sortie: string[] = [];
  for (const [brut] of net.toLowerCase().matchAll(MOT)) {
    if (VIDES.has(brut)) continue;
    const long = Object.hasOwn(SIGLES, brut) ? SIGLES[brut] : undefined;
    if (long) sortie.push(...long.split(' ').filter((m) => !VIDES.has(m)).map(racine));
    // Une lettre seule n'est gardée que pour les langages (« C », « R »), écrits en majuscule : trop rare pour en tenir compte ici.
    else if (brut.length > 1) sortie.push(racine(brut));
  }
  return sortie;
}
