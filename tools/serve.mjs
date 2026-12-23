// Shows the game on this computer: node tools/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain',
  },
  site = join(import.meta.dirname, '..', 'site');
export const serve = (port = 0) =>
  new Promise((ok) => {
    const server = createServer(async (req, res) => {
      const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)),
        file = join(site, path.endsWith('/') ? `${path}index.html` : path);
      try {
        const body = await readFile(file);
        res
          .writeHead(200, {
            'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
            'cache-control': 'no-store',
          })
          .end(body);
      } catch {
        res.writeHead(404).end('not here');
      }
    });
    server.listen(port, '127.0.0.1', () =>
      ok({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }),
    );
  });
if (process.argv[1] === import.meta.filename)
  console.log(`Attic Showdown: ${(await serve(+(process.argv[2] ?? 8914))).url}`);
