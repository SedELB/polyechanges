import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface TestServer {
  base: string;
  userAgents: string[];
  hits: string[];
  /** Pages HTML servies à la demande : chemin (ex. `/page`) → contenu. Modifiable pendant le test. */
  pages: Map<string, string>;
  close(): Promise<void>;
}

export interface TestServerOptions {
  /** Contenu de robots.txt (défaut : tout est permis sauf /prive). */
  robotsTxt?: string;
  /** Statut de robots.txt aux `robotsFailures` premiers appels (ex. 429), puis 200. */
  robotsStatus?: number;
  robotsFailures?: number;
}

/** Petit serveur local pour les tests : robots.txt, /catalogue, /prive/x, /pdf, /panne et des routes de panne. */
export async function startTestServer(options: TestServerOptions = {}): Promise<TestServer> {
  const userAgents: string[] = [];
  const hits: string[] = [];
  const appels = new Map<string, number>();
  const pages = new Map<string, string>();
  const server: Server = createServer((req, res) => {
    const path = req.url ?? '/';
    hits.push(path);
    const n = (appels.get(path) ?? 0) + 1;
    appels.set(path, n);
    const route = path.split('?')[0];
    userAgents.push(String(req.headers['user-agent'] ?? ''));
    if (path === '/robots.txt') {
      if (options.robotsStatus !== undefined && n <= (options.robotsFailures ?? Infinity)) {
        res.statusCode = options.robotsStatus;
        res.end('refus');
        return;
      }
      res.setHeader('content-type', 'text/plain');
      res.end(options.robotsTxt ?? 'User-agent: *\nDisallow: /prive\n');
    } else if (route === '/echo') {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        res.setHeader('content-type', 'text/plain');
        res.end(`${req.method} ${req.headers['content-type']} ${Buffer.concat(chunks).toString()}`);
      });
    } else if (route === '/session') {
      // Ouvre une session au premier passage ; ensuite, rend ce que le client envoie.
      if (n === 1) res.setHeader('set-cookie', ['JSESSIONID=abc; Path=/; HttpOnly', 'route=n1']);
      res.setHeader('content-type', 'text/plain');
      res.end(`${req.headers.cookie ?? 'aucun témoin'} | ${req.headers.accept}`);
    } else if (route === '/catalogue') {
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.end('<html><body>catalogue</body></html>');
    } else if (path === '/prive/x') {
      res.setHeader('content-type', 'text/html');
      res.end('secret');
    } else if (path === '/pdf') {
      res.setHeader('content-type', 'application/pdf');
      res.end('%PDF-1.4 test');
    } else if (route === '/panne') {
      // 503 aux deux premiers appels de cette URL exacte, puis succès
      if (n <= 2) {
        res.statusCode = 503;
        res.end('indisponible');
      } else {
        res.setHeader('content-type', 'text/html');
        res.end('revenu');
      }
    } else if (route === '/trop-vite' || route === '/trop-vite-long') {
      // 429 au premier appel de cette URL exacte (Retry-After : 2 s, ou 120 s pour la variante longue), puis succès
      if (n === 1) {
        res.statusCode = 429;
        res.setHeader('retry-after', route === '/trop-vite' ? '2' : '120');
        res.end('trop de requêtes');
      } else {
        res.setHeader('content-type', 'text/html');
        res.end('servi');
      }
    } else if (route === '/toujours429') {
      res.statusCode = 429;
      res.end('trop de requêtes');
    } else if (route === '/toujours503') {
      res.statusCode = 503;
      res.end('indisponible');
    } else if (route === '/reseau') {
      // coupe la connexion au premier appel de cette URL exacte, puis succès
      if (n === 1) {
        req.socket.destroy();
      } else {
        res.setHeader('content-type', 'text/html');
        res.end('rétabli');
      }
    } else if (route === '/gros-declare') {
      res.setHeader('content-type', 'text/plain');
      res.setHeader('content-length', '1000');
      res.end('x'.repeat(1000));
    } else if (route === '/gros-continu') {
      // pas de content-length : corps en morceaux
      res.setHeader('content-type', 'text/plain');
      res.write('x'.repeat(600));
      res.end('x'.repeat(600));
    } else if (route === '/suspendu') {
      // ne répond jamais
    } else if (route === '/corps-suspendu') {
      // envoie les en-têtes puis laisse le corps en suspens
      res.setHeader('content-type', 'text/html');
      res.setHeader('content-length', '100');
      res.write('debut');
    } else if (pages.has(route)) {
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.end(pages.get(route));
    } else {
      res.statusCode = 404;
      res.end('absent');
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    base: `http://127.0.0.1:${port}`,
    userAgents,
    hits,
    pages,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
