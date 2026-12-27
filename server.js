const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const PORT = process.env.PORT || 3000;
const KEY = process.env.KEY || require('crypto').randomBytes(8).toString('hex');
const pages = { '/': 'view.html', '/host': 'host.html' };

const server = http.createServer((req, res) => {
  const file = pages[req.url.split('?')[0]];
  if (!file) return res.writeHead(404).end('Not found');
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(path.join(__dirname, 'public', file)).pipe(res);
});

// Passes connection setup messages between the PC (host) and laptop (view)
const peers = {};
new WebSocketServer({ server }).on('connection', (ws, req) => {
  const q = new URL(req.url, 'http://x').searchParams;
  const role = q.get('role');
  if (q.get('key') !== KEY || !['host', 'view'].includes(role)) return ws.close(4001);
  peers[role]?.close(4000);
  peers[role] = ws;
  const send = (to, msg) => peers[to]?.readyState === 1 && peers[to].send(msg);
  if (peers.host && peers.view) send('host', JSON.stringify({ join: true }));
  ws.on('message', m => send(role === 'host' ? 'view' : 'host', m.toString()));
  ws.on('close', () => { if (peers[role] === ws) delete peers[role]; });
});

server.listen(PORT, () => {
  const name = process.env.CODESPACE_NAME;
  const base = name
    ? `https://${name}-${PORT}.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`
    : `http://localhost:${PORT}`;
  console.log(`Gaming PC: ${base}/host#${KEY}\nLaptop:    ${base}/#${KEY}`);
});
