"use client";

import { io, type Socket } from "socket.io-client";
import { API_BASE_URL as CRM_API_BASE_URL } from "@/lib/api/client";
import { accessToken } from "@/lib/api/authorized";
import { api } from "./api";

/**
 * A case manager's own chats and calls with staff and volunteers: the same team chat the staff and
 * volunteer apps use (/crm/ops/team-chat, /crm/ops/team-calls), as the manager's staff account, and the
 * same real-time socket (signed in with the CRM token instead of the app token).
 */

export interface TeamPerson {
  id: string;
  name: string;
  phone: string;
  designation: string;
  department: string;
  avatarUrl: string;
  role: "staff" | "volunteer";
  /** Works on one of my cases. */
  onMyCase?: boolean;
}

export interface TeamConversation {
  id: string;
  peer: TeamPerson | null;
  lastMessage: { senderId: string; kind: string; text?: string } | null;
  lastMessageAt: number | null;
  unread: number;
}

export interface TeamMessage {
  id: string;
  conversationId: string;
  senderId: string;
  kind: "text" | "image" | "file" | "location" | string;
  text?: string;
  file?: { url: string; name: string; size: number; mimeType: string };
  location?: { title?: string; subtitle?: string; url?: string };
  deliveredTo: string[];
  readBy: string[];
  removed: boolean;
  at: number;
}

const fresh = { forceFresh: true } as const;

export const teamApi = {
  contacts: () => api.get<TeamPerson[]>("/team-chat/contacts", fresh),
  conversations: () => api.get<TeamConversation[]>("/team-chat/conversations", fresh),
  open: (userId: string) => api.post<TeamConversation>("/team-chat/conversations", { userId }),
  messages: (conversationId: string, before?: number) =>
    api.get<TeamMessage[]>(`/team-chat/conversations/${conversationId}/messages${before ? `?before=${before}` : ""}`, fresh),
  sendText: (conversationId: string, text: string) => api.post<TeamMessage>(`/team-chat/conversations/${conversationId}/messages`, { kind: "text", text }),
  sendFile: (conversationId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api.postForm<TeamMessage>(`/team-chat/conversations/${conversationId}/messages`, form, { timeoutMs: 120_000 });
  },
  read: (conversationId: string) => api.post<unknown>(`/team-chat/conversations/${conversationId}/read`),
  iceServers: () => api.get<{ iceServers: RTCIceServer[] }>("/team-calls/ice-servers", fresh),
};

const ORIGIN = (() => {
  try {
    return new URL(CRM_API_BASE_URL).origin;
  } catch {
    return "";
  }
})();

let socket: Socket | null = null;

/** The one team socket of this browser tab (connects on first use; a reconnect signs in with a fresh token). */
export function teamSocket(): Socket {
  if (!socket) {
    socket = io(ORIGIN, {
      path: "/socket.io",
      transports: ["websocket"],
      auth: (cb) => {
        accessToken()
          .then((crmToken) => cb({ crmToken }))
          .catch(() => cb({}));
      },
    });
  }
  return socket;
}

/** Signed out (or no longer a case manager): close the socket. */
export function closeTeamSocket() {
  socket?.disconnect();
  socket = null;
}
