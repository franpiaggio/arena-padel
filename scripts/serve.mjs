// Serve only the playable files, keeping local dotfiles and Git metadata private.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const root = new URL('../', import.meta.url);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf'
};
const relay = process.argv.includes('--rooms')
  ? (await import('../server/local.js')).createRelay()
  : null;

const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  if (relay && path === '/api/room' && req.method === 'POST') {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 16384) return res.writeHead(413).end();
      chunks.push(chunk);
    }
    const result = await relay(new Request('http://localhost/api/room', {
      method: 'POST', headers: req.headers, body: Buffer.concat(chunks),
    }));
    res.writeHead(result.status, Object.fromEntries(result.headers));
    res.end(await result.text());
    return;
  }
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!/^(index\.html|style\.css|game\/[\w-]+\.js|assets\/[\w-]+\.svg|assets\/fonts\/[\w-]+\.ttf)$/.test(file)) {
    res.writeHead(404).end();
    return;
  }
  try {
    let data = await readFile(new URL(file, root));
    if (relay && file === 'index.html') {
      data = data.toString().replace('localRooms: false', 'localRooms: true');
    }
    res.writeHead(200, { 'Content-Type': types[extname(file)], 'Cache-Control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(Number(process.env.PORT || 8080), '127.0.0.1', () => {
  console.log(`Arena Padel · http://127.0.0.1:${server.address().port}/`);
});
