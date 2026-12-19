import type { Server as HttpServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { SESSION_COOKIE_NAME, getSession, isAllowedRequestOrigin } from "./compiwerAuth.ts";
import { canAccessChannel, getState, getUser } from "./store.ts";
import type { VoiceParticipant } from "./types.ts";

interface ClientSocket {
  ws: WebSocket;
  userId: string;
  isAlive: boolean;
}

const globalHub = globalThis as typeof globalThis & {
  __operonWsClients?: Set<ClientSocket>;
  __operonVoiceState?: Map<string, VoiceParticipant>;
  __operonWss?: WebSocketServer;
};

const clients = (globalHub.__operonWsClients ??= new Set<ClientSocket>());
const voiceState = (globalHub.__operonVoiceState ??= new Map<string, VoiceParticipant>());

function parseCookieHeader(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function getOnlineUserIds(): string[] {
  const set = new Set<string>();
  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN) {
      set.add(c.userId);
    }
  }
  return Array.from(set);
}

export function getVoiceParticipants(): VoiceParticipant[] {
  return Array.from(voiceState.values());
}

export function broadcastEvent(event: string, payload: unknown, allowedUserIds?: Set<string>): void {
  const raw = JSON.stringify({ event, payload });
  for (const client of clients) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    if (allowedUserIds && !allowedUserIds.has(client.userId)) continue;
    client.ws.send(raw);
  }
}

export function broadcastToChannel(channelId: string, event: string, payload: unknown): void {
  const state = getState();
  const ch = state.channels[channelId];
  if (ch) {
    const srv = state.servers[ch.serverId];
    if (!srv) return;
    broadcastEvent(event, payload, new Set(srv.memberIds));
    return;
  }
  const dm = state.dms[channelId];
  if (dm) {
    broadcastEvent(event, payload, new Set(dm.participantIds));
  }
}

export function sendToUser(userId: string, event: string, payload: unknown): void {
  const raw = JSON.stringify({ event, payload });
  for (const client of clients) {
    if (client.userId === userId && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(raw);
    }
  }
}

export function attachWebSocketServer(server: HttpServer): void {
  if (globalHub.__operonWss) {
    globalHub.__operonWss.close();
  }

  const wss = new WebSocketServer({ server, path: "/ws" });
  globalHub.__operonWss = wss;

  const heartbeat = setInterval(() => {
    for (const c of clients) {
      if (!c.isAlive) {
        clients.delete(c);
        c.ws.terminate();
        continue;
      }
      c.isAlive = false;
      c.ws.ping();
    }
  }, 30_000);

  wss.on("close", () => clearInterval(heartbeat));

  wss.on("connection", (ws, req) => {
    const forwardedHost =
      typeof req.headers["x-forwarded-host"] === "string"
        ? req.headers["x-forwarded-host"]
        : undefined;
    if (
      req.headers.origin &&
      !isAllowedRequestOrigin(req.headers.origin, forwardedHost, req.headers.host)
    ) {
      ws.close(4003, "Forbidden origin");
      return;
    }

    const cookies = parseCookieHeader(req.headers.cookie);
    const session = getSession(cookies[SESSION_COOKIE_NAME]);
    if (!session || !session.operonUserId || !getUser(session.operonUserId)) {
      ws.close(4001, "Unauthorized");
      return;
    }

    const client: ClientSocket = {
      ws,
      userId: session.operonUserId,
      isAlive: true,
    };
    clients.add(client);

    ws.on("pong", () => {
      client.isAlive = true;
    });

    broadcastEvent("presence:update", {
      onlineUserIds: getOnlineUserIds(),
      voiceParticipants: getVoiceParticipants(),
    });

    ws.on("message", (rawData) => {
      let parsed: { type?: string; payload?: Record<string, unknown> };
      try {
        parsed = JSON.parse(rawData.toString("utf8")) as {
          type?: string;
          payload?: Record<string, unknown>;
        };
      } catch {
        return;
      }

      const type = parsed.type;
      const payload = parsed.payload || {};

      if (type === "typing") {
        const channelId = typeof payload["channelId"] === "string" ? payload["channelId"] : "";
        if (!channelId || !canAccessChannel(client.userId, channelId)) return;
        const sender = getUser(client.userId);
        if (sender && sender.settings?.privacy?.showTyping === false) return;
        broadcastToChannel(channelId, "typing:update", {
          channelId,
          userId: client.userId,
          isTyping: Boolean(payload["isTyping"]),
        });
      } else if (type === "voice:join") {
        const channelId = typeof payload["channelId"] === "string" ? payload["channelId"] : "";
        const ch = getState().channels[channelId];
        if (!ch || ch.type !== "voice" || !canAccessChannel(client.userId, channelId)) return;
        const entry: VoiceParticipant = {
          userId: client.userId,
          channelId,
          serverId: ch.serverId,
          muted: Boolean(payload["muted"]),
          deafened: Boolean(payload["deafened"]),
          screenSharing: Boolean(payload["screenSharing"]),
          streamQuality:
            payload["streamQuality"] === "4k60" || payload["streamQuality"] === "1440p60"
              ? payload["streamQuality"]
              : "1080p60",
          cameraOn: Boolean(payload["cameraOn"]),
          joinedAt: Date.now(),
        };
        voiceState.set(client.userId, entry);
        broadcastEvent("voice:state", { participants: getVoiceParticipants() });
      } else if (type === "voice:update") {
        const cur = voiceState.get(client.userId);
        if (!cur) return;
        if (typeof payload["muted"] === "boolean") cur.muted = payload["muted"];
        if (typeof payload["deafened"] === "boolean") cur.deafened = payload["deafened"];
        if (typeof payload["screenSharing"] === "boolean") cur.screenSharing = payload["screenSharing"];
        if (typeof payload["cameraOn"] === "boolean") cur.cameraOn = payload["cameraOn"];
        if (
          payload["streamQuality"] === "1080p60" ||
          payload["streamQuality"] === "1440p60" ||
          payload["streamQuality"] === "4k60"
        ) {
          cur.streamQuality = payload["streamQuality"];
        }
        broadcastEvent("voice:state", { participants: getVoiceParticipants() });
      } else if (type === "voice:leave") {
        voiceState.delete(client.userId);
        broadcastEvent("voice:state", { participants: getVoiceParticipants() });
      } else if (type === "soundboard:play") {
        const cur = voiceState.get(client.userId);
        const soundId = typeof payload["soundId"] === "string" ? payload["soundId"].slice(0, 32) : "";
        if (!cur || !soundId) return;
        const peers = new Set(
          Array.from(voiceState.values())
            .filter((p) => p.channelId === cur.channelId)
            .map((p) => p.userId),
        );
        broadcastEvent(
          "soundboard:play",
          { userId: client.userId, channelId: cur.channelId, soundId },
          peers,
        );
      } else if (type === "rtc:signal") {
        const targetUserId = typeof payload["targetUserId"] === "string" ? payload["targetUserId"] : "";
        const signal = payload["signal"];
        if (!targetUserId || !signal) return;
        const senderVoice = voiceState.get(client.userId);
        const targetVoice = voiceState.get(targetUserId);
        if (!senderVoice || !targetVoice || senderVoice.channelId !== targetVoice.channelId) return;
        sendToUser(targetUserId, "rtc:signal", {
          fromUserId: client.userId,
          channelId: senderVoice.channelId,
          signal,
        });
      }
    });

    ws.on("close", () => {
      clients.delete(client);
      const stillConnected = Array.from(clients).some((c) => c.userId === client.userId);
      if (!stillConnected) {
        voiceState.delete(client.userId);
      }
      broadcastEvent("presence:update", {
        onlineUserIds: getOnlineUserIds(),
        voiceParticipants: getVoiceParticipants(),
      });
    });
  });
}
