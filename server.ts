import { createServer, ServerResponse } from 'node:http';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import chokidar from 'chokidar';
import { WebSocketServer } from 'ws';
import { transform } from 'esbuild';

const root = process.cwd();
const srcDir = path.join(root, 'src');
const publicDir = path.join(root, 'public');
const port = Number(process.env.PORT) || 5173;

const server = createServer(async (req, res) => {
  try {
    if (!req?.url || !req.headers.host) {
      return send(res, 400, 'Bad Request', 'text/plain');
    }

    const url = new URL(req.url, `http://${req.headers.host}`);
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === '/@hmr') {
      return send(res, 200, HMR_CLIENT_CODE, 'application/javascript; charset=utf-8');
    }

    if (pathname === '/' || pathname === '/index.html') {
      const file = path.join(publicDir, 'index.html');
      const html = await fs.readFile(file);
      return send(res, 200, html, 'text/html; charset=utf-8');
    }

    if (pathname.startsWith('/src/')) {
      const file = path.join(root, pathname);
      const ext = path.extname(file);
      const raw = await fs.readFile(file, 'utf8');

      if (ext === '.ts' || ext === '.js') {
        const result = await transform(raw, {
          loader: ext === '.ts' ? 'ts' : 'js',
          sourcemap: 'inline',
          format: 'esm',
          target: 'es2020',
          sourcefile: pathname
        });

        const injected =
`import { createHotContext as __createHotContext } from '/@hmr';
const __hot = __createHotContext(import.meta.url);
` + result.code.replace(/\bimport\.meta\.hot\b/g, '__hot');

        return send(res, 200, injected, 'application/javascript; charset=utf-8');
      }

      const buf = await fs.readFile(file);
      return send(res, 200, buf, getMIME(path.extname(file)));
    }

    const fromPublic = path.join(publicDir, pathname.slice(1));
    try {
      const st = await fs.stat(fromPublic);
      if (st.isFile()) {
        const buf = await fs.readFile(fromPublic);
        return send(res, 200, buf, getMIME(path.extname(fromPublic)));
      }
    } catch {
      // no-op
    }

    return send(res, 404, 'Not Found', 'text/plain');
  } catch (err) {
    console.error(err);
    return send(res, 500, String(err), 'text/plain');
  }
});

const wss = new WebSocketServer({ server, path: '/__hmr' });

function broadcast(data: any) {
  const msg = JSON.stringify(data);
  for (const client of wss.clients) {
    if ((client as any).readyState === 1) {
      client.send(msg);
    }
  }
}

wss.on('connection', (socket) => {
  socket.send(JSON.stringify({ type: 'connected' }));
});

const watcher = chokidar.watch([
  path.join(srcDir, '**/*'),
  path.join(publicDir, '**/*')
], {
  ignoreInitial: true
});

watcher.on('change', (file) => {
  const p = toUrl(file);
  if (p.endsWith('.html')) {
    broadcast({ type: 'reload' });
  } else {
    broadcast({ type: 'update', path: p });
  }
});

server.listen(port, () => {
  console.log(`mini-hmr dev server: http://localhost:${port}`);
});

function send(res: ServerResponse, code: number, body: string | Buffer, type?: string) {
  res.statusCode = code;
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  if (type) res.setHeader('Content-Type', type);
  res.end(body);
}

function getMIME(ext: string) {
  switch (ext) {
    case '.html':
      return 'text/html; charset=utf-8';
    case '.js':
    case '.ts':
      return 'application/javascript; charset=utf-8';
    case '.css':
      return 'text/css; charset=utf-8';
    case '.json':
      return 'application/json; charset=utf-8';
    case '.svg':
      return 'image/svg+xml';
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    default:
      return 'application/octet-stream';
  }
}

function toUrl(filePath: string) {
  const rel = path.relative(root, filePath).split(path.sep).join('/');
  return rel.startsWith('/') ? rel : '/' + rel;
}

const HMR_CLIENT_CODE = `
let socket;
const hotModules = new Map();

function connect() {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
  socket = new WebSocket(protocol + '://' + location.host + '/__hmr');

  socket.addEventListener('message', async (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.type === 'connected') {
      console.log('[mini-hmr] connected');
      return;
    }
    if (msg.type === 'reload') {
      location.reload();
      return;
    }
    if (msg.type === 'update') {
      const path = msg.path;
      const record = hotModules.get(path);
      if (!record || record.acceptCallbacks.length === 0) {
        console.log('[mini-hmr] no acceptor for', path, '-> reload');
        location.reload();
        return;
      }
      try {
        for (const fn of record.disposeCallbacks) {
          try { fn(); } catch (e) { console.error(e); }
        }
        const mod = await import(path + '?t=' + Date.now());
        for (const fn of record.acceptCallbacks) {
          try { fn(mod); } catch (e) { console.error(e); }
        }
        console.log('[mini-hmr] updated', path);
      } catch (e) {
        console.error('[mini-hmr] update failed -> reload', e);
        location.reload();
      }
    }
  });

  socket.addEventListener('close', () => {
    console.log('[mini-hmr] disconnected, retrying...');
    setTimeout(connect, 1000);
  });
}
connect();

export function createHotContext(url) {
  const key = new URL(url, location.href).pathname;
  let record = hotModules.get(key);
  if (!record) {
    record = { acceptCallbacks: [], disposeCallbacks: [] };
    hotModules.set(key, record);
  }
  return {
    accept(cb) { if (cb) record.acceptCallbacks.push(cb); },
    dispose(cb) { if (cb) record.disposeCallbacks.push(cb); },
    invalidate() { location.reload(); }
  };
}
`;
