"use client";

import { useState } from "react";
import { useCrmAccess } from "@/lib/api/useCrmAccess";
import { useCrmMutation } from "@/lib/api/useCrmMutation";
import { qs, useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, count, EMPTY, records, text, type CrmRecord } from "@/lib/crm/data";
import { humanize } from "@/lib/format";
import {
  UserFlowSteps,
  UserFrame,
  UserHeader,
  UserKVList,
  UserKpiRow,
  UserPanel,
  UserPill,
  useUserNotice,
  userInk,
  userInputCls,
  userOutlineBtn,
  userPrimaryBtn,
  userTextareaCls,
} from "@/components/dashboards/user/UserScreenKit";

const chatRows = [
  { id: "CHAT-014", subject: "Eligibility clarification", mode: "Human", tone: "green" as const, action: "Open", primary: true },
  { id: "CHAT-015", subject: "Document guidance", mode: "AI", tone: "blue" as const, action: "Review" },
];

export default function US017AiChatbot() {
  const { show, node } = useUserNotice();
  const { profile, can } = useCrmAccess();
  const mutation = useCrmMutation(show);
  const [selectedId, setSelectedId] = useState("");
  const [q, setQ] = useState("");
  const [modeFilter, setModeFilter] = useState("All");
  const [reply, setReply] = useState("");
  const [suggestion, setSuggestion] = useState<{ text: string; source: string } | null>(null);

  const assist = useCrmQuery<{ items?: CrmRecord[]; summary?: CrmRecord }>(
    can("communication.view") ? `/ai/assist/conversations${qs({ mode: modeFilter === "All" ? undefined : modeFilter.toUpperCase(), search: q.trim() || undefined })}` : null,
  );
  const usage = useCrmQuery<CrmRecord>(profile ? "/ai/assist/usage" : null);

  const items = records(assist.data?.items);
  const sum = assist.data?.summary;
  const rows = items.map((c) => {
    const mode = humanize(text(c.mode ?? "AI", ""));
    return {
      id: text(c.id),
      version: Number(c.version ?? 0),
      sessionNo: text(c.conversationNo ?? c.id),
      subject: text(c.subject ?? c.lastMessage ?? c.topic),
      mode,
      owner: text(at(c, "owner.name") ?? "AI"),
      lastVisitorMessage: text(c.lastMessage ?? c.lastVisitorMessage),
      tone: (/human/i.test(mode) ? "green" : "blue") as "green" | "blue",
      action: "Open",
      primary: /human/i.test(mode),
    };
  });
  const active = rows.find((r) => r.id === selectedId) ?? rows[0];

  async function sendReviewedReply() {
    if (!active || !reply.trim() || !can("communication.create") || mutation.busy) return;
    await mutation.run(`/comms/conversations/${active.id}/reply`, { body: { version: active.version, message: reply.trim() } }, "Reply sent.");
    setReply("");
    assist.reload();
  }
  async function suggestReply() {
    if (!active || !can("communication.create") || mutation.busy) return;
    const res = await mutation.run<{ suggestion?: string | null; sources?: string[]; note?: string }>(`/ai/assist/conversations/${active.id}/suggest`, { body: {} });
    if (!res) return;
    if (res.suggestion) {
      setSuggestion({ text: res.suggestion, source: (res.sources ?? []).join(", ") || "Approved SOP" });
      setReply(res.suggestion);
    } else {
      show(res.note || "No SOP covers this question.");
    }
  }
  async function reportIncorrect() {
    if (!active || !can("communication.view") || mutation.busy) return;
    const note = window.prompt("What was incorrect in the AI reply?")?.trim();
    if (!note) return;
    await mutation.run("/ai/assist/feedback", { body: { conversationId: active.id, kind: "INCORRECT_REPLY", note } }, "Feedback submitted for review.");
  }

  return (
    <UserFrame active="communication-hub">
      <UserHeader code="US-017" title="AI Chatbot & Human Assistance" />
      <UserKpiRow
        items={[
          { value: count(sum?.assigned ?? rows.length), label: "Assigned chats", tone: "blue" },
          { value: count(sum?.humanTakeover), label: "Human takeover", tone: "orange" },
          { value: count(sum?.urgentReview), label: "Urgent review", tone: "red", valueRed: true },
          { value: "Text", label: "Active mode", tone: "blue" },
          { value: humanize(text(usage.data?.status ?? "OK", "")), label: "Usage limit status", tone: "purple" },
          { value: active?.mode ?? EMPTY, label: "Selected AI", tone: "orange" },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 lg:mt-[9px] lg:min-h-0 lg:flex-1 lg:[grid-template-rows:388fr_110fr] lg:gap-[12px]">
        <div className="grid min-h-0 grid-cols-1 gap-3 lg:[grid-template-columns:700fr_456fr] lg:gap-[12px]">
          <UserPanel title="Assigned chatbot conversations">
            <div className="flex gap-[8px]">
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search conversation"
                aria-label="Search conversation"
                className={`${userInputCls} flex-1`}
              />
              <select aria-label="Filter chatbot chats" value={modeFilter} onChange={(e) => setModeFilter(e.target.value)} className="h-[31px] w-[180px] rounded-[6px] border border-[#c9d2e0] bg-white px-[10px] text-[13.8px] text-[#1a1d36]">
                <option>All</option>
                <option>Human</option>
                <option>AI</option>
              </select>
            </div>

            <div className="mt-[10px] overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse">
                <thead>
                  <tr className="h-[29px] bg-[#e2e9f4] text-left text-[13.8px] font-medium text-[#1a1d36]">
                    <th className="px-[8px]">Session</th>
                    <th className="px-[8px]">Subject</th>
                    <th className="px-[8px]">Mode</th>
                    <th className="px-[8px]">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="h-[36px] border-b border-[#dce4ee] text-[14.2px] text-[#1a1d36]">
                      <td className="px-[8px]">{r.id}</td>
                      <td className="px-[8px]">{r.subject}</td>
                      <td className="px-[8px]">
                        <UserPill tone={r.tone}>{r.mode}</UserPill>
                      </td>
                      <td className="px-[8px]">
                        <button
                          type="button"
                          onClick={() => setSelectedId(r.id)}
                          className={r.primary ? userPrimaryBtn : userOutlineBtn}
                        >
                          {r.action}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-[8px] text-[13.8px] font-semibold text-[#1e43a8]">Usage &amp; escalation</p>
            <div className="mt-[2px]">
              <UserKVList
                rows={[
                  ["Voice / text", "Voice / text separately"],
                  ["Session duration", "02:35 · demo"],
                  ["AI cost", "Not loaded · demo"],
                  ["Source", "Approved SOP only"],
                ]}
              />
            </div>
            <div className="mt-[8px] flex flex-wrap gap-[7px]">
              <button type="button" onClick={() => show(usage.data ? `Used ${text(usage.data.used ?? 0)} / ${text(usage.data.limit ?? "∞")}` : EMPTY)} className={userPrimaryBtn}>Review usage</button>
              <button type="button" disabled={!active || !can("communication.view") || mutation.busy} onClick={reportIncorrect} className={userOutlineBtn}>Report incorrect reply</button>
            </div>
          </UserPanel>

          <UserPanel title={`Human assistance · ${active?.sessionNo ?? EMPTY}`}>
            <div className="rounded-[6px] border border-[#d0e0f5] bg-[#eef4fc] px-[10px] py-[7px]">
              <p className={`text-[13.8px] font-semibold ${userInk}`}>Visitor</p>
              <p className={`text-[13.8px] ${userInk}`}>{active?.lastVisitorMessage ?? EMPTY}</p>
            </div>
            <div className="mt-[6px] rounded-[6px] border border-[#cde6d4] bg-[#eaf7ee] px-[10px] py-[7px]">
              <p className={`text-[13.8px] font-semibold ${userInk}`}>AI suggestion · review</p>
              <p className={`text-[13.8px] ${userInk}`}>
                {suggestion?.text ?? "Click Suggest reply to fetch an SOP-grounded draft."}
              </p>
            </div>
            <div className="mt-[6px]">
              <UserKVList
                rows={[
                  ["Source", suggestion?.source ?? "Approved SOP only"],
                  ["AI auto-reply", <UserPill key="ar" tone="amber">{active?.mode ?? EMPTY}</UserPill>],
                  ["Current owner", active?.owner ?? EMPTY],
                ]}
              />
            </div>
            <textarea
              rows={2}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Write or dictate your reply"
              className={`${userTextareaCls} mt-[8px] h-[54px] resize-none`}
            />
            <div className="mt-[8px] flex flex-wrap gap-[6px]">
              <button type="button" disabled={!active || !can("communication.create") || mutation.busy} onClick={sendReviewedReply} className={userPrimaryBtn}>Send reviewed reply</button>
              <button type="button" disabled={!active || !can("communication.create") || mutation.busy} onClick={suggestReply} className={userOutlineBtn}>Escalate to Admin</button>
              <button type="button" disabled={!active || !can("communication.create") || mutation.busy} onClick={async () => { if (!active) return; await mutation.run(`/ai/assist/conversations/${active.id}/handback`, { body: { version: active.version } }, "Handed back to AI."); assist.reload(); }} className={userOutlineBtn}>Request AI resume</button>
            </div>
          </UserPanel>
        </div>

        <UserPanel title="Safety rules">
          <div className="rounded-[6px] border border-[#dce6f5] bg-[#eef4fc] px-[10px] py-[5px] text-[13.8px] text-[#1a1d36]">
            Human help remains available when AI limits are reached. No service promise before verification.
          </div>
          <div className="mt-[6px]">
            <UserFlowSteps steps={["Review", "Respond", "Link request", "Escalate if needed"]} />
          </div>
        </UserPanel>
      </div>
      {node}
    </UserFrame>
  );
}
