import { describe, expect, it } from 'vitest';
import { creditsLabel, formatCount, languageLabel, resultCountLabel, sourceHost, termsLabel } from './format';

describe('formatCount et resultCountLabel', () => {
  it('espace insécable des milliers, à la française', () => {
    expect(formatCount(1492)).toBe('1 492');
    expect(formatCount(89)).toBe('89');
  });

  it('nombre de cours d’une recherche ; sans recherche ni filtre, le nombre seul', () => {
    expect(resultCountLabel(0)).toBe('Aucun cours trouvé');
    expect(resultCountLabel(1)).toBe('1 cours trouvé');
    expect(resultCountLabel(89)).toBe('89 cours trouvés');
    expect(resultCountLabel(1492, false)).toBe('1 492 cours');
  });
});

describe('fiche d’un cours', () => {
  it('crédits : système local ou ECTS, singulier sous 2, non publiés', () => {
    expect(creditsLabel(3, 'local')).toBe('3 crédits locaux');
    expect(creditsLabel(1, 'local')).toBe('1 crédit local');
    expect(creditsLabel(1.5, 'ECTS')).toBe('1,5 crédit ECTS');
    expect(creditsLabel(6, 'ECTS')).toBe('6 crédits ECTS');
    expect(creditsLabel(3, null)).toBe('3 crédits');
    expect(creditsLabel(1, null)).toBe('1 crédit');
    expect(creditsLabel(null, 'local')).toBe('Non publiés');
  });

  it('trimestres dans l’ordre de l’année ; aucun : non publié', () => {
    expect(termsLabel(['fall'])).toBe('Automne');
    expect(termsLabel(['spring', 'fall'])).toBe('Automne et printemps');
    expect(termsLabel([])).toBe('Non publié');
  });

  it('langue d’enseignement', () => {
    expect(languageLabel('en')).toBe('Anglais');
    expect(languageLabel('unknown')).toBe('Non publiée');
  });

  it('domaine de la source, sans « www. » ; rien pour une adresse illisible', () => {
    expect(sourceHost('https://www.ntu.example/catalog/CSIE3010')).toBe('ntu.example');
    expect(sourceHost('https://nol.ntu.edu.tw/nol/coursesearch/print_table.php?course_id=201%2010600')).toBe('nol.ntu.edu.tw');
    expect(sourceHost('pas une adresse')).toBeNull();
  });
});
