"use client";

import { useMemo, useState } from "react";
import Link from "@/ops/OpsLink";
import { ArrowUpRight, FileText, Image as ImageIcon, MessagesSquare, Mic, Video } from "lucide-react";
import { timeAgo } from "@/ops/components/chatbot/chatbotUtils";
import { PersonAvatar, Skeleton, WaitingBadge, useTeamData } from "@/ops/components/teamMessages/teamMessagesUi";
import { readableName, teamMessagesApi, type TeamConversation, type TeamShare } from "@/ops/lib/teamMessagesApi";

/*
 * Case detail → Team Chat: the staff-volunteer chats about this case and the files sent in them, in one place.
 * Until the backend has the admin team-chat API this shows example chats (marked Sample).
 */

const FILE_ICON = { photo: ImageIcon, video: Video, voice: Mic, document: FileText } as const;

export default function CaseTeamChat({ caseId }: { caseId: string }) {
  const [tab, setTab] = useState<"chats" | "files">("chats");
  const chats = useTeamData(`case-chats|${caseId}`, () => teamMessagesApi.conversations({}), [] as TeamConversation[]);
  const files = useTeamData(`case-files|${caseId}`, () => teamMessagesApi.shares({}), [] as TeamShare[]);
  const sample = chats.source === "sample";

  // Live: only what is about this case. Sample: the example chats have other case numbers, so a few are shown as examples.
  const caseChats = useMemo(() => {
    const own = chats.data.filter((c) => c.caseNos?.includes(caseId));
    return own.length || !sample ? own : chats.data.filter((c) => c.caseNos?.length).slice(0, 3);
  }, [chats.data, caseId, sample]);
  const caseFiles = useMemo(() => {
    const ids = new Set(caseChats.map((c) => c.id));
    return files.data.filter((f) => !f.unsharedAt && (f.caseNo === caseId || (sample && f.conversationId && ids.has(f.conversationId)))).slice(0, 12);
  }, [files.data, caseChats, caseId, sample]);
  const loading = chats.loading && !chats.data.length;

  return (
    <section className="overflow-hidden rounded-[7px] border border-[#e8e5df] bg-white" style={{ boxShadow: "rgba(27,31,35,0.08) 0 0 0 1px" }}>
      <header className="flex items-center gap-[8px] border-b border-[#e8e5df] bg-[#fafaf7] px-[12px] py-[8px]">
        <MessagesSquare size={13} className="text-[#293681]" />
        <h2 className="text-[10.5px] font-bold text-[#182342]">Team Chat</h2>
        {sample && <span className="rounded-[4px] border border-[#fcd34d] bg-[#fef9c3] px-[6px] py-[1px] text-[7.5px] font-bold text-[#92400e]">Sample</span>}
        <div className="ml-auto flex gap-[2px] rounded-[5px] border border-[#e8e5df] bg-white p-[2px]">
          {(["chats", "files"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-[4px] px-[8px] py-[2px] text-[8px] font-semibold ${tab === t ? "bg-[#293681] text-white" : "text-[#475569] hover:bg-slate-50"}`}
            >
              {t === "chats" ? `Chats (${caseChats.length})` : `Files (${caseFiles.length})`}
            </button>
          ))}
        </div>
        <Link href={`/team-messages/conversations?q=${encodeURIComponent(caseId)}`} className="flex items-center gap-[2px] text-[8px] font-semibold text-[#134698] hover:underline">
          All <ArrowUpRight size={10} />
        </Link>
      </header>

      {loading && (
        <div className="space-y-[8px] p-[12px]">
          <Skeleton className="h-[30px] w-full" />
          <Skeleton className="h-[30px] w-full" />
        </div>
      )}

      {!loading && tab === "chats" && (
        <div className="divide-y divide-[#f0f0ec]">
          {caseChats.map((c) => (
            <Link key={c.id} href={`/team-messages/conversations?id=${c.id}`} className="flex items-center gap-[9px] px-[12px] py-[8px] transition hover:bg-slate-50">
              <span className="flex -space-x-[8px]">
                <PersonAvatar person={c.participants[0]} size={24} />
                <PersonAvatar person={c.participants[1]} size={24} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[9px] font-bold text-[#182342]">
                  {c.participants[0].name} ↔ {c.participants[1].name}
                </span>
                <span className="block truncate text-[8px] font-medium text-slate-500">{c.lastMessage?.text || `${c.messageCount} messages`}</span>
              </span>
              {c.awaitingReply && <WaitingBadge since={c.awaitingReply.since} />}
              <span className="shrink-0 text-[7.5px] font-semibold text-slate-400">{timeAgo(c.lastMessageAt)}</span>
            </Link>
          ))}
          {caseChats.length === 0 && <p className="px-[12px] py-[14px] text-[8.5px] font-semibold text-slate-500">No staff-volunteer chat about this case yet.</p>}
        </div>
      )}

      {!loading && tab === "files" && (
        <div className="grid grid-cols-2 gap-[6px] p-[10px] sm:grid-cols-3">
          {caseFiles.map((f) => {
            const Icon = FILE_ICON[f.file.kind];
            return (
              <a
                key={f.id}
                href={f.file.url || `/team-messages/conversations?id=${f.conversationId ?? ""}`}
                target={f.file.url ? "_blank" : undefined}
                rel="noreferrer"
                className="flex items-center gap-[6px] rounded-[6px] border border-[#eef0f3] px-[7px] py-[6px] hover:border-[#293681]/30 hover:bg-slate-50"
              >
                <Icon size={13} className="shrink-0 text-[#293681]" />
                <span className="min-w-0">
                  <span className="block truncate text-[8px] font-semibold text-[#182342]">{readableName(f.file.name)}</span>
                  <span className="block truncate text-[7px] text-slate-500">
                    {f.sharedBy.name.split(" ")[0]} · {timeAgo(f.createdAt)}
                  </span>
                </span>
              </a>
            );
          })}
          {caseFiles.length === 0 && <p className="col-span-full py-[8px] text-[8.5px] font-semibold text-slate-500">No files shared in chats about this case.</p>}
        </div>
      )}
    </section>
  );
}
