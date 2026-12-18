import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Hub } from './rooms.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'client', 'dist');
const dev = process.argv.includes('--dev');
const port = +process.env.PORT || 3000;
/** Đang chạy từ nhánh thử nghiệm thì giao diện gắn nhãn BETA để khỏi nhầm với bản chính. */
const beta = (() => { try { return execSync('git rev-parse --abbrev-ref HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() === 'beta'; } catch { return false; } })();
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.ico': 'image/x-icon',
};

/** Địa chỉ trong mạng nội bộ để bạn bè mở bằng trình duyệt. */
const VIRTUAL = /virtual|vethernet|vmware|wsl|docker|hyper-v|loopback|tailscale|zerotier|vpn/i;
export function lanAddresses() {
  const all = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    list.filter(a => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map(a => ({ address: a.address, virtual: VIRTUAL.test(name) })));
  const real = all.filter(a => !a.virtual);
  return (real.length ? real : all).map(a => a.address);
}

const isLocal = host => /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/.test(host || '');

let vite = null;
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/info') {
    // Chỉ lộ địa chỉ LAN cho người đang truy cập trong mạng nội bộ
    const lan = isLocal(req.headers.host) ? lanAddresses().map(a => `http://${a}:${port}`) : [];
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end(JSON.stringify({ lan, beta }));
  }
  if (vite) return vite.middlewares(req, res);
  let file;
  try { file = path.normalize(path.join(dist, decodeURIComponent(url.pathname))); } catch { res.writeHead(400); return res.end(); }
  if (file !== dist && !file.startsWith(dist + path.sep)) { res.writeHead(403); return res.end(); }
  if (!path.extname(file)) file = path.join(dist, 'index.html');
  try {
    const body = await readFile(file);
    const immutable = file.includes(`${path.sep}assets${path.sep}`);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Không tìm thấy');
  }
});

if (dev) {
  const { createServer } = await import('vite');
  vite = await createServer({ root: path.join(root, 'client'), server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
} else if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('Chưa có bản dựng. Hãy chạy "npm run build" trước.');
  process.exit(1);
}

const hub = new Hub();
const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
server.on('upgrade', (req, socket, head) => {
  if (new URL(req.url, 'http://x').pathname !== '/ws') return; // phần còn lại do Vite xử lý khi phát triển
  wss.handleUpgrade(req, socket, head, ws => {
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    hub.connect(ws);
  });
});
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
}, 15_000);

server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Cổng ${port} đang được dùng. Hãy tắt chương trình kia hoặc đặt PORT khác.` : e);
  process.exit(1);
});
server.listen(port, () => {
  console.log(`\n  Chiếu bài Ma Thuật đã sẵn sàng\n\n  Máy này:        http://localhost:${port}`);
  for (const a of lanAddresses()) console.log(`  Cùng mạng LAN:  http://${a}:${port}`);
  console.log('');
});
