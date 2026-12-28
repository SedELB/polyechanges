import { describe, expect, it } from 'vitest';
import { champ, champLivre, evaluationDe, langueDe, lisible, motifsDesNoms, natureEvaluation, parLangue, sansPersonnes, semainesDe, separerNoms } from './nettoyage.js';

describe('texte lisible', () => {
  it('retire balises, entités et caractères parasites', () => {
    expect(lisible('A&amp;B<br/>C\u00a0 D\u200b\r\n\r\n\r\n\uf0b7 E&#39;s')).toBe("A&B\nC D\n\n• E's");
    expect(lisible('if x < 3 and y > 4')).toBe('if x < 3 and y > 4');
    expect(lisible(null)).toBe('');
  });
  it('ne garde pas un champ vide ou un simple renvoi au fichier joint', () => {
    for (const t of ['', ' - ', 'N/A', '없음', 'TBA', '추후 공지', 'See the attached syllabus.', '첨부파일 참조', 'Given in the syllabus file', 'See the course webpage.', 'Please look at the following course home page:', 'Tentative schedule:', '대외비']) expect(champ(t)).toBeNull();
    expect(champ('Students see the attached code and rewrite the scheduler of a small operating system in the C language over the term.')).not.toBeNull();
  });
});

describe('retrait des personnes', () => {
  const noms = motifsDesNoms(['홍길동', 'Hong, Gildong', 'Cheolsu Kim,Young-Hee Lee', 'Martin J Doe']);
  it('sépare les noms publiés', () => {
    expect(separerNoms('Kim, Cheolsu/Lee, Younghee')).toEqual(['Kim, Cheolsu', 'Lee, Younghee']);
    expect(separerNoms('Cheolsu Kim,Young-Hee Lee')).toEqual(['Cheolsu Kim', 'Young-Hee Lee']);
    expect(separerNoms('김철수, 이영희')).toEqual(['김철수', '이영희']);
  });
  it('retire toutes les façons d’écrire un nom', () => {
    for (const n of ['Hong, Gildong', 'Gildong Hong', 'Gil-Dong HONG', 'Hong Gil Dong', '홍길동', 'Young Hee Lee', 'Cheolsu Kim', 'Martin Doe'])
      expect(sansPersonnes(`Taught by ${n} since 2020`, noms)).toBe('Taught by [nom] since 2020');
    expect(sansPersonnes('Lectures by Prof. Hong Gil Dong and Dr. Smith on graphs', [])).toBe('Lectures by [nom] on graphs');
    expect(sansPersonnes('홍길동 교수의 강의', [])).toBe('[nom] 교수의 강의');
    expect(sansPersonnes('모영희 교수 (포스텍), 최철수 CTO, 이영희 조교에게', [])).toBe('[nom] 교수 (포스텍), [nom] CTO, [nom] 조교에게');
  });
  it('retire les conférenciers invités, pas les mots qui précèdent un titre', () => {
    expect(sansPersonnes('1. 홍길동 aSSIST 이사장\n2. 김철수 대표\n3. 이영희 고려대학교 부교수\n4. 박철수 변리사(특허)', [])).toBe('1. [nom] aSSIST 이사장\n2. [nom] 대표\n3. [nom] 고려대학교 부교수\n4. [nom] 변리사(특허)');
    for (const t of ['기업의 사회적 책임', '고전문학사의 대표', '도구로 책임', '윤리와 국가의 책임\n다음 주', '서울대 경영대 학장', '권리와 책임, 의무', '강독을 통해 대표 작품']) expect(sansPersonnes(t, [])).toBe(t);
  });
  it('retire un invité japonais ou chinois absent de la liste des professeurs, pas les mots qui l’entourent', () => {
    const lu = (t: string) => sansPersonnes(t, []);
    expect(lu('第3回 地質（担当：架空） 岩石')).toBe('第3回 地質（担当：[nom]） 岩石');
    expect(lu('講師：架空 均（名古屋大学） 題目：原子力')).toBe('講師：[nom]（名古屋大学） 題目：原子力');
    expect(lu('專題演講 講師:王小明會計師(資誠)')).toBe('專題演講 講師:[nom]會計師(資誠)');
    expect(lu('理学研究科 架空太郎先生： 宇宙線')).toBe('理学研究科 [nom]先生： 宇宙線');
    for (const t of ['担当：学生による発表', '本課程教授學生資料結構', '高中老師可參考', '指導教授同意後選課', '担当の先生に相談']) expect(lu(t)).toBe(t);
  });
  it('retire une invitation à une réunion, avec le nom de la personne qui invite', () => {
    expect(sansPersonnes('창업과 법\nGildong Hong이(가) 예약된 Zoom 회의에 귀하를 초대합니다.\n한 번의 탭으로 오디오 회의에 참가\n+82231430000,,89860000000# 대한민국\n1주 강의', [])).toBe('창업과 법\n\n1주 강의');
    expect(champ('Please see https://exemple.test/plan')).toBeNull();
  });
  it('retire courriels, téléphones, liens et lignes de contact', () => {
    const t = 'Graph theory.\nE-mail: a.b@kaist.ac.kr\nOffice: E3-1 #1234\nTA: Kim Cheolsu (042-350-1234)\nZoom: https://kaist.zoom.us/j/123 passcode 99\nAsk me at c d @ snu.ac.kr or 02-880-1234 or +82 42 350 7777.\nTrees.';
    const r = sansPersonnes(t, []);
    expect(r).toMatch(/^Graph theory\./);
    expect(r).toMatch(/Trees\.$/);
    expect(r).not.toMatch(/@|\d{4}|zoom|Kim|Office/i);
  });
  it('garde les nombres qui ne sont pas des téléphones et les mots ordinaires', () => {
    for (const t of ['ISBN 978-0-13-600663-2', '2019-2020 edition', 'IEEE 802.11 and RFC 2616', '지도 교수', '정교수', '이 대표적인 사례', '문제의 대표적 사례', '전공이론 교수', '한국어 강사', 'Professor Emeritus of Dentistry', 'Contact mechanics of solids: theory', 'Telephone networks']) expect(sansPersonnes(t, noms)).toBe(t);
  });
  it('garde l’auteur d’un livre', () => {
    expect(champLivre('Remzi H. Arpaci-Dusseau, Operating Systems http://ostep.org')).toBe('Remzi H. Arpaci-Dusseau, Operating Systems');
  });
});

describe('langue', () => {
  it('reconnaît le coréen, même avec des termes anglais, et l’anglais', () => {
    expect(langueDe('운영체제의 process scheduling 및 memory 관리를 배운다')).toBe('ko');
    expect(langueDe('Operating systems (운영체제) are studied through labs, projects and readings.')).toBe('en');
  });
  it('sépare un texte écrit dans les deux langues', () => {
    const ko = '이 과목에서는 운영체제의 내부 구조와 최신 이론을 배운다. 수강생들은 관련 논문을 읽고 발표하며 운영체제와 연관된 프로젝트를 수행해야 한다. 유닉스의 구조와 발전도 다루며 실습을 병행한다.';
    const en = 'This course studies the internal structure of operating systems, focusing on UNIX, with research projects and discussions.';
    expect(parLangue(`${ko}\n\n${en}`)).toEqual([{ langue: 'ko', texte: ko }, { langue: 'en', texte: en }]);
    expect(parLangue(en)).toEqual([{ langue: 'en', texte: en }]);
  });
});

describe('intervenants entre parenthèses', () => {
  it('retire « (NOM Prénom) » et garde les termes techniques', () => {
    expect(champ('Part I (YAMAMI Taromo) Graphs. Part II (Hanaki MOKUME) Curves.')).toBe('Part I ([nom]) Graphs. Part II ([nom]) Curves.');
    const technique = 'Design (Verilog HDL), drugs (RNA Therapeutics), rules (Basel III), a weekly class (BYOD Seminar).';
    expect(champ(technique)).toBe(technique);
  });
  it('retire toute la liste quand trois noms japonais s’y suivent', () => {
    expect(champ('1) Soils (Taromo YAMAMI)\n2) Seeds (Hanaki MOKUME)\n3) Herds (Kenjiro SATOME)\n4) Data (Invented NOBODY)')).toBe('1) Soils ([nom])\n2) Seeds ([nom])\n3) Herds ([nom])\n4) Data ([nom])');
  });
  it('retire un nom publié collé au japonais ou écrit avec une apostrophe', () => {
    const noms = motifsDesNoms(['NOBODY INVENTED', 'Kenichiro Mokume']);
    expect(champ('Invented Nobody氏が担当します。 (Ken\'ichiro MOKUME)', noms)).toBe('[nom]氏が担当します。 ([nom])');
  });
});

describe('semaines', () => {
  it('lit « Week n », « n주차 » et les intervalles', () => {
    expect(semainesDe('Week 1: Intro\nWeek 2-3: Processes\n- fork\nWeek 4: Threads\nWeek 5: Midterm').map((s) => [s.numero, s.texte])).toEqual([
      [1, 'Intro'], [2, 'Processes\n- fork'], [3, 'Processes\n- fork'], [4, 'Threads'], [5, 'Midterm'],
    ]);
    expect(semainesDe('1주차: 소개\n2주차 프로세스\n3주. 스레드\n제4주 메모리').map((s) => s.texte)).toEqual(['소개', '프로세스', '스레드', '메모리']);
    expect(semainesDe('Week 1: a b Week 2: c d Week 3: e f Week 4: g h')).toHaveLength(4);
  });
  it('ne devine pas quand ce n’est pas un horaire', () => {
    expect(semainesDe('Three hours a week. 3 weeks of labs. 1. Intro 2. Graphs')).toEqual([]);
    expect(semainesDe('Week 7: Midterm\nWeek 15: Final')).toEqual([]);
  });
});

describe('évaluation', () => {
  it('lit les poids', () => {
    expect(evaluationDe('Midterm exam: 40%\nFinal exam: 40%\nHomework (every week): 15%\nAttendance: 5%').map((e) => [e.nature, e.poids])).toEqual([
      ['examen-intra', 40], ['examen-final', 40], ['devoirs', 15], ['presence', 5],
    ]);
    expect(evaluationDe('중간고사 30%, 기말고사 40%, 과제 20%, 출석 10%').map((e) => e.nature)).toEqual(['examen-intra', 'examen-final', 'devoirs', 'presence']);
    expect(evaluationDe('40% Project, 60% Final')).toHaveLength(2);
    expect(evaluationDe('At least 80% attendance is required')).toEqual([]);
    expect(evaluationDe('Attendance (20%) + Quiz (30%) + Final (50%)').map((e) => e.poids)).toEqual([20, 30, 50]);
    expect(evaluationDe('출석+과제물 (30%) 중간시험 (35%) 학기말시험 (35%)').map((e) => e.element)).toEqual(['출석+과제물', '중간시험', '학기말시험']);
    expect(evaluationDe('중간고사 (40%), 기말고사 (60%)\n\nMid-term exam(40%) final exam (60%)')).toHaveLength(2);
    expect(evaluationDe('Lab reports: 80%\nFinal project: 20%\n계 (Total): 100%').map((e) => e.nature)).toEqual(['laboratoire', 'projet']);
    expect(evaluationDe('Attendance 100%')).toHaveLength(1);
  });
  it('classe les éléments', () => {
    expect(natureEvaluation('Final project')).toBe('projet');
    expect(natureEvaluation('Lab reports')).toBe('laboratoire');
    expect(natureEvaluation('기말 보고서')).toBe('devoirs');
  });
});
