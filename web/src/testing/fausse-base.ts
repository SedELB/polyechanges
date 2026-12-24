import type { BaseComptes, Utilisateur } from '../app/compte/base';

/** Une base en mémoire, pour essayer les comptes sans Firebase. */
export class FausseBase implements BaseComptes {
  readonly comptes = new Map<string, unknown>();
  readonly demandes = new Map<string, Record<string, unknown>>();
  /** Ce qui a été écrit, dans l'ordre : `compte`, `1`, `-1` (effacé). */
  readonly ecrits: string[] = [];
  readonly appels: string[] = [];
  enPanne = false;
  present: Utilisateur | null = null;
  /** L'erreur de la prochaine connexion. */
  erreur: string | null = null;
  private dire: (u: Utilisateur | null) => void = () => undefined;

  constructor(present: Partial<Utilisateur> | null = null) {
    if (present) this.present = { id: 'camille', courriel: 'camille@exemple.ca', confirme: true, motDePasse: true, ...present };
  }

  suivre(dire: (u: Utilisateur | null) => void): void {
    this.dire = dire;
    dire(this.present);
  }
  entrer(u: Partial<Utilisateur> = {}): void {
    this.present = { id: 'camille', courriel: 'camille@exemple.ca', confirme: true, motDePasse: true, ...u };
    this.dire(this.present);
  }
  private async essayer(quoi: string): Promise<void> {
    this.appels.push(quoi);
    const code = this.erreur;
    this.erreur = null;
    if (code) throw Object.assign(new Error(code), { code });
  }
  async connecterGoogle(): Promise<void> {
    await this.essayer('google');
    this.entrer({ motDePasse: false });
  }
  async connecter(courriel: string): Promise<void> {
    await this.essayer('connecter');
    this.entrer({ courriel });
  }
  async creer(courriel: string): Promise<void> {
    await this.essayer('creer');
    this.entrer({ courriel, confirme: false });
  }
  oublier = (courriel: string): Promise<void> => this.essayer(`oublier ${courriel}`);
  renvoyerConfirmation = (): Promise<void> => this.essayer('renvoyer');
  relire = async (): Promise<Utilisateur | null> => this.present;
  async deconnecter(): Promise<void> {
    this.present = null;
    this.dire(null);
  }
  reconfirmer = (motDePasse: string | null): Promise<void> => this.essayer(`reconfirmer ${motDePasse === null ? 'google' : 'mot de passe'}`);
  async effacerCompte(): Promise<void> {
    this.appels.push('effacer');
    await this.deconnecter();
  }
  private reseau(): void {
    if (this.enPanne) throw new Error('pas de réseau');
  }
  async lire(id: string) {
    this.reseau();
    return structuredClone({ compte: this.comptes.get(id), demandes: this.demandes.get(id) ?? {} });
  }
  async ecrireCompte(id: string, contenu: object | null): Promise<void> {
    this.reseau();
    this.ecrits.push(contenu ? 'compte' : '-compte');
    if (contenu) this.comptes.set(id, structuredClone(contenu));
    else this.comptes.delete(id);
  }
  async ecrireDemande(id: string, numero: string, contenu: object | null): Promise<void> {
    this.reseau();
    this.ecrits.push(contenu ? numero : `-${numero}`);
    const { [numero]: _avant, ...autres } = this.demandes.get(id) ?? {};
    this.demandes.set(id, contenu ? { ...autres, [numero]: structuredClone(contenu) } : autres);
  }
}
