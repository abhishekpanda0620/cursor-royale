import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const HTML = 'text/html; charset=utf-8';
const JS = 'text/javascript; charset=utf-8';

// Only these files are ever served, so no request path reaches the disk.
const FILES = new Map([
  ['/', ['index.html', HTML]],
  ['/index.html', ['index.html', HTML]],
  ['/src/rules.js', ['src/rules.js', JS]],
  ['/src/bots.js', ['src/bots.js', JS]],
  ['/src/client.js', ['src/client.js', JS]],
]);

async function serveFile(req, res) {
  const reply = (status, text) => {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(text);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') return reply(405, 'Method not allowed');
  const file = FILES.get(req.url.split('?')[0]);
  if (!file) return reply(404, 'Not found');
  try {
    const body = await readFile(new URL(file[0], import.meta.url));
    res.writeHead(200, {
      'Content-Type': file[1],
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    reply(500, 'Could not read the file');
  }
}

export function createGameServer() {
  const server = http.createServer(serveFile);
  return {
    listen: (port) => new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, () => resolve(server.address().port));
    }),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const wanted = Number(process.env.PORT ?? 8080);
  try {
    const port = await createGameServer().listen(wanted);
    console.log(`Cursor Royale is running at http://localhost:${port}`);
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    console.error(`Port ${wanted} is in use. Try: PORT=8081 npm start`);
    process.exitCode = 1;
  }
}
