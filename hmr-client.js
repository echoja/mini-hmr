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
