/** Où se trouvent les documents officiels, université par université. */
import type { Sources } from './documents.js';

const UM = 'https://engine.um.edu.my';
const FPE = 'https://fpe.um.edu.my/FPE/Mini%20Handbook/20252026';
const IITG = 'https://www.iitg.ac.in';

export const DOCUMENTS = {
  'universiti-malaya-um-my': {
    documents: {
      'genie-2025': `${UM}/doc/Final%20Buku%20Panduan%202025_updated%2018042026.pdf`,
      'genie-civil-2025': `${UM}/ug/wow2026/Lampiran%201%20-%20GUIDE%20BOOK%20JKA%202025.2026.pdf`,
      'genie-chimique-2025': `${UM}/ug/wow2026/Lampiran%204%20-%20GUIDE%20BOOK%20JKK%202025.2026.pdf`,
      'genie-mecanique-2025': `${UM}/ug/wow2026/Lampiran%205%20-%20GUIDE%20BOOK%20JKM%202025.2026.pdf`,
      'genie-electrique-2024': 'https://ee.um.edu.my/files/JKE_Guidebook2024.pdf',
      'genie-superieur-2024': `${UM}/PG/2024/PG%20GUIDEBOOK%20SESSION%2020242025.pdf`,
      'sciences-2024': 'https://fs.um.edu.my/Undergraduate/Handbook/FINAL%20HANDBOOK%2020242025.pdf',
      'bati-2025': 'https://fbe.um.edu.my/Documents%20and%20Files/BukuPanduan/Academic%20Programme%20Handbook%20FBE%202025_2026.pdf',
      ...Object.fromEntries(['BBA', 'BFin', 'BAcc', 'BEc'].map((p) => [`gestion-${p}-2025`, `${FPE}/[${p}]%20Handbook%202025_2026_updated%2006.10.2025.pdf`])),
    },
  },
  'indian-institute-of-technology-guwahati-iit-guwahati-in': {
    documents: {
      chimique: `${IITG}/chemeng/pdf/e1127685d01eed602a2474b44749aed8-10-49-36.pdf`,
      'chimique-mtech': `${IITG}/chemeng/docs/cl_mtech_2020_09_07_2021.pdf`,
      mathematiques: `${IITG}/maths/acads/BTech_2018_CORE_Syllabus.pdf`,
      physique: `${IITG}/phy/pdfdocs/BTech-EP-final-course-structure-plus-syllabus_mod_January2021.pdf`,
      'physique-2025': `${IITG}/phy/pdfdocs/EP_Syllabus_2025_I_III_semesters.pdf`,
      informatique: `${IITG}/cse/pdf/Sem1-6_B.Tech-CSE%20curriculum.pdf`,
      chimie: `${IITG}/chem/pdf/91810193fad54c6fd4b3e7fe85d4dde2.pdf`,
      sante: `${IITG}/shst/assets/PDF/BS%20program.pdf`,
      gestion: `${IITG}/acad/CourseStructure/Annex-7A-Course_curriculum_MBA.pdf`,
      donnees: `${IITG}/dsai/dsai_btech_program.html`,
    },
    listes: [
      { url: `${IITG}/eee/`, liens: /\/eee\/(?:course-details|eee_page_details)\.php/ },
      { url: `${IITG}/maths/`, liens: /\/maths\/course-details\.php/ },
      { url: `${IITG}/hss/`, liens: /\/hss\/course-details\.php/ },
    ],
  },
  'indian-institute-of-technology-bombay-iit-bombay-in': {
    documents: { mathematiques: 'https://www.math.iitb.ac.in/Academics/courses/Course-Curriculum-Booklet.pdf' },
    listes: [{ url: 'https://www.ee.iitb.ac.in/academics/courses/', liens: /\/academics\/courses\/[A-Z]{2,3}\d+[A-Z]?\/$/ }],
  },
  'chulalongkorn-university-th': {
    documents: {
      'genie-2020': 'https://ee.eng.chula.ac.th/wp-content/uploads/2023/03/BT-2020-041163-4.pdf',
      'genie-2015': 'https://www.eng.chula.ac.th/wp-content/uploads/2017/03/Bulletin2015.pdf',
      'innovation-2024': 'https://scii.chula.ac.th/wp-content/uploads/2024/09/Revised-Curriculum-2024.pdf',
      'gestion-2025': 'https://bba.acc.chula.ac.th/files/BBA%20Program/Handbook/ID68_BBA_Handbook_as_of_21Nov2025.pdf',
    },
  },
  'universiti-teknologi-malaysia-utm-my': {
    documents: {
      'sciences-2024': 'https://science.utm.my/undergraduate/wp-content/uploads/sites/584/2024/09/FINAL-Academic-Handbook-20242025.pdf',
      'civil-2024': 'https://civil.utm.my/wp-content/uploads/2024/11/UPDATED-FINAL-HANDBOOK-20242025.pdf',
      'chimique-2025': 'https://fkt.utm.my/wp-content/uploads/2025/09/GUIDEBOOK-UG-FKT-2025-2026.pdf',
      'mecanique-2023': 'https://mech.utm.my/wp-content/uploads/2023/10/UNDERGRADUATE-HANDBOOK-FACULTY-OF-MECHANICAL-ENGINEERING-SESSION-20232024.pdf',
      'japon-2025': 'https://mjiit.utm.my/wp-content/uploads/2025/09/Final-Guideline-Book-UG-20252026.pdf',
      'gestion-2025': 'https://management.utm.my/wp-content/uploads/2025/09/UG-Academic-Hand-Book-FM-2025_2026_update-040925.pdf',
      'bati-2024': 'https://builtsurvey.utm.my/wp-content/uploads/2024/11/UG-GUIDEBOOK-TEMPLATE_24nov.pdf',
    },
  },
  'tohoku-jp': {
    // Les cours en anglais ouverts aux étudiants d'échange (JYPE). Le reste des plans est interdit aux robots (qsl.cds.tohoku.ac.jp).
    listes: [...['2026-fall', '2026-spring', '2025-fall', '2025-spring', '2024-fall'].map((s) => `jype-course-information-${s}/`), 'exchange/jype/5-syllabus-elective-courses/'].map((p) => ({
      url: `https://www.insc.tohoku.ac.jp/english/${p}`, liens: /^(?!.*wp-json).*\/uploads\/202[4-6]\/.+\.pdf$/,
    })),
  },
  'tongji-cn': {
    // Les cours ouverts aux étudiants d'échange : « Study at Tongji University » mène à une page par école. Le collège
    // d'électronique publie en plus la liste définitive de chaque session (https://see-en.tongji.edu.cn/, « English Course List »).
    documents: Object.fromEntries(
      Object.entries({
        'electronique-bac-2026-3': 'F/1D/76/C3C4D756AFA23349D638AE19CFE_F6794858_28E7B',
        'electronique-superieur-2026-3': 'F/5F/18/AB54065FDFFE88A81EA83C6EDA9_1FC9C938_23755',
        'electronique-bac-2026-1': '6/85/00/143FD94FB04FEEF86AF679E911B_A25BB381_209AC',
        'electronique-superieur-2026-1': '0/A6/A1/C9B3BF97592A5D84C9FBF45FE59_D165176C_26E68',
      }).map(([nom, f]) => [nom, `https://see-en.tongji.edu.cn/__local/${f}.pdf`]),
    ),
    listes: ['Study_at_Tongji_University.htm', 'Study_at_Tongji_University/2.htm', 'Study_at_Tongji_University/1.htm'].map((p) => ({
      url: `https://fao.tongji.edu.cn/INCOMING/${p}`, liens: /\/info\/1129\/\d+\.htm$/,
    })),
  },
  'sjtu-cn': {
    // Un étudiant en échange est admis par une école et choisit dans cette école : ici, celles qui publient leurs cours.
    documents: {
      'global-college-sessions': 'https://gc.sjtu.edu.cn/academics/courses/present-course-offerings/',
      'materiaux-2024': 'https://smse.sjtu.edu.cn/storage/smse/web/en/article/2024/05/08fc3b2501c694a8bb4c29a49e6cafa0.pdf',
      'mecanique-superieur': 'https://me.sjtu.edu.cn/YanJS/coursesInfo.html',
      'aeronautique-bac': 'https://www.aero.sjtu.edu.cn/api/course_en?type=undergrate&nj=&kcxz=&lang=en',
      'aeronautique-superieur': 'https://www.aero.sjtu.edu.cn/api/course_en?type=master&nj=&kcxz=&lang=en',
    },
    listes: ['', '?frm-page-54776=2'].map((p) => ({ url: `https://gc.sjtu.edu.cn/academics/courses/courses-by-number/${p}`, liens: /\/courses-by-number\/course-info\/\?id=\d+$/ })),
  },
  'cityu-hk': {
    // Le site principal bloque les robots ; celui du collège de commerce, non : il donne les cours ouverts aux échanges dans tous les départements.
    documents: Object.fromEntries(['A', 'B'].map((s) => [`semestre-${s}`, `https://www.cb.cityu.edu.hk/exchange/international_student/information/application_sem${s}`])),
  },
  'vinuniversity-vn': {
    documents: {
      'automne-2025': 'https://vinuni.edu.vn/wp-content/uploads/2025/04/VinUni-Fall-Course-List.xlsx',
      'printemps-2026': 'https://vinuni.edu.vn/wp-content/uploads/2025/04/VinUni_Spring-2026_Course-list.xlsx',
    },
  },
} satisfies Record<string, Sources>;

/** Un guide ne dit pas toujours à quelle unité appartient un cours : c'est celle dont le site publie le guide. */
const UNITES: readonly (readonly [RegExp, string])[] = [
  [/\/\/ee\.um\.edu\.my/, 'Department of Electrical Engineering'], [/\/\/engine\.um\.edu\.my/, 'Faculty of Engineering'], [/\/\/fs\.um\.edu\.my/, 'Faculty of Science'], [/\/\/fbe\.um\.edu\.my/, 'Faculty of Built Environment'],
  [/\/\/fpe\.um\.edu\.my/, 'Faculty of Business and Economics'], [/\/\/fsktm\.um\.edu\.my/, 'Faculty of Computer Science and Information Technology'], [/\/\/comp\.utm\.my/, 'Faculty of Computing'],
  [/\.(?:cse\.iitb|iitg)\.ac\.in\/(?:academics|cse)\//, 'Department of Computer Science and Engineering'], [/\.ee\.iitb\.ac\.in/, 'Department of Electrical Engineering'], [/\.math\.iitb\.ac\.in|iitg\.ac\.in\/maths\//, 'Department of Mathematics'],
  [/iitg\.ac\.in\/chemeng\//, 'Department of Chemical Engineering'], [/iitg\.ac\.in\/eee\//, 'Department of Electronics and Electrical Engineering'], [/iitg\.ac\.in\/hss\//, 'Department of Humanities and Social Sciences'],
  [/iitg\.ac\.in\/phy\//, 'Department of Physics'], [/iitg\.ac\.in\/chem\//, 'Department of Chemistry'], [/iitg\.ac\.in\/shst\//, 'School of Health Sciences and Technology'],
  [/iitg\.ac\.in\/dsai\//, 'School of Data Science and Artificial Intelligence'], [/iitg\.ac\.in\/acad\/CourseStructure\/Annex-7A/, 'School of Business'], [/cs\.cityu\.edu\.hk|cityu\.edu\.hk\/.*\/CS\d/, 'Computer Science'],
];
export const uniteDe = (source: string): string | null => UNITES.find(([m]) => m.test(source))?.[1] ?? null;
