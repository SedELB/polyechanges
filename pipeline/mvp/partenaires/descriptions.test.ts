import { describe, expect, it } from 'vitest';
import {
  langue,
  lireCurriculumSnuEce,
  lireFichePostech,
  lireFichesSnuCse,
  lireTableauKorea,
} from './descriptions.js';

describe('lecteurs des pages de descriptions', () => {
  it('Korea : code, titre, crédits puis description ; les notes « ※ » ne sont pas des descriptions', () => {
    const lus = lireTableauKorea([
      'Required courses | KECE 203 | Circuit Theory Ⅰ | This is a two-part course on basic linear electric circuits analysis.',
      'MATH161 | CALCULUS WITH LAB I | 3(4) | Derivatives and Integrals of First Derivative, Application of Integration',
      'Major Required | COSE213 | DATA STRUCTURE | 3(3) | ※ Must complete DATA STRUCTURE, COMPUTER ARCHITECTURE until 2015',
      'Section | Course No. | Course Name | Syllabus',
    ]);
    expect(lus.map((l) => l.code)).toEqual(['KECE203', 'MATH161']);
    expect(lus[1].texte).toBe('Derivatives and Integrals of First Derivative, Application of Integration');
  });

  it('POSTECH : objectifs (section 3) et plan (section 8) de la fiche du bon code, sans les coordonnées', () => {
    const fiche = [
      '2026년도 2학기 학과입문(컴공) (CSED100-01) 강의계획서',
      '2. 강의교수 정보',
      '이름 | Quelqu’un | 학과(전공) | 컴퓨터공학과',
      '3. 강의목표',
      'This class consists of a series of lectures with topics in computer science.',
      '4. 강의선수/수강필수사항',
      '8. 강의진도계획',
      '.',
      '9. 수업운영',
    ];
    const lu = lireFichePostech('CSED100', fiche);
    expect(lu).toEqual({ code: 'CSED100', texte: 'This class consists of a series of lectures with topics in computer science.', plan: null });
    expect(JSON.stringify(lu)).not.toMatch(/Quelqu/);
    expect(lireFichePostech('CSED101', fiche)).toBeNull();
  });

  it('SNU informatique : fiches coréenne et anglaise incluses dans la page', () => {
    const html =
      '$R[1]={code:"M1522.000800",credit:3,grade:3,studentType:"UNDERGRADUATE",ko:$R[2]={name:"시스템프로그래밍",description:"운영 체제",classification:"전공필수"},en:$R[3]={name:"Systems Programming",description:"This course gives a \\"practical\\" introduction.",classification:"RM"}}';
    expect(lireFichesSnuCse(html)).toEqual([
      {
        code: 'M1522.000800',
        credits: 3,
        ko: { name: '시스템프로그래밍', description: '운영 체제', classification: '전공필수' },
        en: { name: 'Systems Programming', description: 'This course gives a "practical" introduction.' },
      },
    ]);
  });

  it('SNU génie électrique : ligne « ↑ Top » suivie de la description, ou description sur la même ligne', () => {
    const lus = lireCurriculumSnuEce([
      'Introduction to Photonics 430.423↑ Top',
      'This course reviews the fundamentals of optics and laser principles.',
      'Machine Learning Fundamentals M2608.001300↑ Top',
      'Introduction to Electromagnetism with Practice 430.202B↑ Top',
      'Semiconductor | Advanced Digital Integrated Circuits430.534A We briefly overview deep sub-micron CMOS devices.',
      'NanobiotechnologyM2608.000400',
      'Advanced Electromagnetics 1430.734 This course will cover electromagnetics.',
    ]);
    expect(lus.map((l) => l.code)).toEqual(['430.423', '430.534A', '430.734']);
    expect(lus[1].texte).toBe('We briefly overview deep sub-micron CMOS devices.');
  });

  it('langue : « ko » dès qu’il y a du hangul', () => {
    expect(langue('본 과목은 생성모델')).toBe('ko');
    expect(langue('Generative models')).toBe('en');
  });
});
