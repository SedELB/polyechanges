/** Les sujets d'une liste de cours, dans l'ordre où ils s'affichent. */
export const SUJETS = [
  'Informatique et IA',
  'Électrique et électronique',
  'Mathématiques',
  'Génie et matériaux',
  'Physique et chimie',
  'Vie et santé',
  'Environnement',
  'Gestion et économie',
  'Design, arts et culture',
  'Langues, droit et société',
  'Autres',
] as const;
export type Sujet = (typeof SUJETS)[number];

/** Le premier motif qui reconnaît le département l'emporte : les plus précis d'abord (« Civil » avant « Computer-Aided »). */
const MOTIFS: readonly [RegExp, Sujet][] = [
  [/\blaws?\b|legal/i, 'Langues, droit et société'],
  [/information management/i, 'Informatique et IA'],
  [
    /economics|accounting|business|financ|\bmba\b|patent|intellectual property|k-school|(technology|innovation|industrial) management|institute of management|college of management|management undergraduate|research and development/i,
    'Gestion et économie',
  ],
  [/bio|life ?science|medic|health|pharm|nurs|veterin|brain|plant|therapy|toxic|physiolog|food|animal|agr[oi]|horticult|entomolog|forest|fisher|clinical|stem cell/i, 'Vie et santé'],
  [/drama|music|architect|culture technology|building|(industrial|^) ?design|illumination/i, 'Design, arts et culture'],
  [
    /humanit|literature|language|linguist|history|philosoph|sociolog|social|politic|anthropolog|psycholog|education|international studies|liberal arts|journalism|media & comm|translation|library|policy|academic writing|public affairs|national develop|future strategy/i,
    'Langues, droit et société',
  ],
  [/civil/i, 'Génie et matériaux'],
  [/electr|semiconductor|communication engineering|photonic|circuit/i, 'Électrique et électronique'],
  [/comput|informatics|information|artificial intel|\bA[IX]\b|data science|networking|metaverse|smart security|\bIT\b|intelligent engineering/i, 'Informatique et IA'],
  [/math|statistic|theoretical sciences/i, 'Mathématiques'],
  [/environment|climate|ocean|geo|atmospher|sustainab|green/i, 'Environnement'],
  [/engineer|\beng\b|mechanic|aerospace|mobility|manufactur|energy|battery|automation|ferrous|material|space|capstone/i, 'Génie et matériaux'],
  [/physics|chemi|quantum|astro|nano|college of science|applied science/i, 'Physique et chimie'],
];

/** Le sujet d'un département, d'après son nom publié ; « Autres » quand il n'en dit rien. */
export const sujetDe = (departement: string | null): Sujet => (departement && MOTIFS.find(([m]) => m.test(departement))?.[1]) || 'Autres';
