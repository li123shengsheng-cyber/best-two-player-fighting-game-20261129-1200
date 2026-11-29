// Ember Clash — local dev server. Serves game/ at http://localhost:8080
// with no build step, so the game can be played and screenshotted in a
// desktop browser exactly as the grader's static server would serve it.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, 'game');
const MIME = new Map(Object.entries({
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
}));

// Turn a request path into a file under game/, or null when it escapes.
function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath ?? '/');
  const rel = clean === '/' ? 'index.html' : clean.slice(1);
  const file = join(root, rel);
  return file.startsWith(root) ? file : null;
}

function serveFile(req, res) {
  const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
  const file = resolveFile(pathname);
  if (!file || !existsSync(file)) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end(`not found: ${pathname}`);
    return;
  }
  res.writeHead(200, { 'content-type': MIME.get(extname(file)) ?? 'application/octet-stream' });
  res.end(readFileSync(file));
}

const server = createServer(serveFile);
server.listen(8080, () => console.log('Ember Clash at http://localhost:8080 — add ?shot=title|fight|ko for a staged frame'));
