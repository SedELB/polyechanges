/**
 * Nettoyage des textes des plans de cours : caractères parasites, phrases vides, et surtout tout ce qui désigne une
 * personne (noms des professeurs et des assistants, courriels, téléphones, bureaux, liens de réunion). Les auteurs des
 * manuels restent : c'est une référence de livre.
 */
import type { Langue, NatureEvaluation } from './modele.js';

const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', middot: '·', bull: '•', hellip: '…', ndash: '–', mdash: '—' };
const SIGNES: [RegExp, string][] = [
  [/\r\n?|\u2028|\u2029|\u000b|\f/g, '\n'],
  [/&(#x?[\da-f]+|[a-z]+);/gi, ''],
  [/[\u200b-\u200f\u2060\ufeff\u00ad\ufffd]/g, ''],
  // Les puces des polices de Word tombent dans la zone privée d'Unicode.
  [/[\ue000-\uf8ff]/g, '•'],
  [/[\u00a0\u2000-\u200a\u202f\u3000\t]/g, ' '],
  // eslint-disable-next-line no-control-regex
  [/[\u0000-\u0009\u000e-\u001f\u007f-\u009f]/g, ' '],
];

function entite(tout: string, nom: string): string {
  if (nom.startsWith('#')) {
    const n = /^#x/i.test(nom) ? parseInt(nom.slice(2), 16) : Number(nom.slice(1));
    return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
  }
  return ENTITES[nom.toLowerCase()] ?? tout;
}

/** Le texte lisible : balises et entités retirées, espaces normales, jamais plus d'une ligne vide de suite. */
export function lisible(brut: unknown): string {
  let t = typeof brut === 'string' ? brut : brut === null || brut === undefined ? '' : String(brut);
  for (const [motif, remplace] of SIGNES) t = motif.source.startsWith('&') ? t.replace(motif, entite) : t.replace(motif, remplace);
  return t
    // Chiffres et lettres « pleine largeur » du chinois et du japonais : « １５回 », « ＡＩ », « ６０％ ».
    .replace(/[０-９Ａ-Ｚａ-ｚ％]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/<br\s*\/?>|<\/(?:p|div|li|tr|h\d)>/gi, '\n')
    .replace(/<\/?(?:p|div|span|b|i|u|strong|em|font|a|ul|ol|li|table|tbody|tr|td|th|h\d|img|sup|sub)\b[^<>]*>/gi, ' ')
    .normalize('NFC')
    .replace(/ {2,}/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const VIDE = /^(?:(?:無|无|なし|特に?な[しい]|特に無[しい]|無し|未定|無特殊要求|同上|指定なし|特にありません|not (?:applicable|specified|required)|(?:please )?(?:see|refer(?: to)?)(?: the)?(?: link| below| above)?|nothing(?: (?:special|in particular))?|no (?:prerequisites?|textbooks?))[\s.。]*|[\s.\-–—_*·•~/0]*|n\/?a\.?|none\.?|nil|null|nan|undefined|없음\.?|없습니다\.?|해당\s*(?:사항\s*)?없음\.?|무|tb[ad]\.?|to be (?:announced|determined|decided)\.?|추후\s*(?:공지|공고|안내|결정)[^\n]{0,20}|미정|test|내용\s*없음)$/i;
const RENVOI = /첨부|파일\s*참[조고]|강의\s*계획서\s*참[조고]|attach(?:ed|ment)|(?:see|refer(?: to)?|given in|check)\s+(?:the\s+)?(?:\w+\s+)?(?:syllabus|file|pdf|homepage|website|klms|lms)|syllabus\s+file|(?:e-?class|klms|lms|blackboard)\S*\s*(?:참[조고]|공지)|(?:see|refer(?: to)?|check(?: out)?|look at|visit)\s+(?:the\s+)?(?:following\s+)?(?:(?:course|class)\s+)?(?:web|home|announcement|syllabus)|^(?:tentative|full)?\s*(?:schedule|syllabus)\s*:?$|^[^\n]{0,12}(?:대외비|비공개|confidential)[^\n]{0,8}$/i;

/** Un champ sans contenu : vide, « N/A », « à venir », ou un simple renvoi à un fichier joint. */
export const sansContenu = (t: string): boolean => VIDE.test(t) || (t.length < 90 && RENVOI.test(t));

// --- Personnes ------------------------------------------------------------------------------------------------------

/** La marque laissée à la place d'un nom : la phrase reste lisible. */
export const NOM_RETIRE = '[nom]';

const COURRIEL = /[\w.+-]+\s*(?:@|\(at\)|\[at\]|＠)\s*[\w-]+(?:\s*(?:\.|\(dot\)|\[dot\])\s*[\w-]+)+|[\w.+-]+\s+at\s+[\w-]+\s+dot\s+[\w-]+(?:\s+dot\s+[\w-]+)*/gi;
const COURRIEL_COUPE = /[\w.+-]*@\s*(?:[\w-]+\.)*(?:ac\.(?:kr|jp|in|th)|edu(?:\.[a-z]{2})?|com|net|org|kr|jp|tw)\b/gi;
const TELEPHONE = /(?<![\d-])(?:(?:\+?82[\s).-]*|\(?0)\d{1,2}[\s).-]+\d{3,4}[\s.-]+\d{4}|\+(?:81|84|852|86|886|60|65|66|91)[\s().-]*\d[\d\s().-]{6,12}\d|\(?0\d{1,2}[)-]\s?\d{6,8})(?!\d)/g;
const POSTE = /(?:tel|phone|ext|내선|전화|구내|分機|電話|内線)\s*(?:번호)?\s*[.:)]*\s*(?:\d[\d\s().-]{2,16}\d)/gi;
const LIEN = /(?:https?:\/\/\s?|www\.)[^\s<>"'，、)\]]+/gi;
const LIGNE_PERSONNELLE =
  /^[\s\d.)(*•·○●■□▶▷◆◇※\-–—[\]<【]*(?:授課(?:教師|老師)|(?:任課|開課)?(?:教師|老師|教授)|助教|(?:教師)?(?:辦公室|研究室)(?:時間)?|信箱|電子郵件|聯絡(?:方式|電話|資訊)|電話|担当(?:教員|者)|教員名?|メール(?:アドレス)?|オフィス・?アワー|連絡先|居室|담당\s*교수|교수(?:\s*명|\s*정보|\s*소개|\s*연락처)?|강사|조교|연구실|교수실|사무실|면담\s*(?:시간|장소)?|상담\s*시간|이메일|메일|전화(?:\s*번호)?|연락처|휴대폰|핸드폰|e-?\s?mail|office(?:\s*(?:hours?|room|location))?|tel|phone|contact(?:\s*info(?:rmation)?)?|instructors?|lecturers?|professors?|coordinators?|tas?|teaching\s+assistants?|homepage|홈페이지|zoom|meeting\s*id|pass\s*(?:code|word)|비밀\s*번호|암호)\s*(?:\([^)\n]{0,30}\))?\s*[\]>】]?\s*[:：=].*$/gim;
// « … Zoom 회의에 귀하를 초대합니다 » nomme la personne qui invite ; « +82231439611,,89868336210# » est l'appel d'une réunion.
const REUNION =
  /^.*(?:zoom\.us|meet\.google|webex|open\.kakao|kakaotalk|카카오톡|카톡|회의\s*(?:id|번호|참가)|회의에\s*귀하를\s*초대|meeting\s*id|pass\s*code|inviting you to a (?:scheduled )?|ミーティングに招待|join zoom meeting|one tap mobile|dial by your location|한 번의 탭으로|위치에 따라 전화|\+\d{9,},,).*$/gim;
const TITRE_EN = /\b(?:Prof(?:essor|\.)?|Dr\.)\s+(?!Emerit|Assistant|Associate)(?:[A-Z][A-Za-z'’-]*\.?(?:\s+|(?=\W|$))){1,4}/g;
// Un nom coréen : une famille courante et deux syllabes, qui ne finissent pas comme un mot ordinaire (« 문제의 대표 », « 이론과 교수 »).
const TITRE_KO =
  /(?<![가-힣])[김이박최정강조윤장임한오서신권황안송류유홍전고문양손배백허남심노하곽성차주우구민진나지엄채원천방공모탁길추도석설마표명기][가-힣][가-힣](?<![을를의이가은는고한된할로와과들며서도만적별등및어민자론학생업습성식능력법])(?=\s*(?:(?:[A-Za-z&]{2,12}|[가-힣]{1,6}대(?:학교)?)\s+)?(?:(?:(?:부|조|명예|석좌|겸임)?교수|박사|강사|조교|상무|전무|팀장|팀리더|부서장|(?:부|이)?사장|본부장|실장|센터장|소장|원장|차장|변리사|변호사|대표이사|(?:수석|책임|선임)?연구원)(?:님|의|가|이|는|은|와|를|에게|께|,|\.|\)|\(|\s|$)|(?:대표|수석|책임)(?:님|\s*(?:[,()\n]|대면|$))|CTO|CEO))/g;
const PAS_UN_NOM = /^(?:전임직|지도하|정교수|부교수|조교수|공동지|전담할|우수한|유명한|초빙된|외부인)$/;

// Un invité n'est pas dans la liste des professeurs : « 講師：王小明（…） », « 担当：架空① », « 王小明助理教授 », « 架空先生 ».
const TITRE_HAN = '(?:(?:特聘|特任|助理|兼任|客座|榮譽|名誉|講座|准|副)*教授|博士|老師|醫師|律師|會計師|同學|(?:副)?總(?:經理|裁)|執行長|董事長|經理|協理|處長|主任|先生|女士|院長|所長|さん|氏|師)';
const FIN_HAN = '(?=[\\s()（）,，、。.:：;；①-⑳\\]】」]|$)';
const LETTRE_HAN = '[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}々]';
export const APRES_LABEL = new RegExp(
  `(?<=(?:講師|講者|主講人?|演講人|担当(?:教員|者)?|司会|発表者)\\s*[:：]\\s*)(?!学生|學生|各自|全員|教員|受講|未定|複数|グループ|各班|班|本)(?:\\p{Script=Han}{1,3} ${LETTRE_HAN}{1,4}?(?=[(（]|${TITRE_HAN}${FIN_HAN})|\\p{Script=Han}${LETTRE_HAN}{1,5}?(?=${TITRE_HAN}?${FIN_HAN}))`,
  'gu',
);
const FAMILLE_ZH = '[王李張陳劉林黃吳蔡楊許鄭謝郭洪曾邱廖賴周徐蘇葉莊呂江何蕭羅潘簡朱鍾彭游詹胡施沈余趙盧梁顏柯翁魏孫戴范宋鄧杜傅侯曹薛丁卓阮馬董溫唐藍蔣石紀姚馮歐湯黎姜汪尤鄒巫龔嚴韓袁童陸夏邵錢倪譚駱熊秦顧章]';
export const AVANT_TITRE_ZH = new RegExp(`(?<!\\p{Script=Han})${FAMILLE_ZH}\\p{Script=Han}{2}(?=\\s?${TITRE_HAN}${FIN_HAN})`, 'gu');
export const AVANT_SENSEI = /(?<!\p{Script=Han})(?!指導|担当|学校|大学|高校|専門|外部|学外|各|諸|他|両|同|教育|保健|教科|現職|若手|新任)[\p{Script=Han}々]{2,5}(?=先生(?![\p{Script=Han}]))/gu;

const echapper = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const lettres = (t: string): string => [...t.replace(/[^\p{L}]/gu, '')].map(echapper).join("[\\s'’-]?");

/** « Hong, Gildong/Kim, Cheolsu » ou « Cheolsu Kim,Young-Hee Lee » : un nom par personne. */
export function separerNoms(brut: string): string[] {
  return brut.split(/[/;\n]/).flatMap((n) => {
    const parts = n.split(',').map((p) => p.trim()).filter(Boolean);
    const unSeul = parts.length === 2 && /^[A-Za-z]/.test(parts[0]!) && parts.some((p) => !/\s/.test(p));
    return unSeul ? [parts.join(', ')] : parts;
  });
}

/** Toutes les façons d'écrire les noms publiés pour un cours : « Hong, Gildong », « Gil-dong Hong », « 홍길동 ». */
export function motifsDesNoms(noms: Iterable<string>): RegExp[] {
  const motifs = new Set<string>();
  for (const brut of [...noms].flatMap(separerNoms)) {
    const nom = lisible(brut).replace(/\s+/g, ' ');
    // 王小明, 見本 一郎, ミホン タロウ : sans espace, ou avec.
    const han = nom.replace(/[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々\s・]/gu, '').replace(/[\s・]/g, '');
    if (han.length >= 3 && han.length <= 12) motifs.add([...han].join('[\\s・]?'));
    else if (han.length === 2) motifs.add(`${[...han].join('[\\s　]?')}(?=\\s*(?:教授|老師|博士|先生|助教|講師))`);
    for (const ko of nom.match(/[가-힣]{2,5}/g) ?? []) motifs.add(ko.length > 2 ? `(?<![가-힣])${ko}` : `(?<![가-힣])${ko}(?=\\s*(?:교수|강사|박사|선생))`);
    if (!/[A-Za-z]{2}/.test(nom)) continue;
    const mots = nom.split(/[\s,]+/).filter((m) => /[A-Za-z]/.test(m));
    if (mots.length < 2) continue;
    const [premier, reste, dernier, debut] = [mots[0]!, mots.slice(1).join(''), mots.at(-1)!, mots.slice(0, -1).join('')];
    for (const [a, b] of [[premier, reste], [reste, premier], [debut, dernier], [dernier, debut], [premier, dernier]] as const) {
      if ((a + b).replace(/[^\p{L}]/gu, '').length >= 5) motifs.add(`(?<!\\p{Script=Latin})${lettres(a)}[\\s,.]+${lettres(b)}(?!\\p{Script=Latin})`);
    }
  }
  return [...motifs].map((m) => new RegExp(m, 'giu'));
}

/** « (YAMAMI Taro) », « (Taro YAMAMI) » : un intervenant, son nom de famille en capitales. */
const INTERVENANT = /(?<=[(（])(?:([A-Z]{3,}),?\s+([A-Z][a-z]+(?:-[a-z]+)?)|([A-Z][a-z]+(?:-[a-z]+)?)\s+([A-Z]{3,}))(?=\s*[)）])/g;
/** Un mot en syllabes japonaises. « Verilog HDL » ou « RNA Therapeutics » n'en sont pas. */
const SYLLABES = /^(?:(?:[kstnhmyrwgzjdbpf]|sh|ch|ts|[kgsztdnhbpmr]y)?[aiueo]|n(?![aiueo]))+$/i;
function sansIntervenants(t: string): string {
  const japonais = (m: readonly (string | undefined)[]): boolean => m.slice(1, 5).every((mot) => !mot || SYLLABES.test(mot.replace('-', '')));
  // Trois noms japonais dans un plan : c'est la liste des intervenants, et les autres en font partie.
  const liste = [...t.matchAll(INTERVENANT)].filter(japonais).length >= 3;
  return t.replace(INTERVENANT, (...m) => (liste || japonais(m as (string | undefined)[]) ? NOM_RETIRE : (m[0] as string)));
}

/** Retire ce qui désigne ou permet de joindre une personne. `noms` : les professeurs publiés pour ce cours. */
export function sansPersonnes(texte: string, noms: readonly RegExp[]): string {
  let t = texte.replace(LIGNE_PERSONNELLE, '').replace(REUNION, '');
  t = t.replace(COURRIEL, '').replace(COURRIEL_COUPE, '').replace(LIEN, '').replace(POSTE, '').replace(TELEPHONE, '');
  for (const m of noms) t = t.replace(m, NOM_RETIRE);
  t = t.replace(TITRE_EN, (m) => NOM_RETIRE + (/\s$/.test(m) ? ' ' : '')).replace(TITRE_KO, (m) => (PAS_UN_NOM.test(m) ? m : NOM_RETIRE));
  for (const m of [APRES_LABEL, AVANT_TITRE_ZH, AVANT_SENSEI]) t = t.replace(m, NOM_RETIRE);
  return ranger(sansIntervenants(t));
}

/** Les restes d'un retrait : parenthèses vides, ponctuation seule, lignes vides. */
function ranger(t: string): string {
  return t
    .replace(/[([<]\s*[,;:/.\s]*\s*[)\]>]/g, '')
    .replace(/(?:\[nom\][\s,;·&/]*(?:and\s+)?){2,}/g, `${NOM_RETIRE} `)
    .replace(/ {2,}/g, ' ')
    .replace(/ +([,.;)])/g, '$1')
    .replace(/^[\s:;,/|•·*-]+$/gm, '')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Un champ d'un plan prêt pour la base, ou rien s'il est vide. */
export function champ(brut: unknown, noms: readonly RegExp[] = []): string | null {
  const t = lisible(brut);
  if (!t || sansContenu(t)) return null;
  const propre = sansPersonnes(t, noms);
  return propre && !sansContenu(propre) && /[\p{L}]{2}/u.test(propre.replaceAll(NOM_RETIRE, '')) ? propre : null;
}

/** Un livre : l'auteur reste, les coordonnées et les liens partent. */
export function champLivre(brut: unknown): string | null {
  const t = ranger(lisible(brut).replace(COURRIEL, '').replace(LIEN, ''));
  return t && !sansContenu(t) ? t : null;
}

// --- Langue ---------------------------------------------------------------------------------------------------------

const compter = (t: string, m: RegExp): number => (t.match(m) ?? []).length;

/** `han` : la langue d'un texte écrit seulement en caractères chinois, que le japonais utilise aussi. */
export function langueDe(t: string, han: 'zh' | 'ja' = 'zh'): Langue {
  const ko = compter(t, /[가-힣]/g);
  const kana = compter(t, /[\p{Script=Hiragana}\p{Script=Katakana}]/gu);
  const kanji = compter(t, /\p{Script=Han}/gu);
  const th = compter(t, /\p{Script=Thai}/gu);
  const locale: [Langue, number] = ko >= kana + kanji && ko >= th ? ['ko', ko] : th > kana + kanji ? ['th', th / 2] : [kana * 8 > kanji ? 'ja' : han, kana + kanji];
  const part = locale[1] / Math.max(1, locale[1] + compter(t, /[A-Za-z]/g) / 2.5);
  return part >= 0.45 ? locale[0] : part <= 0.2 ? 'en' : 'mixte';
}

/** Un texte écrit deux fois, en coréen puis en anglais (ou l'inverse), donne deux textes. */
export function parLangue(t: string, han: 'zh' | 'ja' = 'zh'): { langue: Langue; texte: string }[] {
  const entier = langueDe(t, han);
  const blocs: { langue: Langue; lignes: string[] }[] = [];
  for (const l of t.split('\n')) {
    const langue = /\p{L}{2}/u.test(l) ? langueDe(l, han) : 'mixte';
    const dernier = blocs.at(-1);
    if (dernier && (langue === 'mixte' || langue === dernier.langue)) dernier.lignes.push(l);
    else blocs.push({ langue: langue === 'mixte' ? entier : langue, lignes: [l] });
  }
  const textes = blocs.map((b) => ({ langue: b.langue, texte: b.lignes.join('\n').trim() }));
  const separable = textes.length === 2 && textes[0]!.langue !== textes[1]!.langue && textes.every((b) => b.texte.length >= (b.langue === 'zh' || b.langue === 'ja' ? 30 : 80) && b.langue !== 'mixte');
  return separable ? textes : [{ langue: entier, texte: t }];
}

// --- Semaines et évaluation -----------------------------------------------------------------------------------------

const ENTRE = '(?:\\s*(?:-|–|~|∼|&|and|,|to)\\s*(?:week\\s*)?(\\d{1,2}))?';
const DEBUT_SEMAINE = new RegExp(
  `^[^\\p{L}\\p{N}\\n]*(?:(?:week|wk|w)\\s*[.#]?\\s*(\\d{1,2})${ENTRE}(?!\\d|\\s*(?:%|hours?))|(\\d{1,2})(?:st|nd|rd|th)?${ENTRE}(?:st|nd|rd|th)?\\s+weeks?\\b|제?\\s*(\\d{1,2})${ENTRE}\\s*주(?:차|(?![가-힣]))|第\\s*(\\d{1,2})${ENTRE}\\s*[週周回講])\\s*[\\])]?\\s*[:.)\\]|–-]*\\s*(.*)$`,
  'iu',
);

/** L'horaire écrit en texte libre (« Week 1: … », « 1주차 … ») : une ligne par semaine. Rien si ce n'est pas assez net. */
export function semainesDe(texte: string): { numero: number; texte: string }[] {
  const lignes = texte.replace(/(\S)[ ]+(?=(?:Week|Wk\.?|WEEK)\s*\d{1,2}\s*[:.)\-–(])/g, '$1\n').split('\n');
  const semaines: { de: number; a: number; lignes: string[] }[] = [];
  for (const l of lignes) {
    const m = DEBUT_SEMAINE.exec(l);
    const [de = NaN, a = de] = (m?.slice(1, 9) ?? []).filter(Boolean).map(Number);
    if (m && de >= 1 && a >= de && a <= 18 && de >= (semaines.at(-1)?.de ?? 0)) semaines.push({ de, a, lignes: [m[9]!] });
    else semaines.at(-1)?.lignes.push(l);
  }
  const lues = semaines.flatMap((s) => {
    const t = s.lignes.join('\n').trim();
    return t ? Array.from({ length: s.a - s.de + 1 }, (_, i) => ({ numero: s.de + i, texte: t })) : [];
  });
  const distinctes = new Set(lues.map((s) => s.numero));
  return distinctes.size >= 4 && (semaines[0]?.de ?? 9) <= 2 ? lues : [];
}

const NATURES: [NatureEvaluation, RegExp][] = [
  ['examen-intra', /mid[\s-]*term|중간|期中|中間/i],
  ['examen-final', /final(?!\s*(?:project|report|presentation|paper))|期末(?!\s*(?:報告|專題|專案|レポート|課題|作業|發表|発表))|기말(?!\s*(?:과제|프로젝트|보고서|발표|리포트|레포트))/i],
  ['quiz', /quiz|퀴즈|쪽지|小考|小テスト|平時考|隨堂/i],
  ['projet', /project|프로젝트|설계|작품|portfolio|포트폴리오|專題|專案|プロジェクト|制作|製作/i],
  ['presentation', /presentation|발표|토론|토의|discussion|debate|seminar|發表|発表|簡報|プレゼン|討論|口頭/i],
  ['laboratoire', /\blabs?\b|laborator|experiment|실험|실습|실기|practice|實驗|実験|實作|実習|演習/i],
  ['devoirs', /home\s*work|assignment|\bhws?\b|과제|숙제|problem set|exercise|report|리포트|레포트|보고서|essay|paper|에세이|독후감|作業|作业|課題|宿題|レポート|報告/i],
  ['presence', /attend|출석|출결|participat|참여|attitude|태도|성실|出席|點名|平常点|平常點|參與|参加/i],
  ['examen', /exam|test|시험|평가|試験|考試|測驗|テスト/i],
];
export const natureEvaluation = (element: string): NatureEvaluation => NATURES.find(([, m]) => m.test(element))?.[0] ?? 'autre';

/** « Midterm: 40%, Final 40% » → les éléments et leur poids. Rien si la somme n'a pas de sens. */
export function evaluationDe(texte: string): { element: string; nature: NatureEvaluation; poids: number }[] {
  const lus: { element: string; poids: number }[] = [];
  // « Midterm 30% Final 40% » se coupe après chaque poids ; « 30% Midterm » jamais.
  const morceaux = texte
    .replace(/％/g, '%')
    .replace(/[：（）]/g, (c) => ({ '：': ':', '（': '(', '）': ')' })[c]!)
    .split(/\n|[,;/、，；。](?![^()]*\))|(?<=%\)?)\s*\+/)
    .flatMap((l) => (/^[^\p{L}\d]*\d+(?:\.\d+)?\s*%/u.test(l) ? [l] : l.split(/(?<=%\)?)\s+(?=\p{L})/u)));
  for (const morceau of morceaux) {
    const m = /^(.*?)[\s:=(~\-–]*(\d{1,3}(?:\.\d+)?)\s*%[)\s]*(.*)$/u.exec(morceau.trim());
    if (!m) continue;
    const element = ((/\p{L}{2}/u.test(m[1]!) ? m[1]! : m[3]!) || '').replace(/^[^\p{L}]+|[\s:=(\-–]+$/gu, '').trim();
    if (element && element.length <= 80 && !/^(?:sub)?(?:total|sum)\b/i.test(element) && !/^(?:계|합계|총계|총점)/.test(element)) lus.push({ element, poids: Number(m[2]) });
  }
  // Un barème écrit en coréen puis en anglais donne deux fois les mêmes poids.
  const moitie = lus.length / 2;
  if (lus.length >= 4 && Number.isInteger(moitie) && lus.slice(0, moitie).every((e, i) => e.poids === lus[i + moitie]!.poids)) lus.length = moitie;
  const somme = lus.reduce((s, e) => s + e.poids, 0);
  const seul = lus.length === 1 && somme === 100 && texte.length <= 60;
  return seul || (lus.length >= 2 && somme >= 90 && somme <= 130) ? lus.map((e) => ({ ...e, nature: natureEvaluation(e.element) })) : [];
}
