/**
 * WebSocket gateway. Stateless across nodes via Redis pub/sub:
 * - Client connects: ws://host/ws?shortId=abc123
 * - Server SUBSCRIBEs to `analytics:{shortId}` on a dedicated Redis subscriber
 * - When the analytics consumer publishes, all gateway nodes receive the message
 *   and forward it to their locally-connected sockets.
 *
 * One subscriber Redis connection per process; a per-channel ref count tracks
 * when to UNSUBSCRIBE.
 */
const WebSocket = require("ws");
const Redis = require("ioredis");
const url = require("url");
const config = require("../config");
const logger = require("../utils/logger");

function attach(httpServer) {
  const wss = new WebSocket.Server({ noServer: true });
  const sub = new Redis({ host: config.redis.host, port: config.redis.port });

  // channel -> Set<WebSocket>
  const channels = new Map();

  sub.on("message", (channel, message) => {
    const set = channels.get(channel);
    if (!set) return;
    for (const ws of set) {
      if (ws.readyState === WebSocket.OPEN) ws.send(message);
    }
  });

  httpServer.on("upgrade", (req, socket, head) => {
    const { pathname, query } = url.parse(req.url, true);
    if (pathname !== "/ws") {
      socket.destroy();
      return;
    }
    const shortId = (query.shortId || "").toString();
    if (!shortId) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.shortId = shortId;
      ws.channel = `analytics:${shortId}`;
      addSubscriber(ws);
      ws.on("close", () => removeSubscriber(ws));
      ws.on("error", () => removeSubscriber(ws));
      ws.send(JSON.stringify({ type: "connected", shortId }));
    });
  });

  function addSubscriber(ws) {
    let set = channels.get(ws.channel);
    if (!set) {
      set = new Set();
      channels.set(ws.channel, set);
      sub.subscribe(ws.channel).catch((err) => logger.error({ err }, "subscribe failed"));
    }
    set.add(ws);
  }

  function removeSubscriber(ws) {
    const set = channels.get(ws.channel);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) {
      channels.delete(ws.channel);
      sub.unsubscribe(ws.channel).catch(() => {});
    }
  }

  // Heartbeat to clean up dead connections
  setInterval(() => {
    wss.clients.forEach((ws) => {
      if (ws.isAlive === false) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);
  wss.on("connection", (ws) => {
    ws.isAlive = true;
    ws.on("pong", () => { ws.isAlive = true; });
  });

  logger.info("WebSocket gateway attached at /ws");
  return wss;
}

module.exports = { attach };
