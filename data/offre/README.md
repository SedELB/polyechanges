# Offre complète d'une université

Tous les cours qu'une université annonce, de tous ses départements : de quoi choisir un cours libre. Le guide
[Ajouter tous les cours d'une université](../../pipeline/offre/README.md) explique comment en faire une autre.

<!-- tableau : écrit par npm run offre -->
| Université | Fichier | Cours | Proposés sur le site |
|---|---|---:|---:|
| Indian Institute of Technology Delhi (IIT Delhi) | `indian-institute-of-technology-delhi-iit-delhi-in.json` | 1 721 | 215 |
| KAIST | `kaist-kr.json` | 2 240 | 1 279 |
| Korea University College of Engineering | `korea-kr.json` | 3 337 | 1 857 |
| National Taiwan University | `ntu-tw.json` | 8 540 | 3 975 |
| National Taiwan University of Science and Technology (Taiwan Tech) | `ntust-tw.json` | 2 358 | 2 147 |
| Pohang University of Science and Technology | `postech-kr.json` | 1 042 | 883 |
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
### Indian Institute of Technology Delhi (IIT Delhi)
Les cours de tous les départements, centres et écoles, dans le catalogue « 2025 onwards ». Le cycle et la nature d’un cours viennent des règles générales 2025-2026. [Liste officielle](https://curriculum.iitd.ac.in/) : année 2025-2026 ; lue le 24 décembre 2026.
- **Qui peut les prendre :** « 1000 – 4000 level courses: Core and elective courses for UG programmes. These courses are not open to any PG student. […] 5000 and 6000 level courses are normally not open to UG students. […] 7000 - 8000 level courses : Core and elective courses for M.Tech., M.Des., M.B.A., M.P.P, M.S.(Research) and Ph.D. programmes. » ([page officielle](https://home.iitd.ac.in/uploads/General%20Information/CoS-02025-56__General-Rules__03-02-2026.pdf), lue le 24 décembre 2026).
- **Langue :** « The medium of instruction in the Institute is English » ([page officielle](https://home.iitd.ac.in/uploads/General%20Information/CoS-02025-56__General-Rules__03-02-2026.pdf), lue le 24 décembre 2026).
- **Ce qui manque :** Le catalogue ne dit pas à quel semestre un cours se donne, ni s’il se donne chaque année. La règle vaut pour tous les étudiants de bac ; aucune règle propre aux étudiants en échange n’a été trouvée.

### Korea University College of Engineering
Classeurs officiels du bureau des échanges : le catalogue complet de l’automne 2026 (1er cycle et cycles supérieurs, campus de Séoul) et la liste du printemps 2026 (surtout les cours en anglais et les cours de coréen). [Liste officielle](https://gsc.korea.ac.kr/gsc/ExchangeVisitingProgram/Notice/Notice.do?mode=view&articleNo=1587482) : printemps 2026, automne 2026 ; lue le 24 décembre 2026.
- **Qui peut les prendre :** « Medicine, Nursing, Pharmacy, Law, Teacher Education, Cyber Defense, Art & Design, Smart Mobility, Communications Engineering, Semiconductor Engineering, and all courses at Sejong Campus are NOT AVAILABLE to exchange students. » ([page officielle](https://gsc.korea.ac.kr/gsc/ExchangeVisitingProgram/Notice/Notice.do?mode=download&articleNo=1586044&attachNo=323613&totalNoticeYn=&totalBoardNo=), lue le 24 décembre 2026).
- **Ce qui manque :** La liste du printemps 2027 n’est annoncée que pour la mi-janvier 2027, et celle du printemps 2026 ne contient pas les cours donnés en coréen. Les classeurs ne disent pas quels cours sont marqués « X » (ouverts à l’échange) sur le site d’inscription, et des cours peuvent être fermés en plus de ceux de la règle.

### National Taiwan University
Toute la recherche publique de cours, tous départements, pour le printemps et l’automne 2026. Les groupes d’un même cours sont réunis. [Liste officielle](https://nol.ntu.edu.tw/nol/guest/index.php?lang=EN) : printemps 2026, automne 2026 ; lue le 24 décembre 2026.
- **Qui peut les prendre :** « exchange students cannot enroll in the Department of Dentistry. […] The following courses are not open to exchange/visiting students: - Practicum courses offered by all departments - Practice courses offered by the Department of Chemistry - All GMBA required/core courses - All EMBA and EIMBA courses - Courses offered by Center for Teaching Education and all Academic Programs […] International College, D-School, School of Political Science and Economics and Center for General Education are not open for the exchange students to apply. » ([page officielle](https://isss.ntu.edu.tw/wp-content/uploads/2025/12/Fact-Sheet-2025-2026_1119.pdf), lue le 24 décembre 2026).
- **Ce qui manque :** Le printemps 2027 n’est pas encore publié. Les titres chinois ne sont pas lus, ni les lignes sans numéro de cours reconnu (activités étudiantes, « Undefined Curriculum Number »). Un cours peut avoir une limite de places ou d’année, écrite dans sa colonne « Limits ». Un cours rangé dans un programme fermé n’est pas proposé, même si un département ouvert le donne.

### National Taiwan University of Science and Technology (Taiwan Tech)
La recherche publique de cours, tous départements, pour l’automne 2026 et le printemps 2027. Les groupes d’un même cours sont réunis. [Liste officielle](https://querycourse.ntust.edu.tw/querycourse/) : automne 2026, printemps 2027 ; lue le 24 décembre 2026.
- **Qui peut les prendre :** « Bachelor: 9 credits. Students in the last year of bachelor’s level are allowed to take courses at the Master’s level. Master: 1 course. Students could take courses in different departments. » ([page officielle](https://www.oia.ntust.edu.tw/var/file/60/1060/img/TaiwanTechExchangeInfoSheet2026-2027(updatedApril1,2026).pdf), lue le 24 décembre 2026).
- **Ce qui manque :** Les cours de maîtrise sont ouverts à la dernière année du bac seulement : le site les propose et les marque « Cycles supérieurs ». Les numéros 7000 et plus, au-delà de la maîtrise, ne sont pas proposés.

### Pohang University of Science and Technology
La liste publique des cours de POSTECH, tous les départements et les deux cycles, pour l'automne 2026 et le printemps 2027. Les titres anglais, les crédits, la langue et la catégorie viennent de cette liste. [Liste officielle](https://plms.postech.ac.kr/local/ubion/course/lists.php?lang=en) : automne 2026, printemps 2027 ; lue le 24 décembre 2026.
- **Qui peut les prendre :** « Subject to completion of pre-requisite courses, POSTECH does not have any restriction between cross-faculty or cross-level » ([page officielle](https://international.postech.ac.kr/user/admission/exchange/html/03.do), lue le 24 décembre 2026).
- **Ce qui manque :** Les préalables s'appliquent et ne sont pas lus. La liste ne dit pas les places offertes aux étudiants en échange ; les cours donnés en coréen sont compris, marqués comme n'étant pas en anglais. Un cours manque : « ST: Engineering ethics and communication » (CITE700B, automne 2026), qui porte le même code et le même groupe qu'un autre.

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
| Seoul National University | La seule liste complète est la recherche de cours du système d'inscription. Une file d'attente la précède, et notre lecteur ne la contourne pas. Un étudiant peut exporter toute la recherche en Excel depuis son navigateur : un lecteur pourra alors lire ce fichier (24 décembre 2026) | <https://sugang.snu.ac.kr/sugang/cc/cc100InterfaceSrch.action> <https://sugang.snu.ac.kr/sugang/co/co010.action> <https://en.snu.ac.kr/academics/resources/course_catalog> <https://oga.snu.ac.kr/students/incoming/exchange-program/> <https://likesnu.snu.ac.kr/usr/course/courseDetail.do> |
<!-- fin impossibles -->
