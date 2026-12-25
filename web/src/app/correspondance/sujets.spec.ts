import { describe, expect, it } from 'vitest';
import { sujetDe } from './sujets';

describe('sujetDe', () => {
  it.each([
    ['School of Computing', 'Informatique et IA'],
    ['AI Systems', 'Informatique et IA'],
    ['School of Electrical Engineering', 'Électrique et électronique'],
    ['Electronic and Computer Engineering', 'Électrique et électronique'],
    ['Mathematical Sciences', 'Mathématiques'],
    ['Mechanical Engineering', 'Génie et matériaux'],
    ['Graduate Institute of Civil Engineering,Computer-Aided Engineering Division', 'Génie et matériaux'],
    ['Dept. of Physics', 'Physique et chimie'],
    ['Physical Therapy', 'Vie et santé'],
    ['Bio and Brain Engineering', 'Vie et santé'],
    ['Geosciences', 'Environnement'],
    ['School of Business and Technology Management', 'Gestion et économie'],
    ['Agricultural Economics', 'Gestion et économie'],
    ['Industrial Design', 'Design, arts et culture'],
    ['Master Program for Integrated Circuit Design and Automation', 'Électrique et électronique'],
    ['School of Digital Humanities and Computational Social Sciences', 'Langues, droit et société'],
    ['Law, Economic & Financial Laws Division', 'Langues, droit et société'],
    ['Common Courses', 'Autres'],
    [null, 'Autres'],
  ])('%s : %s', (departement, sujet) => expect(sujetDe(departement)).toBe(sujet));
});
