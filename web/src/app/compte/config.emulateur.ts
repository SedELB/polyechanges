import type { ConfigCompte } from './base';

/** Remplace `config.ts` avec `--configuration emulateur` : tout reste sur l'ordinateur. */
export const CONFIG: ConfigCompte | null = {
  projet: { projectId: 'demo-polyechanges', apiKey: 'demo', authDomain: 'demo-polyechanges.firebaseapp.com' },
  emulateur: { comptes: 'http://127.0.0.1:9099', base: { hote: '127.0.0.1', port: 8085 } },
};
