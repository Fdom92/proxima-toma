// Sirve la versión construida en /proxima-toma/, igual que GitHub Pages
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const raiz = join(import.meta.dirname, '../dist/proxima-toma/browser');
const base = '/proxima-toma/';
const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};
const puerto = Number(process.env.PORT ?? 4300);

createServer(async (req, res) => {
  const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!ruta.startsWith(base)) return res.writeHead(302, { location: base }).end();
  let archivo = join(raiz, normalize(ruta.slice(base.length)));
  if (!archivo.startsWith(raiz)) return res.writeHead(403).end();
  try {
    if ((await stat(archivo)).isDirectory()) archivo = join(archivo, 'index.html');
    const cuerpo = await readFile(archivo);
    res
      .writeHead(200, {
        'content-type': tipos[extname(archivo)] ?? 'application/octet-stream',
        'cache-control': 'no-cache',
      })
      .end(cuerpo);
  } catch {
    res.writeHead(404).end('No encontrado');
  }
}).listen(puerto, () => console.log(`http://localhost:${puerto}${base}`));
