// Lance tous les tests dans Chrome sans fenêtre, les cinq parties en même temps. Utilisé par GitHub à chaque envoi
// (.github/workflows/tests.yml). À la main : node tests/lancer.mjs (Node 22 ou plus ; CHROME=chemin si besoin).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/json', '.ts': 'text/plain; charset=utf-8' };
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const file = resolve(root, `.${path.endsWith('/') ? `${path}index.html` : path}`);
  try {
    if (!file.startsWith(root + sep)) throw new Error('hors du dossier');
    response.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
    response.end(await readFile(file));
  } catch { response.statusCode = 404; response.end(); }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://localhost:${server.address().port}/tests/`;

const text = (value) => value.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
async function run(name, page) {
  const profile = await mkdtemp(join(tmpdir(), 'suivi-'));
  // Temps virtuel : les attentes des tests passent en accéléré.
  const args = ['--headless=new', '--no-sandbox', '--disable-gpu', '--enable-unsafe-swiftshader', '--no-first-run', `--user-data-dir=${profile}`, '--window-size=1300,900', '--virtual-time-budget=900000', '--dump-dom', base + page];
  const html = await new Promise((done) => {
    const chrome = spawn(process.env.CHROME || 'google-chrome', args, { stdio: ['ignore', 'pipe', 'ignore'] });
    const chunks = [];
    const timer = setTimeout(() => chrome.kill('SIGKILL'), 240000);
    chrome.stdout.on('data', (chunk) => chunks.push(chunk));
    chrome.on('error', (error) => { console.error(error.message); done(''); });
    chrome.on('close', () => { clearTimeout(timer); done(Buffer.concat(chunks).toString()); });
  });
  const summary = text(/id="summary"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1] || 'aucun résultat');
  const failures = [...html.matchAll(/<tr class="ko">([\s\S]*?)<\/tr>/g)].map((match) => text(match[1].replace(/<\/td>/g, ' ')));
  const ok = /^✓ \d+ tests réussis/.test(summary) && !failures.length;
  console.log(`${ok ? 'OK    ' : 'ÉCHEC '} ${name} : ${summary}`);
  failures.forEach((failure) => console.log(`         ${failure}`));
  // Sur GitHub : l’échec s’affiche aussi dans le résumé de l’envoi, sans ouvrir le journal.
  if (!ok && process.env.GITHUB_ACTIONS) (failures.length ? failures : [summary]).forEach((failure) => console.log(`::error title=${name}::${failure.replace(/%/g, '%25').replace(/\r?\n/g, ' ')}`));
  return ok;
}
const results = await Promise.all([run('Calculs', 'calculs.html'), ...['Staff1', 'Staff2', 'Joueur', 'Lien'].map((part) => run(part, `parcours.html?partie=${part}`))]);
server.close();
process.exit(results.every(Boolean) ? 0 : 1);
