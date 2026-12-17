const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const rejectBrowserTunnel = require('./reject-browser-tunnel.cjs');

const types = {
  '.js': 'application/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

module.exports = function serveCensusExport(exportRoot) {
  const root = fs.realpathSync(exportRoot);
  const server = http.createServer((request, response) => {
    if (!request.url.startsWith('/') || request.url.startsWith('//')) {
      response.writeHead(403).end();
      return;
    }
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(response);
  });
  server.on('connect', (_request, socket) => rejectBrowserTunnel(socket));
  return server;
};
