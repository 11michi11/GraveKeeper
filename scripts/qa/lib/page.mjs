// Builds a test page in memory and serves it, with the game's public assets, on a free port.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild'; // Installed with Vite.

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** `source` is a module that imports from paths relative to `scripts/qa`. */
export async function servePage(source) {
  const { outputFiles } = await build({
    stdin: { contents: source, resolveDir: path.join(ROOT, 'scripts/qa'), loader: 'ts' },
    bundle: true,
    write: false,
    outdir: 'out',
    format: 'iife',
    jsx: 'automatic',
    jsxImportSource: 'preact',
    define: { 'import.meta.env': '{"BASE_URL":"/"}' },
    logLevel: 'silent',
  });
  const files = new Map(
    outputFiles.map((file) => [file.path.endsWith('.css') ? '/qa.css' : '/qa.js', file.contents]),
  );
  files.set(
    '/',
    Buffer.from(
      '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">' +
        `${files.has('/qa.css') ? '<link rel=stylesheet href=/qa.css>' : ''}` +
        '<div id=game-root></div><div id=ui-root></div><script src=/qa.js></script>',
    ),
  );

  const types = { '/': 'text/html', '/qa.js': 'text/javascript', '/qa.css': 'text/css' };
  const publicDir = path.join(ROOT, 'public');
  const server = createServer(async (request, response) => {
    const url = decodeURIComponent(request.url.split('?')[0]);
    let body = files.get(url);
    if (!body) {
      const file = path.join(publicDir, path.normalize(url));
      body = file.startsWith(publicDir) ? await readFile(file).catch(() => null) : null;
    }
    if (!body) {
      response.statusCode = 404;
      response.end();
      return;
    }
    if (types[url]) response.setHeader('content-type', types[url]);
    response.end(body);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}/`,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
