import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SourceLien } from './source';

describe('SourceLien', () => {
  const lien = (url: string) => {
    const f = TestBed.createComponent(SourceLien);
    f.componentRef.setInput('source', { url, consulteLe: '2000-01-01' });
    f.detectChanges();
    return (f.nativeElement as HTMLElement).querySelector('a')!;
  };

  it('ouvre la source dans un autre onglet, sans afficher la date de consultation', () => {
    const a = lien('https://example.org/exemple');
    expect(a.getAttribute('href')).toBe('https://example.org/exemple');
    expect(a.target).toBe('_blank');
    expect(a.textContent).not.toContain('2000');
  });

  it('mène au répertoire public de MoveOn, pas à l’adresse des données, qui n’affiche que « 0 »', () => {
    expect(lien('https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php').getAttribute('href')).toBe('https://polymtl.adv-pub.moveonca.com/report-page-3030/');
  });
});
