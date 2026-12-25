import { describe, expect, it } from 'vitest';
import { enCours, lireLignes, ouvertEchange, sujetsVariables } from './korea-kr.js';

const ENTETE = ['학년도', '학기', '캠퍼스', '대학', '학과', '학수번호', '분반', '교과목명', '교과목명(영문)', '학점', '이론', '실습', '영어강의'];
const rangee = (code: string, college: string, titre: string, semestre = '2학기') => ['2026', semestre, '서울', college, '학과', code, '00', '제목(영강)', titre, '3', '3', '0', '●'];

describe('korea-kr', () => {
  it('lit une rangée et ferme les facultés de la règle', () => {
    const lignes = lireLignes([ENTETE, rangee('ABCD101', '공과대학', 'INVENTED COURSE(English)'), rangee('NRSG999', '간호대학', 'INVENTED CARE')]);
    const [a, b] = enCours(lignes, 'premier-cycle', new Map([['공과대학', 'College of Engineering']]), sujetsVariables(lignes));
    expect(a).toMatchObject({ id: 'ABCD101', titre: 'INVENTED COURSE', titreOriginal: '제목', departement: 'College of Engineering', credits: 3, heures: [3, 0], sessions: ['2026-3'], anglais: true });
    expect(ouvertEchange(a!)).toBe(true);
    expect(ouvertEchange(b!)).toBe(false);
    expect(ouvertEchange({ ...a!, niveau: 'cycles-superieurs' })).toBe(false);
    expect(ouvertEchange({ ...a!, titreOriginal: '현장실습Ⅰ' })).toBe(false);
    expect(ouvertEchange({ ...a!, titre: 'INVENTED SYNTHESIS' })).toBe(true);
    expect(ouvertEchange({ ...a!, titre: 'INVENTED THESIS' })).toBe(false);
    const [c] = enCours(lireLignes([[...ENTETE, '이수구분'], [...rangee('ABCD394', '이과대학', 'INVENTED TEACHING'), '교직(비사대)']]), 'premier-cycle', new Map(), new Set());
    expect(ouvertEchange(c!)).toBe(false);
  });

  it('refuse un semestre inconnu', () => {
    const lignes = lireLignes([ENTETE, rangee('ABCD101', '공과대학', 'INVENTED COURSE', '여름학기')]);
    expect(() => enCours(lignes, 'premier-cycle', new Map(), new Set())).toThrow(/session inconnue/);
  });
});
