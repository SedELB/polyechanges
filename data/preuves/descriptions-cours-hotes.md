# Descriptions des cours des universités partenaires

Produit par `npm run cours-hotes`. Règle du cahier (décision du 14 déc. 2026, n° 2) : chercher d’abord la
description de chaque cours sur les sites officiels (téléchargement poli : robots.txt, 4 s entre deux pages d’un
même hôte) ; un cours dont aucune page officielle ne publie la description garde `lienDescription: null`,
l’interface affiche « Description non disponible » et le cours est exclu du calcul (pas de comparaison sur le titre).
Une description n’est rattachée que par le code exact du cours, jamais par le titre.

| Université | Cours | Avec description | Sans description |
| --- | ---: | ---: | ---: |
| kaist-kr | 366 | 353 | 13 |
| korea-kr | 165 | 39 | 126 |
| postech-kr | 179 | 179 | 0 |
| snu-kr | 94 | 72 | 22 |

## Où les descriptions ont été cherchées

- **kaist-kr** : descriptions déjà dans la base (pages des cours de cs.kaist.ac.kr et ee.kaist.ac.kr, copies
  brutes dans data/raw/kaist-kr) ; aucune nouvelle page lue.
- **korea-kr** : les pages de cours des départements de génie électrique, de mathématiques et d’informatique
  ci-dessous. La page d’informatique ne publie que la liste des cours (sans description) ; sa version coréenne
  (cs.korea.edu/cs/under/computer_course.do) n’a pas répondu (délai dépassé, deux essais le 15 déc. 2026).
- **postech-kr** : la fiche de cours (« 강의계획서 », plms.postech.ac.kr/…/syllabusV.php) de la section listée de
  chaque cours ; sa section « 3. 강의목표 » (objectifs) est la description, « 8. 강의진도계획 » le plan. Une fiche
  sans objectifs compte comme sans description. Les coordonnées de l’enseignant ne sont pas lues.
- **snu-kr** : pages « Courses » du département d’informatique et « Curriculum » du département de génie
  électrique et informatique, puis catalogues PDF 2020 des départements (informatique, génie électrique,
  mathématiques, statistique ; premier cycle et cycles supérieurs).
  M2177.004300 : description coréenne gardée (fiche anglaise « Topics in Computer Systems », fiche coréenne « 딥러닝의 기초 » (titre publié du cours)).

## Pages officielles lues

| Université | Page | Consultée le | sha256 | Descriptions lues |
| --- | --- | --- | --- | ---: |
| korea-kr | https://ee.korea.ac.kr/eng/academics/courses.html | 2026-12-15T09:24:37.803Z | 002b058011e5 | 75 |
| korea-kr | https://math.korea.edu/math_en/undergraduate/course.do | 2026-12-15T09:24:42.081Z | f6505c7409ba | 43 |
| korea-kr | https://math.korea.edu/math_en/undergraduate/major.do | 2026-12-15T09:24:46.102Z | 9de6105ab565 | 0 |
| korea-kr | https://cs.korea.edu/en_cs/under/computer_course.do | 2026-12-15T09:24:50.471Z | 09ab22750bac | 1 |
| snu-kr | https://cse.snu.ac.kr/en/academics/undergraduate/courses | 2026-12-15T09:24:55.083Z | 52eb89c5b93d | 52 |
| snu-kr | https://cse.snu.ac.kr/en/academics/graduate/courses | 2026-12-15T09:24:59.043Z | aa33cb4e8944 | 60 |
| snu-kr | https://ece.snu.ac.kr/en/academics/undergraduate/curriculum | 2026-12-15T09:25:03.769Z | 72fcc4a27afb | 43 |
| snu-kr | https://ece.snu.ac.kr/en/academics/graduate/curriculum | 2026-12-15T09:25:09.056Z | 15dca2fe4f03 | 61 |
| snu-kr | https://en-cdn.snu.ac.kr/webdata/uploads/eng/file/2020/02/Computer_Science_and_Engineering.pdf | 2026-12-15T09:25:17.777Z | f67986eea312 | 61 |
| snu-kr | https://en-cdn.snu.ac.kr/webdata/uploads/eng/file/2020/02/Computer_Science_and_Engineering_grad.pdf | 2026-12-15T09:25:24.568Z | 48aa4b8ad83a | 42 |
| snu-kr | https://en-cdn.snu.ac.kr/webdata/uploads/eng/file/2020/02/Electrical_and_Computer_Engineering.pdf | 2026-12-15T09:25:28.986Z | 5cc2c96e3fac | 54 |
| snu-kr | https://en-cdn.snu.ac.kr/webdata/uploads/eng/file/2020/02/Electrical_Engineering_grad.pdf | 2026-12-15T09:25:33.729Z | 483caba4c64b | 104 |
| snu-kr | https://en-cdn.snu.ac.kr/webdata/uploads/eng/file/2020/02/Mathematical_Sciences.pdf | 2026-12-15T09:25:39.262Z | afedc76533af | 70 |
| snu-kr | https://en-cdn.snu.ac.kr/webdata/uploads/eng/file/2020/02/Mathmatical_Science_grad.pdf | 2026-12-15T09:25:43.113Z | 18375498fd25 | 54 |
| snu-kr | https://en-cdn.snu.ac.kr/webdata/uploads/eng/file/2020/02/Statistics.pdf | 2026-12-15T09:25:46.966Z | b7609e81bb1b | 46 |
| snu-kr | https://en-cdn.snu.ac.kr/webdata/uploads/eng/file/2020/02/Statistics_grad.pdf | 2026-12-15T09:25:52.005Z | efbee9cbe15c | 43 |
| postech-kr | 179 fiches de cours (syllabusV.php?id=…) | 2026-12-15T09:25:56.604Z → 2026-12-15T09:37:48.649Z | une par fiche | 179 |

## Cours sans description

### kaist-kr (13)

- CC.50010 — 전산응용개론 (cycles supérieurs)
- CS.49901 — 전산학 특강 I (premier cycle)
- CS.49902 — 전산학특강 Ⅱ (premier cycle)
- CS.89900 — 전산학특강 I (cycles supérieurs)
- CS.89901 — 전산학특강 II (cycles supérieurs)
- CS.89902 — 전산학 특강 lll (cycles supérieurs)
- CS.91000 — 졸업연구 (premier cycle)
- CS.91100 — 개별연구 (premier cycle)
- CS.91200 — 개별연구 (cycles supérieurs)
- CS.92100 — 논문연구(석사) (cycles supérieurs)
- CS.92200 — 논문연구(박사) (cycles supérieurs)
- CS.93100 — 세미나(석사) (cycles supérieurs)
- CS.93200 — 세미나(박사) (cycles supérieurs)

### korea-kr (126)

- AAA519 — DESIGN AND ANALYSIS OF ALGORITHMS (cycles supérieurs)
- AAA536 — INTRODUCTION TO VIRTUAL AND AUGMENTED REALITY (cycles supérieurs)
- AAA551 — PROGRAMMING LANGUAGE THEORY (cycles supérieurs)
- AAA607 — MOBILE COMPUTING (cycles supérieurs)
- AAA611 — OPERATING SYSTEM DESIGN (cycles supérieurs)
- AAA623 — SOFTWARE SECURITY (cycles supérieurs)
- AAA648 — DATA SECURITY CHALLENGE (cycles supérieurs)
- AAA652 — STOCHASTIC OPTIMIZATION FOR DYNAMIC SYSTEMS (cycles supérieurs)
- AAA705 — SOFTWARE TESTING AND QUALITY ASSURANCE (cycles supérieurs)
- AAA708 — APPLIED MICROPROCESSOR DESIGN (cycles supérieurs)
- AAA711 — ADVANCED EMBEDDED SYSTEM (cycles supérieurs)
- AAA715 — MALWARE (cycles supérieurs)
- AAA716 — CPS SECURITY OPERATION (cycles supérieurs)
- AAA740 — SPECIAL TOPICS IN ARTIFICIAL INTELLIGENCE (cycles supérieurs)
- COSE102 — COMPUTER PROGRAMMING II (premier cycle)
- COSE211 — DISCRETE MATHEMATICS (premier cycle)
- COSE212 — PROGRAMMING LANGUAGE (premier cycle)
- COSE213 — DATA STRUCTURE (premier cycle)
- COSE214 — ALGORITHMS (premier cycle)
- COSE215 — THEORY OF COMPUTATION (premier cycle)
- COSE221 — DIGITAL LOGIC DESIGN (premier cycle)
- COSE222 — COMPUTER ARCHITECTURE (premier cycle)
- COSE242 — DATA COMMUNICATIONS (premier cycle)
- COSE312 — COMPILER (premier cycle)
- COSE321 — COMPUTER SYSTEM DESIGN (premier cycle)
- COSE322 — SYSTEM PROGRAMMING (premier cycle)
- COSE341 — OPERATING SYSTEMS (premier cycle)
- COSE352 — SOFTWARE ENGINEERING (premier cycle)
- COSE354 — INFORMATION SECURITY (premier cycle)
- COSE361 — ARTIFICIAL INTELLIGENCE (premier cycle)
- COSE362 — MACHINE LEARNING (premier cycle)
- COSE371 — DATABASES (premier cycle)
- COSE405 — COMPUTER SCIENCE COLLOQUIUM (premier cycle)
- COSE407 — INDEPENDENT STUDY PROJECT (premier cycle)
- COSE419 — SOFTWARE VERIFICATION (premier cycle)
- COSE421 — EMBEDDED SYSTEMS (premier cycle)
- COSE432 — HUMAN COMPUTER INTERACTION (premier cycle)
- COSE441 — INTERNET PROTOCOLS (premier cycle)
- COSE451 — SOFTWARE SECURITY (premier cycle)
- COSE461 — NATURAL LANGUAGE PROCESSING (premier cycle)
- COSE474 — DEEP LEARNING (premier cycle)
- COSE490 — SPECIAL LECTURE FOR COMPUTER SCIENCE (premier cycle)
- CSAI202 — INTRODUCTION TO DEEP LEARNING (premier cycle)
- ECE502 — ADVANCED SEMICONDUCTOR DEVICE (cycles supérieurs)
- ECE503 — ADVANCED PATTERN RECOGNITION (cycles supérieurs)
- ECE505 — POWER SYSTEM STABILITY I (cycles supérieurs)
- ECE509 — ELECTROMECHANICAL ENERGY CONVERSION (cycles supérieurs)
- ECE511 — LINEAR SYSTEM (cycles supérieurs)
- ECE537 — OPTIMIZATION METHODS (cycles supérieurs)
- ECE632 — MONITORING AND DIAGNOSTICS FOR ENERGY CONVERSION SYSTEM (cycles supérieurs)
- ECE652 — ADVANCED COMPUTER SYSTEM ARCHITECTURE (cycles supérieurs)
- ECE660 — MOBILE COMMUNICATION SYSTEMS (cycles supérieurs)
- ECE666 — COMMUNICATION SIGNAL PROCESSING 2 (OFDM) (cycles supérieurs)
- ECE668 — INFORMATION THEORY (cycles supérieurs)
- ECE674 — UNDERSTANDING OF DEEP LEARNING (cycles supérieurs)
- ECE681 — ADJUSTABLE SPEED DRIVES (cycles supérieurs)
- ECE686 — SPECIAL TOPICS IN COMPUTER SYSTEMS (cycles supérieurs)
- ECE691 — ADVANCED SENSOR ENGINEERING (cycles supérieurs)
- ECE692 — BAYESIAN MACHINE LEARNING (cycles supérieurs)
- ECE694 — TOPICS OF NEW ELECTRONIC MATERIALS ENGINEERING (cycles supérieurs)
- ECE705 — ADVANCED TOPICS IN COMPUTER VISION (cycles supérieurs)
- ECE708 — POWER ELECTRONICS SYSTEM APPLICATIONS (cycles supérieurs)
- ECE714 — SPECIAL TOPICS IN PROCESSOR ARCHITECTURE (cycles supérieurs)
- ECE724 — MULTIPLE ANTENNA THEORY (cycles supérieurs)
- ECE736 — SPECIAL TOPICS IN CONTROL AND SYSTEM ENGINEERINGⅡ (cycles supérieurs)
- ECE738 — SOFT ROBOTICS (cycles supérieurs)
- ECE745 — ADVANCED DESIGN OF GENERATION NANO-PHOTONIC DEVICES (cycles supérieurs)
- ECE747 — GRID-CONNECTED POWER CONVERSION SYSTEM (cycles supérieurs)
- ECE756 — EFFICIENT AI AND HARDWARE DESIGN (cycles supérieurs)
- ECE803 — TECHNICAL WRITING IN ENGLISH (cycles supérieurs)
- KECE211 — CIRCUIT THEORY (premier cycle)
- KECE345 — MACHINE LEARNING AND INTELLIGENCE FOR ELECTRICAL ENGINEERS (premier cycle)
- KECE359 — ELECTRICAL ENERGY ENGINEERING (premier cycle)
- KECE440 — INTRODUCTION TO OPTOELECTRONICS (premier cycle)
- KECE448 — PLATFORM PROGRAMMING (premier cycle)
- MATH212 — ANALYSISⅡ WITH LAB (premier cycle)
- MATH292 — MATHEMATICS FOR AI (premier cycle)
- MATH491 — THEORETICAL MACHINE LEARNING (premier cycle)
- MTH501 — ALGEBRA I (cycles supérieurs)
- MTH505 — PROBABILITY I (cycles supérieurs)
- MTH614 — NUMERICAL ANALYSIS (cycles supérieurs)
- MTH618 — NUMERICAL PARTIAL DIFFERENTIAL EQUATION (cycles supérieurs)
- MTH701 — REPRESENTATION THEORY OF GROUPS (cycles supérieurs)
- MTH731 — THEORY OF PARTIAL DIFFERENTIAL EQUATIONS I (cycles supérieurs)
- MTH759 — ALGEBRAIC NUMBER THEORY II (cycles supérieurs)
- MTH801 — RESEARCH IN ALGEBRA I (cycles supérieurs)
- MTH811 — RESEARCH IN APPLIED MATHEMATICS I (cycles supérieurs)
- SEMI102 — ENGINEERING MATHEMATICS II (premier cycle)
- XAI501 — MACHINE LEARNING (cycles supérieurs)
- XAI503 — OPTIMIZATION THEORY (cycles supérieurs)
- XAI505 — CALCULUS (cycles supérieurs)
- XAI506 — DEEP LEARNING (cycles supérieurs)
- XAI507 — COMPUTER VISION (cycles supérieurs)
- XAI508 — NATURAL LANGUAGE PROCESSING (cycles supérieurs)
- XAI509 — AUTOMATIC SPEECH RECOGNITION (cycles supérieurs)
- XAI511 — NEURAL NETWORKS (cycles supérieurs)
- XAI518 — INFORMATION THEORY (cycles supérieurs)
- XAI519 — GENERATIVE ARTIFICIAL INTELLIGENCE (cycles supérieurs)
- XAI520 — ALGORITHM FOR AI (cycles supérieurs)
- XAI602 — COMPUTER VISION APPLICATION AND PRACTICE (cycles supérieurs)
- XAI603 — NATURAL LANGUAGE PROCESSING APPLICATION AND PRACTICE (cycles supérieurs)
- XAI604 — AUTOMATIC SPEECH RECOGNITION APPLICATION AND PRACTICE (cycles supérieurs)
- XAI606 — APPLICATIONS AND PRACTICE IN NEURAL NETWORKS (cycles supérieurs)
- XAI607 — ADVANCED DEEP LEARNING (cycles supérieurs)
- XAI608 — ADVANCED COMPUTER VISION (cycles supérieurs)
- XAI609 — ADVANCED NATURAL LANGUAGE PROCESSING (cycles supérieurs)
- XAI610 — ADVANCED AUTOMATIC SPEECH RECOGNITION (cycles supérieurs)
- XAI611 — ADVANCED BIG DATA ANALYSIS (cycles supérieurs)
- XAI612 — ADVANCED NEURAL NETWORK (cycles supérieurs)
- XAI613 — REINFORCEMENT LEARNING (cycles supérieurs)
- XAI616 — KNOWLEDGE BASED SYSTEM (cycles supérieurs)
- XAI617 — ARTIFICIAL INTELLIGENCE FOR HEALTHCARE (cycles supérieurs)
- XAI622 — GAME ARTIFICIAL INTELLIGENCE (cycles supérieurs)
- XAI624 — ADVANCED BAYESIAN MACHINE LEARNING (cycles supérieurs)
- XAI625 — REINFORCEMENT LEARNING APPLICATION AND PRACTICE (cycles supérieurs)
- XAI626 — ADVANCED REINFORCEMENT LEARNING (cycles supérieurs)
- XAI628 — DIGITAL TWIN (cycles supérieurs)
- XAI629 — INTELLIGENT MOBILITY (cycles supérieurs)
- XAI630 — META LEARNING (cycles supérieurs)
- XAI631 — ADVANCED META LEARNING (cycles supérieurs)
- XAI634 — EDGE NEURAL NETWORK (cycles supérieurs)
- XAI635 — AI SAFETY (cycles supérieurs)
- XAI636 — COPYRIGHT PROTECTION IN AI (cycles supérieurs)
- XAI638 — ADVANCED HEALTHCARE ARTIFICIAL INTELLIGENCE (cycles supérieurs)
- XAI639 — UNDERSTANDING DIGITAL DATA (cycles supérieurs)
- XAI707 — CREATIVE LEARNING PROJECT II (cycles supérieurs)

### postech-kr (0)

Aucun.

### snu-kr (22)

- 3341.715 — 대수학특강 : 디오판토스 해석 (cycles supérieurs)
- 400.018 — Creative Engineering Design (premier cycle)
- 430.610A — 고급전력시장이론 (cycles supérieurs)
- 430.759 — 통신공학특강 (cycles supérieurs)
- F31.104 — 수학 1 (premier cycle)
- F31.104L — 수학연습 1 (premier cycle)
- F31.105 — 수학 2 (premier cycle)
- F31.105L — 수학연습 2 (premier cycle)
- F31.108 — 미적분학의 첫걸음 (premier cycle)
- F31.113 — 경영학을 위한 수학 (premier cycle)
- F32.102 — 통계학 (premier cycle)
- M1407.000500 — 수학적 알고리즘 2 (cycles supérieurs)
- M1407.001600 — 대수학 특수 연구 : 정수론 관련 주제 (cycles supérieurs)
- M1407.002400 — 현대 계산수학 (cycles supérieurs)
- M1407.002500 — 측도이론과 확률 (premier cycle)
- M1407.002600 — 확률미분방정식 (premier cycle)
- M1407.004500 — 미분기하학 개론 (premier cycle)
- M1407.004600 — 현대기하학탐구 (premier cycle)
- M1407.005600 — 대수적위상수학 (cycles supérieurs)
- M2177.003100 — 딥러닝 (cycles supérieurs)
- M2608.001200 — Introduction to Data Communication Networks (premier cycle)
- M2608.002700 — 로봇학습 (cycles supérieurs)
