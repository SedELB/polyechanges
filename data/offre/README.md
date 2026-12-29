# Offre complète d'une université

Tous les cours qu'une université annonce, de tous ses départements : de quoi choisir un cours libre. Le guide
[Ajouter tous les cours d'une université](../../pipeline/offre/README.md) explique comment en faire une autre.

<!-- tableau : écrit par npm run offre -->
| Université | Fichier | Cours | Proposés sur le site |
|---|---|---:|---:|
| Chulalongkorn University | `chulalongkorn-university-th.json` | 1 831 | 1 781, non confirmés |
| City University of Hong Kong | `cityu-hk.json` | 330 | 330 |
| Indian Institute of Technology Bombay (IIT Bombay) | `indian-institute-of-technology-bombay-iit-bombay-in.json` | 509 | 483, non confirmés |
| Indian Institute of Technology Delhi (IIT Delhi) | `indian-institute-of-technology-delhi-iit-delhi-in.json` | 1 721 | 215 |
| Indian Institute of Technology Guwahati (IIT Guwahati) | `indian-institute-of-technology-guwahati-iit-guwahati-in.json` | 257 | 250, non confirmés |
| KAIST | `kaist-kr.json` | 2 240 | 1 279 |
| Korea University College of Engineering | `korea-kr.json` | 3 337 | 1 857 |
| Nagoya University | `nagoya-jp.json` | 384 | 369 |
| Nanyang Technological University | `nanyang-technological-university-sg.json` | 1 640 | 1 523 |
| National Taiwan University | `ntu-tw.json` | 8 540 | 3 975 |
| National Taiwan University of Science and Technology (Taiwan Tech) | `ntust-tw.json` | 2 358 | 2 147 |
| National Yang Ming Chiao Tung University | `nycu-tw.json` | 5 396 | 2 230 |
| Pohang University of Science and Technology | `postech-kr.json` | 1 042 | 883 |
| Institute of Science Tokyo | `sciencetokyo-jp.json` | 316 | 316 |
| Singapore University of Technology and Design | `singapore-university-of-technology-and-design-sg.json` | 335 | 276, non confirmés |
| Shanghai Jiao Tong University | `sjtu-cn.json` | 120 | 111 |
| Seoul National University | `snu-kr.json` | 11 997 | 10 226, non confirmés |
| Tohoku University | `tohoku-jp.json` | 30 | 30 |
| Tongji University | `tongji-cn.json` | 340 | 82 |
| Universiti Malaya (UM) | `universiti-malaya-um-my.json` | 790 | 753, non confirmés |
| VinUniversity | `vinuniversity-vn.json` | 301 | 292 |
<!-- fin tableau -->

Les titres, les crédits, la langue et la saison sont ceux que l'université publie. Personne ne les a comparés aux cours de Poly.

## KAIST

### D'où viennent ces cours

La page publique [Academic Curricula](https://erp.kaist.ac.kr/com/lgin/SsoCtr/initExtPageWork.do?link=estblSubjt) de KAIST, pour
le printemps 2026, l'automne 2026 et le printemps 2027. `npm run offre-kaist` la relit poliment : 9 requêtes, 3 secondes entre
deux ; l'hôte ne publie pas de `robots.txt`. La réponse nomme les professeurs : elle reste dans `data/raw/`, hors du dépôt.

### Ce qui est proposé sur le site

Selon la fiche d'échange de KAIST (printemps 2026), un étudiant de bac suit des cours de bac, ou des cours de cycles supérieurs
marqués « Y ». Le site propose donc ceux-là, sauf :

- les mémoires, les projets de recherche avec un professeur et les stages ;
- les cours sans crédit ;
- la Graduate School of Medical Science and Engineering et l'école de commerce de Séoul (codes `MSE`, `BIZ` et `BME`), fermées aux
  étudiants en échange.

Un cours est réuni avec celui que le site compare déjà quand le code est le même, ou, pour un cours à sujet variable, quand le
sujet est le même.

### Ce qui manque

- **Les descriptions** : la liste n'en donne pas. Les plans de cours sont écrits par les professeurs : ils ne sont pas repris.
- **Les cours d'été et d'hiver**, et ceux qui ne sont pas donnés dans ces trois sessions.
- **Une équivalence** : `kaist-kr.semblables.json` dit seulement quels cours portent, d'après leur titre, sur le même sujet qu'un
  cours de Poly. Titres lus par une intelligence artificielle.

## Les autres universités

<!-- universites : écrit par npm run offre -->
### Chulalongkorn University
Les recueils en anglais de la Faculté de génie, bac et cycles supérieurs, tous départements : celui de 2020, et ceux de 2015 et de 2022 pour les cours qu’il n’a pas. [Catalogue officiel](https://ee.eng.chula.ac.th/wp-content/uploads/2023/03/BT-2020-041163-4.pdf) : Faculté de génie, 2015 à 2022 ; lu le 25 décembre 2026.
- **Qui peut les prendre :** non confirmé, et le site le dit : aucune liste des cours ouverts aux échanges n’a pu être lue. « These courses are tentative and seatings are subject to availability. You may contact our office for an updated course listing prior to the intended semester. » ([page officielle](http://www.ise.eng.chula.ac.th/globalization/exchange-program), lue le 28 décembre 2026).
- **Ce qui manque :** Les recueils ne disent ni la session ni la langue. Un étudiant en échange en génie suit les cours de l’école internationale (ISE), donnés en anglais : elle envoie sa liste à jour avant la session. Les autres facultés n’ont pas de recueil commun.

### City University of Hong Kong
Les cours que 15 départements ouvrent aux étudiants en échange pour les semestres A et B de 2026-2027, et la liste d’échange du département d’informatique (codes CS), qui ne dit pas le semestre. [Liste officielle](https://www.cb.cityu.edu.hk/exchange/international_student/information/application_semB) : année 2026-2027, automne 2026, printemps 2027 ; lue le 25 décembre 2026.
- **Qui peut les prendre :** « Non-Business electives offered by other Colleges and Departments are also available to exchange students. […] Undergraduate exchange students are not allowed to take graduate-level courses at CityUHK. » ([page officielle](https://www.cb.cityu.edu.hk/exchange/documents/CityU%20Fact%20Sheet%202026-27%20UG.pdf), lue le 25 décembre 2026).
- **Langue :** « Unless otherwise determined by the Senate for a specific course or programme, the medium of instruction and assessment at the University is English. » ([page officielle](https://www.cb.cityu.edu.hk/exchange/international_student/information/application_faq), lue le 25 décembre 2026).
- **Ce qui manque :** La liste est tenue par le collège de commerce, pour ses propres étudiants en échange : un étudiant d’un autre programme doit la confirmer avec CityU. Les départements de génie n’y sont pas. Les heures, et les crédits des cours hors informatique, sont sur le site principal, qui bloque la lecture automatique.

### Indian Institute of Technology Bombay (IIT Bombay)
Les cours de génie électrique, d’informatique et de mathématiques que ces départements publient. Chaque cours donne la page qui le décrit ; le lien principal est celui du génie électrique. [Catalogue officiel](https://www.ee.iitb.ac.in/academics/courses/) ; lu le 25 décembre 2026.
- **Qui peut les prendre :** non confirmé, et le site le dit : aucune liste des cours ouverts aux échanges n’a pu être lue. « International students should consult with the Academic Office and their faculty advisor to finalize their course selection. » ([page officielle](http://www.ir.iitb.ac.in/inbound-students), lue le 28 décembre 2026).
- **Langue :** « The medium of instruction in IITs is English » ([page officielle](http://www.ir.iitb.ac.in/sites/default/files/2025-11/IITB_Partnership_Brochure_2023e-pdf.pdf), lue le 28 décembre 2026).
- **Ce qui manque :** Le catalogue de toute l’université demande un compte : les autres départements n’y sont pas. Les pages ne disent ni la session, ni si le cours est ouvert aux étudiants en échange.

### Indian Institute of Technology Delhi (IIT Delhi)
Les cours de tous les départements, centres et écoles, dans le catalogue « 2025 onwards ». Le cycle et la nature d’un cours viennent des règles générales 2025-2026. [Liste officielle](https://curriculum.iitd.ac.in/) : année 2025-2026 ; lue le 24 décembre 2026.
- **Qui peut les prendre :** « 1000 – 4000 level courses: Core and elective courses for UG programmes. These courses are not open to any PG student. […] 5000 and 6000 level courses are normally not open to UG students. […] 7000 - 8000 level courses : Core and elective courses for M.Tech., M.Des., M.B.A., M.P.P, M.S.(Research) and Ph.D. programmes. » ([page officielle](https://home.iitd.ac.in/uploads/General%20Information/CoS-02025-56__General-Rules__03-02-2026.pdf), lue le 24 décembre 2026).
- **Langue :** « The medium of instruction in the Institute is English » ([page officielle](https://home.iitd.ac.in/uploads/General%20Information/CoS-02025-56__General-Rules__03-02-2026.pdf), lue le 24 décembre 2026).
- **Ce qui manque :** Le catalogue ne dit pas à quel semestre un cours se donne, ni s’il se donne chaque année. La règle vaut pour tous les étudiants de bac ; aucune règle propre aux étudiants en échange n’a été trouvée.

### Indian Institute of Technology Guwahati (IIT Guwahati)
Les cours d’informatique, de génie chimique, de mathématiques, de physique, de santé et de gestion, dans les documents de chaque département. Chaque cours donne le sien. [Catalogue officiel](https://www.iitg.ac.in/acad/) ; lu le 25 décembre 2026.
- **Qui peut les prendre :** non confirmé, et le site le dit : aucune liste des cours ouverts aux échanges n’a pu être lue. « Courses of exchange semester may be negotiated between the applicant & Head of the concerned Department of IIT Guwahati through a Learning Agreement. » ([page officielle](https://www.iitg.ac.in/aer/index_page_details.php?page=74&title=students-exchange-programme-sep-), lue le 28 décembre 2026).
- **Langue :** « ENGLISH is the only language used for teaching » ([page officielle](https://www.iitg.ac.in/aer/index_page_details.php?page=0039&title=inbound), lue le 28 décembre 2026).
- **Ce qui manque :** Il n’y a pas de catalogue commun : les autres départements n’y sont pas. Les documents ne disent ni la session, ni si le cours est ouvert aux étudiants en échange.

### Korea University College of Engineering
Classeurs officiels du bureau des échanges : le catalogue complet de l’automne 2026 (1er cycle et cycles supérieurs, campus de Séoul) et la liste du printemps 2026 (surtout les cours en anglais et les cours de coréen). [Liste officielle](https://gsc.korea.ac.kr/gsc/ExchangeVisitingProgram/Notice/Notice.do?mode=view&articleNo=1587482) : printemps 2026, automne 2026 ; lue le 24 décembre 2026.
- **Qui peut les prendre :** « Medicine, Nursing, Pharmacy, Law, Teacher Education, Cyber Defense, Art & Design, Smart Mobility, Communications Engineering, Semiconductor Engineering, and all courses at Sejong Campus are NOT AVAILABLE to exchange students. » ([page officielle](https://gsc.korea.ac.kr/gsc/ExchangeVisitingProgram/Notice/Notice.do?mode=download&articleNo=1586044&attachNo=323613&totalNoticeYn=&totalBoardNo=), lue le 24 décembre 2026).
- **Ce qui manque :** La liste du printemps 2027 n’est annoncée que pour la mi-janvier 2027, et celle du printemps 2026 ne contient pas les cours donnés en coréen. Les classeurs ne disent pas quels cours sont marqués « X » (ouverts à l’échange) sur le site d’inscription, et des cours peuvent être fermés en plus de ceux de la règle.

### Nagoya University
La liste officielle des cours en anglais du programme d’échange NUPACE, toutes facultés, pour le printemps et l’automne 2026. Le titre, les crédits et la session viennent du plan de chaque cours. [Liste officielle](https://nupace.iee.nagoya-u.ac.jp/en/academic/overview.html) : printemps 2026, automne 2026 ; lue le 26 décembre 2026.
- **Qui peut les prendre :** « The courses below were offered to NUPACE students in the academic year 2026. Please note that it is a tentative list, and that not all courses can be expected to be offered in 2027. Graduate courses marked with <G> are restricted to graduate students » ([page officielle](https://nupace.iee.nagoya-u.ac.jp/en/academic/overview.html), lue le 25 décembre 2026).
- **Langue :** « Courses in the Student's Major (English-taught) » ([page officielle](https://nupace.iee.nagoya-u.ac.jp/en/academic/overview.html), lue le 25 décembre 2026).
- **Ce qui manque :** La liste de 2027 n’est pas encore publiée. Les cours donnés en japonais demandent le niveau N1 et ne sont pas dans la liste. Les heures par semaine ne sont pas publiées.

### Nanyang Technological University
Le contenu publié des cours de bac, tous programmes, pour août 2026 et janvier 2027. Un cours partagé par plusieurs programmes est rangé dans celui qui a le plus de cours du même sigle. [Liste officielle](https://wis.ntu.edu.sg/webexe/owa/aus_subj_cont.main) : automne 2026, printemps 2027 ; lue le 25 décembre 2026.
- **Qui peut les prendre :** « courses offered by NTU’s College of Computing and Data Science (CCDS) are temporarily unavailable to exchange students until further notice. […] Exchange students are strictly not allowed to apply for/read restricted courses and programmes. » ([page officielle](https://gem.ntu.edu.sg/_customtags/ct_FileRetrieve.cfm?File_ID=21429), lue le 25 décembre 2026).
- **Langue :** « All courses, except language courses, are conducted in English. » ([page officielle](https://gem.ntu.edu.sg/_customtags/ct_FileRetrieve.cfm?File_ID=21429), lue le 25 décembre 2026).
- **Ce qui manque :** Les cours du collège d’informatique (codes SC, CZ, CE et CT) sont fermés aux étudiants en échange, sauf entente entre les deux universités : ils ne sont pas proposés. La liste des autres cours réservés n’est pas publique. Les heures par semaine ne sont pas publiées.

### National Taiwan University
Toute la recherche publique de cours, tous départements, pour le printemps et l’automne 2026. Les groupes d’un même cours sont réunis. [Liste officielle](https://nol.ntu.edu.tw/nol/guest/index.php?lang=EN) : printemps 2026, automne 2026 ; lue le 24 décembre 2026.
- **Qui peut les prendre :** « exchange students cannot enroll in the Department of Dentistry. […] The following courses are not open to exchange/visiting students: - Practicum courses offered by all departments - Practice courses offered by the Department of Chemistry - All GMBA required/core courses - All EMBA and EIMBA courses - Courses offered by Center for Teaching Education and all Academic Programs […] International College, D-School, School of Political Science and Economics and Center for General Education are not open for the exchange students to apply. » ([page officielle](https://isss.ntu.edu.tw/wp-content/uploads/2025/12/Fact-Sheet-2025-2026_1119.pdf), lue le 24 décembre 2026).
- **Ce qui manque :** Le printemps 2027 n’est pas encore publié. Les titres chinois ne sont pas lus, ni les lignes sans numéro de cours reconnu (activités étudiantes, « Undefined Curriculum Number »). Un cours peut avoir une limite de places ou d’année, écrite dans sa colonne « Limits ». Un cours rangé dans un programme fermé n’est pas proposé, même si un département ouvert le donne.

### National Taiwan University of Science and Technology (Taiwan Tech)
La recherche publique de cours, tous départements, pour l’automne 2026 et le printemps 2027. Les groupes d’un même cours sont réunis. [Liste officielle](https://querycourse.ntust.edu.tw/querycourse/) : automne 2026, printemps 2027 ; lue le 24 décembre 2026.
- **Qui peut les prendre :** « Bachelor: 9 credits. Students in the last year of bachelor’s level are allowed to take courses at the Master’s level. Master: 1 course. Students could take courses in different departments. » ([page officielle](https://www.oia.ntust.edu.tw/var/file/60/1060/img/TaiwanTechExchangeInfoSheet2026-2027(updatedApril1,2026).pdf), lue le 24 décembre 2026).
- **Ce qui manque :** Les cours de maîtrise sont ouverts à la dernière année du bac seulement : le site les propose et les marque « Cycles supérieurs ». Les numéros 7000 et plus, au-delà de la maîtrise, ne sont pas proposés.

### National Yang Ming Chiao Tung University
Tout l’horaire public, tous départements, pour l’automne 2026 et le printemps 2027. Les groupes d’un même cours sont réunis. [Liste officielle](https://timetable.nycu.edu.tw/?r=main/index&flang=en-us) : automne 2026, printemps 2027 ; lue le 25 décembre 2026.
- **Qui peut les prendre :** « College of Management: Enrollment is restricted to final-year undergraduate students, Master's, or Ph.D. students. » ([page officielle](https://oia-sys.nycu.edu.tw/incoming/index/index), lue le 25 décembre 2026).
- **Ce qui manque :** L’université ne dit pas si un étudiant de bac en échange peut prendre un cours de cycles supérieurs : ils ne sont pas proposés. Le collège de gestion (codes « MG ») n’accepte que la dernière année du bac : ses cours ne sont pas proposés non plus, ni les classes de lycée et les cours suivis à l’étranger.

### Pohang University of Science and Technology
La liste publique des cours de POSTECH, tous les départements et les deux cycles, pour l'automne 2026 et le printemps 2027. Les titres anglais, les crédits, la langue et la catégorie viennent de cette liste. [Liste officielle](https://plms.postech.ac.kr/local/ubion/course/lists.php?lang=en) : automne 2026, printemps 2027 ; lue le 24 décembre 2026.
- **Qui peut les prendre :** « Subject to completion of pre-requisite courses, POSTECH does not have any restriction between cross-faculty or cross-level » ([page officielle](https://international.postech.ac.kr/user/admission/exchange/html/03.do), lue le 24 décembre 2026).
- **Ce qui manque :** Les préalables s'appliquent et ne sont pas lus. La liste ne dit pas les places offertes aux étudiants en échange ; les cours donnés en coréen sont compris, marqués comme n'étant pas en anglais. Un cours manque : « ST: Engineering ethics and communication » (CITE700B, automne 2026), qui porte le même code et le même groupe qu'un autre.

### Institute of Science Tokyo
Les deux listes officielles de cours de cycles supérieurs ouverts aux étudiants de bac en échange, pour le printemps et l’automne 2026. Le titre, les crédits et la filière viennent du plan de chaque cours. [Liste officielle](https://www.titech.ac.jp/english/international-student-exchange/prospective-students/non-degree/course-information) : printemps 2026, automne 2026 ; lue le 26 décembre 2026.
- **Qui peut les prendre :** « List of Graduate Courses available to Undergraduate-level International Exchange Students […] Taking the following courses is NOT PERMITTED under any circumstances. […] Any course that is NOT included in the above List of Courses. » ([page officielle](https://www.titech.ac.jp/english/international-student-exchange/prospective-students/non-degree/course-information), lue le 25 décembre 2026).
- **Langue :** « All courses on this list will be taught in English in principle. » ([page officielle](https://www.titech.ac.jp/english/international-student-exchange/prospective-students/non-degree/course-information), lue le 25 décembre 2026).
- **Ce qui manque :** Le guide de l’université réserve ces cours à la dernière année du bac ; avant, il ne reste que des cours de bac, surtout en japonais (niveau N1). Les listes de 2027 ne sont pas encore publiées.

### Singapore University of Technology and Design
Toutes les pages de cours du site officiel. Chaque cours donne la sienne. [Catalogue officiel](https://www.sutd.edu.sg/education/undergraduate/courses/) ; lu le 25 décembre 2026.
- **Qui peut les prendre :** non confirmé, et le site le dit : aucune liste des cours ouverts aux échanges n’a pu être lue. « ASD subjects are only available to exchange students from Aalto University, Auckland University of Technology, Czech Technical University in Prague, IE University, Shanghai Jiao Tong University, Technical University of Crete, Technical University of Munich (TUM), The Swiss Federal Institute of Technology Lausanne (EPFL), University of Auckland, University of Newcastle, University of Seoul, University of Technology Sydney and Zhejiang University. […] Use Subject Catalogue for Exchange Students to research subjects taught at SUTD. It is updated from time-to-time and restrictions may apply to some subjects. » ([page officielle](https://www.sutd.edu.sg/exchange/inbound-exchange-guide/), lue le 28 décembre 2026).
- **Langue :** « all SUTD courses are taught fully in English » ([page officielle](https://www.sutd.edu.sg/exchange/inbound-exchange-guide/), lue le 28 décembre 2026).
- **Ce qui manque :** La liste des cours ouverts aux échanges est un classeur en ligne que le serveur interdit de lire automatiquement (robots.txt) : le site en donne le lien. Les cours d’architecture (codes 20), que le guide réserve à d’autres universités partenaires, ne sont pas proposés.

### Shanghai Jiao Tong University
Les cours de bac du Global College (génie mécanique, électrique, informatique et matériaux) au printemps et à l’automne 2026. [Liste officielle](https://gc.sjtu.edu.cn/academics/courses/present-course-offerings/) : printemps 2026, automne 2026 ; lue le 25 décembre 2026.
- **Qui peut les prendre :** « Exchange students coming to our university need to be admitted by a specific school. Once admitted, they can only choose courses from that school. […] Not all graduate courses are available to undergraduate exchange students, and vice versa. » ([page officielle](https://en.sjtu.edu.cn/study-sjtu/prospective/non-degree-programs/281), lue le 25 décembre 2026).
- **Langue :** « All courses at Global College, including supporting recitation sessions, are taught exclusively in English using English-language textbooks and references. » ([page officielle](https://gc.sjtu.edu.cn/ipo/study), lue le 25 décembre 2026).
- **Ce qui manque :** Un étudiant en échange choisit ses cours dans l’école qui l’admet : les autres écoles ne sont pas proposées, ni la formation générale de l’université, donnée en chinois. Les cours donnés seulement l’été n’y sont pas. L’université demande de confirmer la liste de l’automne au moment de l’inscription.

### Seoul National University
Les recueils officiels de 2024, bac et cycles supérieurs, tous départements. Chaque cours donne la page du recueil qui le décrit. [Catalogue officiel](https://www.snu.ac.kr/academics/undergraduate/curriculum) : 2024 ; lu le 25 décembre 2026.
- **Qui peut les prendre :** non confirmé, et le site le dit : aucune liste des cours ouverts aux échanges n’a pu être lue. « Students can, however, take other unrestricted courses from different colleges and departments. […] College of Business Administration is restricted to students who are currently majoring in business or economics at home university. […] College of Medicine is NO longer available to exchange students. […] School of Dentistry is open only to graduate students » ([page officielle](https://oga.snu.ac.kr/students/incoming/exchange-program/), lue le 28 décembre 2026).
- **Ce qui manque :** Les recueils ne disent ni la session, ni la langue, ni si le cours est ouvert aux étudiants en échange. L’horaire de chaque session est derrière une file d’attente, qui n’est pas contournée. La médecine, la médecine dentaire et la gestion, fermées par la page d’échange, ne sont pas proposées.

### Tohoku University
Les listes du programme d’échange JYPE pour le printemps et l’automne 2026, sans les cours annoncés comme annulés. [Liste officielle](https://www.insc.tohoku.ac.jp/english/jype-course-information-2026-fall/) : printemps 2026, automne 2026 ; lue le 25 décembre 2026.
- **Qui peut les prendre :** « JYPE students are not required to submit the 'Registration Form for Specialized/General Education Subjects' or approval emails from the instructors when selecting subjects from the following list. » ([page officielle](https://www.insc.tohoku.ac.jp/english/jype-course-information-2026-fall/), lue le 25 décembre 2026).
- **Ce qui manque :** La liste de 2027 n’est pas encore publiée. Les autres cours de l’université demandent l’accord du professeur, et leur recherche interdit la lecture automatique (robots.txt). Un cours sans crédits publiés reste sans crédits.

### Tongji University
Les listes que le bureau des échanges publie pour chaque école, datées de mars 2026, avec la session et la langue de chaque cours. [Liste officielle](https://fao.tongji.edu.cn/INCOMING/Study_at_Tongji_University.htm) : printemps 2026, automne 2026 ; lue le 25 décembre 2026.
- **Qui peut les prendre :** « Bachelor students are not allowed to take courses at Master Level. » ([page officielle](https://fao.tongji.edu.cn/info/1129/7950.htm), lue le 25 décembre 2026).
- **Ce qui manque :** L’université dit que ces listes servent d’orientation : la liste définitive sort au début de chaque session. La règle du bac est écrite par le génie civil ; elle est appliquée à toutes les écoles. Les cours publiés sans code ou sans session ne sont pas proposés.

### Universiti Malaya (UM)
Les guides officiels des facultés de génie, de sciences, d’informatique et de gestion, de 2023-2024 à 2025-2026. Chaque cours donne le guide qui le décrit ; le lien principal est celui du génie. [Catalogue officiel](https://engine.um.edu.my/doc/Final%20Buku%20Panduan%202025_updated%2018042026.pdf) : 2023 à 2026 ; lu le 25 décembre 2026.
- **Qui peut les prendre :** non confirmé, et le site le dit : aucune liste des cours ouverts aux échanges n’a pu être lue.
- **Ce qui manque :** Les guides ne disent ni la session, ni si le cours est ouvert aux étudiants en échange. Les pages du bureau international n’ont pas répondu le 28 décembre 2026 : aucune règle n’a pu être lue.

### VinUniversity
Les deux listes que VinUniversity publie pour les étudiants en échange, tous collèges : le printemps 2026 et l’automne. Leur page d’accueil écrit aussi « 100% Programs taught in English » (`data/preuves/langue-asie.md`). [Liste officielle](https://vinuni.edu.vn/wp-content/uploads/2025/04/Inbound-Semester-Exchange-Factsheet-Final-1.pdf) : printemps 2026, automne 2026 ; lue le 24 décembre 2026.
- **Qui peut les prendre :** « Exchange students can select courses as long as there are slots available and they meet the prerequisite requirements. » ([page officielle](https://vinuni.edu.vn/wp-content/uploads/2025/04/Inbound-Semester-Exchange-Factsheet-Final-1.pdf), lue le 24 décembre 2026).
- **Langue :** « VinUni is an English-speaking campus » ([page officielle](https://vinuni.edu.vn/wp-content/uploads/2025/04/Inbound-Semester-Exchange-Factsheet-Final-1.pdf), lue le 24 décembre 2026).
- **Ce qui manque :** Quelques cours de politique se donnent aussi, ou seulement, en vietnamien : la liste le dit. Les listes ne donnent pas les heures par semaine. La règle ne dit pas si le MBA est ouvert au bac : ses cours ne sont pas proposés.
<!-- fin universites -->

## Celles qui n'ont pas pu être lues

<!-- impossibles : écrit par npm run offre -->
| Université | Ce qui bloque | Adresses essayées |
|---|---|---|
| Seoul National University | La seule liste des cours d'une session est la recherche de cours du système d'inscription. Une file d'attente la précède, et notre lecteur ne la contourne pas. Un étudiant peut exporter toute la recherche en Excel depuis son navigateur : un lecteur pourra alors lire ce fichier. En attendant, le site montre son catalogue de 2024, avec un avis (24 décembre 2026) | <https://sugang.snu.ac.kr/sugang/cc/cc100InterfaceSrch.action> <https://sugang.snu.ac.kr/sugang/co/co010.action> <https://en.snu.ac.kr/academics/resources/course_catalog> <https://oga.snu.ac.kr/students/incoming/exchange-program/> <https://likesnu.snu.ac.kr/usr/course/courseDetail.do> |
<!-- fin impossibles -->
