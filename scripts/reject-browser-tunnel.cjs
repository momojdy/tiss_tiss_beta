module.exports = function rejectBrowserTunnel(socket) {
  // CONNECT hands the socket to this listener. Chromium can reset it while closing the browser.
  socket.on('error', () => socket.destroy());
  socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
};
