"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, CheckCheck, FileText, MapPin, Paperclip, Phone, Search, Send } from "lucide-react";
import { useSearchParams } from "@/ops/opsNavigation";
import { useOpsMe } from "@/ops/lib/useOpsMe";
import { teamApi, teamSocket, type TeamConversation, type TeamMessage, type TeamPerson } from "@/ops/lib/teamLive";
import { startCall } from "@/ops/lib/teamCall";
import { useCallState } from "@/ops/components/ManagerTeamLive";

const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

const timeOf = (ms: number) => new Date(ms).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const dayOf = (ms: number) => new Date(ms).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

function preview(c: TeamConversation, myId: string) {
  const m = c.lastMessage;
  if (!m) return "";
  const who = m.senderId === myId ? "You: " : "";
  return who + (m.kind === "text" ? m.text ?? "" : m.kind === "image" ? "📷 Photo" : m.kind === "location" ? "📍 Location" : "📎 File");
}

function Avatar({ person, size = 36 }: { person: TeamPerson | null; size?: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eef1fb] font-bold text-[#293681]"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {person?.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        (person?.name ?? "?").slice(0, 1).toUpperCase()
      )}
    </div>
  );
}

const roleText = (p: TeamPerson | null) => (p ? (p.role === "volunteer" ? "Volunteer" : p.designation || "Staff") : "");

/**
 * Team Chat & Calls — a case manager's own chats with staff and volunteers, from the CRM. The same chats
 * the staff and volunteer apps show: messages, photos and files, read ticks, and an audio call button.
 * The people on the manager's cases come first.
 */
export default function ManagerTeamChatPage() {
  const me = useOpsMe();
  const myId = me?.cmsUserId ?? "";
  const params = useSearchParams();
  const call = useCallState();
  const [conversations, setConversations] = useState<TeamConversation[]>([]);
  const [contacts, setContacts] = useState<TeamPerson[]>([]);
  const [openId, setOpenId] = useState<string | null>(params.get("c"));
  const [messages, setMessages] = useState<TeamMessage[]>([]);
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [today] = useState(() => dayOf(Date.now()));
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const openRef = useRef<string | null>(openId);

  const loadLists = useCallback(async () => {
    try {
      const [conv, people] = await Promise.all([teamApi.conversations(), teamApi.contacts()]);
      setConversations(conv);
      setContacts(people);
      setError("");
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadThread = useCallback(async (id: string) => {
    try {
      const list = await teamApi.messages(id);
      if (openRef.current !== id) return;
      setMessages(list);
      await teamApi.read(id).catch(() => undefined);
      setConversations((cur) => cur.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
    } catch (e) {
      setError(errText(e));
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await loadLists();
    })();
  }, [loadLists]);

  useEffect(() => {
    openRef.current = openId;
    if (!openId) return;
    void (async () => {
      await loadThread(openId);
    })();
  }, [openId, loadThread]);

  // Live: new messages, read ticks, removed messages.
  useEffect(() => {
    const socket = teamSocket();
    const onNew = (p: { conversationId?: string; message?: TeamMessage }) => {
      if (!p?.conversationId || !p.message) return;
      const m = p.message;
      if (p.conversationId === openRef.current) {
        setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
        if (m.senderId !== myId) void teamApi.read(p.conversationId).catch(() => undefined);
      }
      setConversations((cur) => {
        const known = cur.find((c) => c.id === p.conversationId);
        if (!known) {
          void teamApi.conversations().then(setConversations).catch(() => undefined);
          return cur;
        }
        const updated: TeamConversation = {
          ...known,
          lastMessage: { senderId: m.senderId, kind: m.kind, text: m.text },
          lastMessageAt: m.at,
          unread: p.conversationId === openRef.current || m.senderId === myId ? 0 : known.unread + 1,
        };
        return [updated, ...cur.filter((c) => c.id !== p.conversationId)];
      });
    };
    const onRead = (p: { conversationId?: string; userId?: string }) => {
      if (p?.conversationId !== openRef.current || !p.userId) return;
      const reader = p.userId;
      setMessages((cur) => cur.map((m) => (m.readBy.includes(reader) ? m : { ...m, readBy: [...m.readBy, reader] })));
    };
    const onDelivered = (p: { conversationId?: string; messageIds?: string[]; userId?: string }) => {
      if (p?.conversationId !== openRef.current || !p.userId || !p.messageIds) return;
      const ids = new Set(p.messageIds);
      const to = p.userId;
      setMessages((cur) => cur.map((m) => (ids.has(m.id) && !m.deliveredTo.includes(to) ? { ...m, deliveredTo: [...m.deliveredTo, to] } : m)));
    };
    const onRemoved = (p: { conversationId?: string; messageId?: string }) => {
      if (p?.conversationId === openRef.current) setMessages((cur) => cur.map((m) => (m.id === p.messageId ? { ...m, removed: true, file: undefined } : m)));
    };
    socket.on("message:new", onNew);
    socket.on("conversation:read", onRead);
    socket.on("message:delivered", onDelivered);
    socket.on("message:removed", onRemoved);
    return () => {
      socket.off("message:new", onNew);
      socket.off("conversation:read", onRead);
      socket.off("message:delivered", onDelivered);
      socket.off("message:removed", onRemoved);
    };
  }, [myId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, openId]);

  const current = conversations.find((c) => c.id === openId) ?? null;
  const [openedPeer, setOpenedPeer] = useState<TeamPerson | null>(null);
  const peer = current?.peer ?? (openedPeer && openId ? openedPeer : null);

  const openWith = async (person: TeamPerson) => {
    const existing = conversations.find((c) => c.peer?.id === person.id);
    if (existing) {
      setOpenId(existing.id);
      return;
    }
    try {
      const conv = await teamApi.open(person.id);
      setOpenedPeer(person);
      setMessages([]);
      setOpenId(conv.id);
    } catch (e) {
      setError(errText(e));
    }
  };

  const sendText = async () => {
    const body = text.trim();
    if (!openId || !body) return;
    setBusy(true);
    try {
      const m = await teamApi.sendText(openId, body);
      setText("");
      setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
      if (!current) void loadLists();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const sendFile = async (file: File) => {
    if (!openId) return;
    setBusy(true);
    try {
      const m = await teamApi.sendFile(openId, file);
      setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
      if (!current) void loadLists();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const q = search.trim().toLowerCase();
  const match = (p: TeamPerson | null) => !q || Boolean(p && `${p.name} ${p.phone} ${p.designation} ${p.department}`.toLowerCase().includes(q));
  const chatPeers = new Set(conversations.map((c) => c.peer?.id));
  const caseTeam = useMemo(() => contacts.filter((p) => p.onMyCase), [contacts]);
  const others = useMemo(() => contacts.filter((p) => !p.onMyCase), [contacts]);
  const onCall = call.phase !== "idle" && call.phase !== "ended";

  const personRow = (p: TeamPerson) => (
    <button key={p.id} type="button" onClick={() => void openWith(p)} className="flex w-full items-center gap-2 px-3 py-[7px] text-left hover:bg-[#f5f7fc]">
      <Avatar person={p} size={30} />
      <div className="min-w-0">
        <div className="truncate text-[12px] font-semibold text-[#172762]">{p.name}</div>
        <div className="truncate text-[10.5px] text-slate-500">{roleText(p)}</div>
      </div>
    </button>
  );

  return (
    <div className="flex h-[calc(100dvh-150px)] min-h-[460px] w-full min-w-0 overflow-hidden rounded-[10px] border border-[#e1e5ec] bg-white text-[#182238] lg:h-[816px] lg:min-h-0">
      {/* People and chats */}
      <aside className={`${openId && peer ? "hidden md:flex" : "flex"} w-full shrink-0 flex-col border-[#eef0f4] md:w-[260px] md:border-r lg:w-[300px]`}>
        <div className="border-b border-[#eef0f4] p-3">
          <h1 className="text-[16px] font-bold text-[#293681]">Team Chat &amp; Calls</h1>
          <p className="text-[10.5px] text-slate-500">Chat with and call the staff and volunteers on your cases.</p>
          <label className="mt-2 flex h-[32px] items-center gap-2 rounded-[6px] border border-[#dbe1ea] px-2">
            <Search size={13} className="text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search people" className="w-full bg-transparent text-[12px] outline-none" />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading ? <p className="p-3 text-[11px] text-slate-500">Loading…</p> : null}
          {conversations.filter((c) => match(c.peer)).length ? <div className="px-3 pb-1 pt-3 text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Chats</div> : null}
          {conversations
            .filter((c) => match(c.peer))
            .map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setOpenId(c.id)}
                className={`flex w-full items-center gap-2 px-3 py-[8px] text-left ${c.id === openId ? "bg-[#eef3ff]" : "hover:bg-[#f5f7fc]"}`}
              >
                <Avatar person={c.peer} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12.5px] font-semibold text-[#172762]">{c.peer?.name ?? "Team member"}</span>
                    {c.lastMessageAt ? <span className="shrink-0 text-[9.5px] text-slate-400">{dayOf(c.lastMessageAt) === today ? timeOf(c.lastMessageAt) : dayOf(c.lastMessageAt)}</span> : null}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] text-slate-500">{preview(c, myId)}</span>
                    {c.unread ? <span className="shrink-0 rounded-full bg-emerald-600 px-[6px] text-[9.5px] font-bold text-white">{c.unread}</span> : null}
                  </div>
                </div>
              </button>
            ))}
          {caseTeam.filter((p) => !chatPeers.has(p.id) && match(p)).length ? (
            <div className="px-3 pb-1 pt-3 text-[9.5px] font-bold uppercase tracking-wider text-slate-400">On my cases</div>
          ) : null}
          {caseTeam.filter((p) => !chatPeers.has(p.id) && match(p)).map(personRow)}
          {others.filter((p) => !chatPeers.has(p.id) && match(p)).length ? (
            <div className="px-3 pb-1 pt-3 text-[9.5px] font-bold uppercase tracking-wider text-slate-400">All staff &amp; volunteers</div>
          ) : null}
          {others.filter((p) => !chatPeers.has(p.id) && match(p)).map(personRow)}
        </div>
      </aside>

      {/* The chat */}
      <section className={`${openId && peer ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
        {openId && peer ? (
          <>
            <header className="flex items-center justify-between gap-2 border-b border-[#eef0f4] px-2 py-[10px] sm:px-4">
              <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setOpenId(null)}
                  aria-label="Back to chats"
                  className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[6px] text-slate-600 hover:bg-slate-100 md:hidden"
                >
                  <ArrowLeft size={18} />
                </button>
                <Avatar person={peer} size={38} />
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-bold text-[#172762]">{peer.name}</div>
                  <div className="truncate text-[11px] text-slate-500">
                    {roleText(peer)}
                    {peer.phone ? ` · ${peer.phone}` : ""}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={onCall}
                onClick={() => void startCall(peer)}
                title={onCall ? "You are on a call" : "Audio call (their app rings)"}
                className="flex h-[34px] shrink-0 items-center gap-2 rounded-[8px] bg-emerald-600 px-3 text-[12px] font-bold text-white hover:bg-emerald-700 disabled:opacity-40 sm:px-4"
              >
                <Phone size={14} /> <span className="hidden sm:inline">Call</span>
              </button>
            </header>

            <div className="min-h-0 flex-1 space-y-[6px] overflow-y-auto bg-[#f6f8fc] px-2 py-3 sm:px-4">
              {!messages.length ? <p className="pt-6 text-center text-[11px] text-slate-500">No messages yet. Say hello.</p> : null}
              {messages.map((m, i) => {
                const mineMsg = m.senderId === myId;
                const newDay = i === 0 || dayOf(messages[i - 1].at) !== dayOf(m.at);
                const read = mineMsg && m.readBy.some((u) => u !== myId);
                const delivered = mineMsg && m.deliveredTo.some((u) => u !== myId);
                return (
                  <div key={m.id}>
                    {newDay ? <div className="my-2 text-center text-[10px] font-semibold text-slate-400">{dayOf(m.at)}</div> : null}
                    <div className={`flex ${mineMsg ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[85%] rounded-[10px] sm:max-w-[70%] px-3 py-[6px] text-[12.5px] shadow-[0_1px_1px_rgba(15,23,42,0.06)] ${
                          mineMsg ? "rounded-br-[3px] bg-[#dfe7ff] text-[#0f1b4d]" : "rounded-bl-[3px] bg-white text-[#182238]"
                        }`}
                      >
                        {m.removed ? (
                          <span className="italic text-slate-500">This file was removed</span>
                        ) : m.kind === "image" && m.file ? (
                          <a href={m.file.url} target="_blank" rel="noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={m.file.url} alt={m.file.name} className="max-h-[220px] rounded-[6px]" />
                          </a>
                        ) : m.file ? (
                          <a href={m.file.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 font-semibold text-[#293681] underline">
                            <FileText size={14} /> {m.file.name}
                          </a>
                        ) : m.kind === "location" && m.location ? (
                          <a href={m.location.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 font-semibold text-[#293681] underline">
                            <MapPin size={14} /> {m.location.title || "Location"}
                          </a>
                        ) : null}
                        {m.text ? <div className="whitespace-pre-wrap break-words">{m.text}</div> : null}
                        <div className="mt-[2px] flex items-center justify-end gap-1 text-[9.5px] text-slate-500">
                          {timeOf(m.at)}
                          {mineMsg ? read ? <CheckCheck size={12} className="text-sky-600" /> : delivered ? <CheckCheck size={12} /> : <Check size={12} /> : null}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <footer className="flex items-end gap-2 border-t border-[#eef0f4] px-2 py-[10px] sm:px-3">
              <input ref={fileRef} type="file" className="hidden" onChange={(e) => e.target.files?.[0] && void sendFile(e.target.files[0])} />
              <button
                type="button"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
                title="Send a photo or file"
                className="flex h-[38px] w-[38px] items-center justify-center rounded-[8px] border border-[#dbe1ea] text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                <Paperclip size={16} />
              </button>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendText();
                  }
                }}
                rows={1}
                placeholder="Type a message"
                className="max-h-[120px] min-h-[38px] flex-1 resize-none rounded-[8px] border border-[#dbe1ea] px-3 py-[9px] text-[12.5px] outline-none focus:border-[#293681]"
              />
              <button
                type="button"
                disabled={busy || !text.trim()}
                onClick={() => void sendText()}
                className="flex h-[38px] shrink-0 items-center gap-1 rounded-[8px] bg-[#293681] px-3 text-[12px] font-bold text-white hover:bg-[#1f2a66] disabled:opacity-40 sm:px-4"
              >
                <Send size={14} /> <span className="hidden sm:inline">Send</span>
              </button>
            </footer>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-6 text-center text-[12px] text-slate-500">
            Choose a person on the left to chat or call. Staff and volunteers on your cases are listed first.
          </div>
        )}
        {error ? <p className="border-t border-red-200 bg-red-50 px-4 py-2 text-[11px] text-red-700">{error}</p> : null}
      </section>
    </div>
  );
}
