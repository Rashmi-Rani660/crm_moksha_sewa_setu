"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { MessageSquareText, Mic, MicOff, Phone, PhoneOff, X } from "lucide-react";
import { useOpsMe } from "@/ops/lib/useOpsMe";
import { closeTeamSocket, teamApi, teamSocket, type TeamMessage } from "@/ops/lib/teamLive";
import { acceptCall, attachCalls, getCallState, hangUp, rejectCall, subscribeCall, toggleMute, type CallState } from "@/ops/lib/teamCall";
import { useAlarmBell } from "./alertBell";

/** The case manager's chat page (Communication Hub → Team Chat & Calls). */
export const MANAGER_TEAM_PAGE = "/dashboard/admin/team-chat";

const SERVER_STATE = getCallState();
export const useCallState = (): CallState => useSyncExternalStore(subscribeCall, getCallState, () => SERVER_STATE);

function talkTime(since: number | null, now: number) {
  if (!since) return "00:00";
  const s = Math.max(0, Math.floor((now - since) / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

const STATUS: Partial<Record<CallState["phase"], string>> = {
  calling: "Calling…",
  ringing: "Ringing…",
  connecting: "Connecting…",
};

type Toast = { conversationId: string; name: string; text: string };

/**
 * Keeps a case manager connected to the team chat on every CRM page: incoming calls ring here (answer,
 * decline), a call in progress stays on screen while they move between pages, and a new message shows a
 * small notice that opens the chat.
 */
export default function ManagerTeamLive({ role }: { role: string }) {
  const me = useOpsMe();
  const router = useRouter();
  const pathname = usePathname();
  const active = Boolean(me?.isCaseManager) && role === "admin";
  const myId = me?.cmsUserId ?? "";
  const call = useCallState();
  const [toast, setToast] = useState<Toast | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    const socket = teamSocket();
    attachCalls(socket);
    const onMessage = async (p: { conversationId?: string; message?: TeamMessage }) => {
      if (!p?.conversationId || !p.message || p.message.senderId === myId) return;
      if (window.location.pathname.startsWith(MANAGER_TEAM_PAGE)) return; // the chat page shows it itself
      const list = await teamApi.conversations().catch(() => []);
      const name = list.find((c) => c.id === p.conversationId)?.peer?.name ?? "Team member";
      const text = p.message.kind === "text" ? p.message.text ?? "" : p.message.kind === "image" ? "📷 Photo" : "📎 File";
      setToast({ conversationId: p.conversationId, name, text });
    };
    socket.on("message:new", onMessage);
    return () => {
      socket.off("message:new", onMessage);
    };
  }, [active, myId]);

  // Signed out, or not a case manager any more: let go of the socket.
  useEffect(() => {
    if (me && !me.isCaseManager) closeTeamSocket();
  }, [me]);

  // Talk-time clock while a call is on.
  useEffect(() => {
    if (call.phase !== "active") return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [call.phase]);

  useAlarmBell(active && call.phase === "incoming");

  if (!active) return null;
  const onChatPage = pathname?.startsWith(MANAGER_TEAM_PAGE);
  const person = call.person;
  const showCall = call.phase !== "idle";

  return createPortal(
    <>
      {showCall && person ? (
        <div className="fixed bottom-3 right-3 z-[210] w-[300px] max-w-[calc(100vw-1.5rem)] overflow-hidden sm:bottom-5 sm:right-5 rounded-[12px] border border-[#c7d2fe] bg-white shadow-[0_14px_40px_rgba(15,23,42,0.3)]" role="dialog" aria-label="Call">
          <div className={`px-4 py-2 text-[11px] font-bold text-white ${call.phase === "incoming" ? "bg-emerald-700" : call.phase === "ended" ? "bg-slate-500" : "bg-[#293681]"}`}>
            {call.phase === "incoming" ? "Incoming call" : call.phase === "ended" ? call.endLabel : call.phase === "active" ? "On call" : STATUS[call.phase] ?? "Call"}
          </div>
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="flex h-[44px] w-[44px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eef1fb] text-[16px] font-bold text-[#293681]">
              {person.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={person.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                person.name.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-bold text-[#172762]">{person.name}</div>
              <div className="truncate text-[11px] text-slate-500">
                {person.role === "volunteer" ? "Volunteer" : person.designation || "Staff"}
                {call.phase === "active" ? ` · ${talkTime(call.connectedAt, now)}` : ""}
              </div>
            </div>
          </div>
          {call.phase === "ended" && call.endMessage ? <p className="px-4 pb-3 text-[11px] text-slate-600">{call.endMessage}</p> : null}
          {call.phase === "incoming" ? (
            <div className="flex gap-2 px-4 pb-4">
              <button type="button" onClick={rejectCall} className="flex h-[36px] flex-1 items-center justify-center gap-1 rounded-[8px] bg-red-600 text-[12px] font-bold text-white hover:bg-red-700">
                <PhoneOff size={14} /> Decline
              </button>
              <button type="button" onClick={() => void acceptCall()} className="flex h-[36px] flex-1 items-center justify-center gap-1 rounded-[8px] bg-emerald-600 text-[12px] font-bold text-white hover:bg-emerald-700">
                <Phone size={14} /> Answer
              </button>
            </div>
          ) : call.phase !== "ended" ? (
            <div className="flex gap-2 px-4 pb-4">
              <button
                type="button"
                onClick={toggleMute}
                className={`flex h-[36px] flex-1 items-center justify-center gap-1 rounded-[8px] border text-[12px] font-bold ${call.muted ? "border-amber-400 bg-amber-50 text-amber-800" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}
              >
                {call.muted ? <MicOff size={14} /> : <Mic size={14} />} {call.muted ? "Unmute" : "Mute"}
              </button>
              <button type="button" onClick={hangUp} className="flex h-[36px] flex-1 items-center justify-center gap-1 rounded-[8px] bg-red-600 text-[12px] font-bold text-white hover:bg-red-700">
                <PhoneOff size={14} /> End
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {toast && !onChatPage ? (
        <div className="fixed bottom-3 left-1/2 z-[205] flex w-[340px] max-w-[calc(100vw-1.5rem)] -translate-x-1/2 sm:bottom-5 items-start gap-3 rounded-[10px] border border-[#c7d2fe] bg-white px-4 py-3 shadow-[0_10px_30px_rgba(15,23,42,0.25)]" role="status">
          <MessageSquareText size={18} className="mt-[2px] shrink-0 text-[#293681]" />
          <button
            type="button"
            className="min-w-0 flex-1 text-left"
            onClick={() => {
              setToast(null);
              router.push(`${MANAGER_TEAM_PAGE}?c=${toast.conversationId}`);
            }}
          >
            <div className="text-[12px] font-bold text-[#172762]">New message from {toast.name}</div>
            <div className="truncate text-[11px] text-slate-600">{toast.text}</div>
          </button>
          <button type="button" onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-700" aria-label="Close">
            <X size={14} />
          </button>
        </div>
      ) : null}
    </>,
    document.body
  );
}
