import {
  AlertTriangle,
  Bell,
  ChartColumn,
  CheckCircle2,
  Clock,
  House,
  IndianRupee,
  Layers,
  Radio,
  UsersRound,
} from "lucide-react";
import {
  SCOPE3,
  bottom,
  btns,
  chat,
  chips,
  days,
  doc,
  info,
  k,
  kvd,
  list,
  meters,
  obtns,
  panel,
  reply,
  stack,
  tbl,
  top,
  top3,
} from "../dsl";
import type { Screen, ScreenView } from "../types";

/**
 * AD-021 … AD-030 — Compact Admin: communication hub, email, WhatsApp,
 * AI calling, chatbot & SMS, finance/procurement, donations, training/performance,
 * reports/SOPs, complaints/settings.
 */

const ad021Overview: ScreenView = {
  scope: "· Channel overview · Assigned scope only",
  kpis: [
    k("52", "Incoming today", "blue", ChartColumn),
    k("18", "Pending replies", "orange", Clock),
    k("03", "Missed callbacks", "orange", Clock),
    k("04", "Unassigned", "orange", Clock),
    k("01", "Delayed channel", "red", AlertTriangle),
    k("01", "SMS failed", "red", AlertTriangle),
  ],
  rows: [
    top(
      316,
      panel(
        "Unified Communication Dashboard",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search channel overview..." },
        tbl(
          ["Channel", "Received", "Pending", "Status"],
          [
            ["AI inbound calls", "12", "3", "g:Connected"],
            ["Official email", "8", "4", "g:Connected"],
            ["WhatsApp", "16", "6", "a:Delayed"],
            ["AI chatbot", "6", "1", "g:Connected"],
            ["Website", "2", "1", "g:Connected"],
            ["Staff app", "2", "1", "g:Connected"],
            ["Volunteer app", "2", "0", "g:Connected"],
            ["Social media", "2", "1", "g:Connected"],
            ["Google Ads", "2", "1", "g:Connected"],
            ["Manual intake", "0", "0", "g:Available"],
          ],
        ),
        btns("Assign conversation", "Open inbox", "Review failures"),
      ),
      panel(
        "Priority queue",
        kvd(
          ["Urgent cremation request", "Admin 01 · 02:14 elapsed"],
          ["Eligibility query", "Unassigned"],
          ["Document received", "User 07"],
          ["Missed callbacks", "03"],
          ["AI outbound callbacks", "03 due"],
        ),
        SCOPE3,
        kvd(["Unique requests", "Not yet reconciled"]),
        btns("Emergency callback", "Reassign", "Human takeover"),
        obtns("Convert to request"),
      ),
    ),
    bottom(
      174,
      panel("Incoming channel mix", meters(["Calls", 52, "12"], ["Email", 36, "8"], ["WhatsApp", 68, "16"], ["Chatbot", 28, "6"], ["Other", 44, "10"])),
      panel("Priority response queue", kvd(["Pending replies", "18"], ["Missed callbacks", "03"], ["Unassigned", "04"], ["WhatsApp", "a:Delayed"])),
      panel("AI usage & response", kvd(["Assigned", "92% · demo"], ["Within SLA", "85% · demo"], ["AI cost", "₹420 · today (demo)"], ["Failed SMS", "01"]), obtns("Review cost")),
    ),
  ],
};

const ad021Collab: ScreenView = {
  scope: "· Team collaboration · Assigned scope only",
  kpis: [
    k("52", "Incoming today", "blue", ChartColumn),
    k("18", "Pending replies", "orange", Clock),
    k("03", "Missed callbacks", "orange", AlertTriangle),
    k("04", "Unassigned", "orange", Clock),
    k("01", "Delayed channel", "red", Clock),
    k("01", "SMS failed", "red", AlertTriangle),
  ],
  rows: [
    top(
      316,
      panel(
        "Official team conversations",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search assigned team threads" },
        tbl(
          ["Thread", "Linked record", "Status"],
          [
            ["Field coordination", "MS-26-1101", "a:Reply due"],
            ["Document review", "MS-26-1100", "b:Open"],
            ["Shift handover", "TASK-026", "g:Acknowledged"],
          ],
        ),
      ),
      panel(
        "Field coordination · demo thread",
        chat(["in", "Please confirm the legal document review status."], ["out", "Clearance is pending. Do not dispatch before approval."]),
        reply("Write an internal note"),
        btns("Send internal message", "Attach official file", "Link case"),
        obtns("Assign owner"),
        info("Preview only · no message sent. Restricted records and file scanning required."),
      ),
    ),
    {
      h: 174,
      cols: 3,
      panels: [panel("Collaboration safeguards", kvd(["Visibility", "Assigned team only"], ["File access", "Case scope + malware scan"], ["Handover", "Acknowledgement required"], ["Retention", "Approved policy"]))],
    },
  ],
};

const ad024Inbound: ScreenView = {
  scope: "· Inbound & helpline · Assigned scope only",
  kpis: [
    k("12", "Calls received", "blue", ChartColumn),
    k("09", "Answered", "green", CheckCircle2),
    k("03", "Missed", "orange", AlertTriangle),
    k("02", "Human transfers", "pink", AlertTriangle),
    k("01", "Urgent queue", "red", AlertTriangle),
    k("03", "Callbacks due", "orange", Clock),
  ],
  rows: [
    top(
      316,
      panel(
        "AI Inbound Calling & Helpline",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search inbound & helpline..." },
        tbl(
          ["Call ID", "Caller", "Purpose", "Owner", "Status"],
          [
            ["CALL-031", "Family 01", "Cremation support", "User 07", "b:Open"],
            ["CALL-032", "Hospital desk", "Document enquiry", "User 08", "g:Answered"],
            ["CALL-033", "Family 02", "Urgent assistance", "Admin 01", "r:Escalated"],
            ["CALL-034", "Masked caller", "General enquiry", "Unassigned", "r:Missed"],
            ["CALL-035", "Family 03", "Eligibility", "User 09", "g:Answered"],
          ],
        ),
        btns("Accept transfer", "Create request", "Assign callback"),
      ),
      panel(
        "Selected call",
        kvd(["Caller", "Masked"], ["Consent notice", "Required"], ["Intent", "Free last rites"], ["AI confidence", "Review"], ["Transfer", "Human operator"]),
        chat(["in", "Caller: We need assistance with cremation."], ["out", "Operator: I will register the request and connect you to our team."]),
        kvd(["Call duration", "03:42 · demo"], ["Recording", "Off · consent pending"], ["Caller waiting", "00:38 · demo"]),
        obtns("Review active call", "Emergency transfer"),
      ),
    ),
    bottom(
      174,
      panel("Call outcome · today", meters(["Answered", 75, "9"], ["Missed", 25, "3"])),
      panel("Emergency response", kvd(["Urgent queue", "01"], ["Human transfers", "02"], ["Callbacks due", "03"], ["Timer", "02:14 elapsed · demo"]), obtns("Review urgent queue")),
      panel("Recording & usage", kvd(["Recording notice", "Required"], ["Transcript", "Masked"], ["Voice cost", "₹180 today · demo"], ["Playback", "Authorised only"]), obtns("Review transcript")),
    ),
  ],
};

const ad024Outbound: ScreenView = {
  scope: "· Outbound & callbacks · Assigned scope only",
  kpis: [
    k("03", "Callbacks due", "blue", ChartColumn),
    k("02", "Scheduled", "green", ChartColumn),
    k("01", "In progress", "orange", Clock),
    k("02", "Connected today", "purple", CheckCircle2),
    k("01", "Retry due", "green", ChartColumn),
    k("00", "Opt-out violations", "green", ChartColumn),
  ],
  rows: [
    top(
      316,
      panel(
        "AI Outbound Calling & Follow-ups",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search outbound & callbacks..." },
        tbl(
          ["Callback ID", "Purpose", "Due time", "Owner", "Status"],
          [
            ["CB-001", "Missed helpline call", "10:30", "User 07", "a:Due"],
            ["CB-002", "Document clarification", "11:00", "User 08", "b:Scheduled"],
            ["CB-003", "Case follow-up", "11:30", "User 09", "b:Scheduled"],
            ["CB-004", "Failed connection", "10:45", "User 07", "a:Retry"],
            ["CB-005", "Family update", "10:20", "Admin 01", "g:Completed"],
          ],
        ),
        btns("Schedule callback", "Review script", "Escalate"),
      ),
      panel(
        "Callback details",
        kvd(
          ["Case", "MS-26-1101"],
          ["Contact", "Masked"],
          ["Purpose", "Requested callback"],
          ["Consent", "Check recorded preference"],
          ["Attempts", "1 of 3 (demo policy)"],
          ["Retry countdown", "00:08:00 · demo"],
          ["Contact cap", "Policy enforced · demo"],
          ["Voice cost", "₹90 today · demo"],
        ),
        obtns("Review callback", "Retry policy"),
      ),
    ),
    bottom(
      174,
      panel("Callback calendar · demo", kvd(["27 Nov · 10:30", "Missed helpline"], ["27 Nov · 10:45", "Retry review"], ["27 Nov · 11:00", "Document follow-up"], ["27 Nov · 11:30", "Case update"])),
      panel("Call outcomes", meters(["Connected", 67, "2"], ["Retry due", 33, "1"], ["In progress", 33, "1"])),
      panel("Retry & consent", kvd(["Attempts", "Max 3 attempts · demo"], ["Opt-out", "Respect immediately"], ["Script", "Approved only"], ["Fallback", "Human operator"])),
    ),
  ],
};

const ad025Chatbot: ScreenView = {
  scope: "· Chatbot & takeover · Assigned scope only",
  kpis: [
    k("06", "Chats today", "blue", ChartColumn),
    k("02", "Active chats", "green", ChartColumn),
    k("01", "Human handover", "orange", ChartColumn),
    k("01", "Review required", "purple", Clock),
    k("04", "Resolved", "green", CheckCircle2),
    k("00", "Unassigned", "green", ChartColumn),
  ],
  rows: [
    top(
      316,
      panel(
        "AI Chatbot & Human Takeover",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search chatbot & takeover..." },
        tbl(
          ["Chat ID", "Intent", "Language", "Owner", "Status"],
          [
            ["BOT-001", "Free cremation help", "Hindi", "User 07", "b:Open"],
            ["BOT-002", "Eligibility question", "English", "AI", "g:Resolved"],
            ["BOT-003", "Legal document query", "Hindi", "Admin 01", "a:Review"],
            ["BOT-004", "Service coverage", "Hindi", "AI", "g:Resolved"],
            ["BOT-005", "Donation enquiry", "English", "AI", "g:Resolved"],
            ["BOT-006", "Family support", "Hindi", "AI", "g:Resolved"],
          ],
        ),
        btns("Take over chat", "Link request", "Flag response"),
      ),
      panel(
        "Selected conversation",
        kvd(["Mode", "Human review"], ["Source", "Approved SOP · demo ref SOP-004"], ["Language", "Hindi"], ["Escalation", "Legal query"], ["Budget", "Text / voice separate"]),
        chat(["in", "Can you help with last rites?"], ["out", "We can guide you through eligibility. Human review is required for legal questions."]),
        reply("Write a reply (preview only)"),
        btns("Review draft", "Link case"),
        kvd(["Session elapsed", "04:20 · demo"], ["Mode state", "AI paused · human review"]),
      ),
    ),
    bottom(
      174,
      panel("Conversation preview", doc("Family / AI · demo", ["Family: Can you help with last rites?", "AI: We can guide you through eligibility.", "Human review required for legal queries."])),
      panel("Quality & handover", kvd(["Human handover", "01"], ["Review required", "01"], ["Source", "Approved SOP · demo ref SOP-004"], ["Escalation", "Human operator"])),
      panel("Usage control", kvd(["Text cost", "₹75 today · demo"], ["Voice cost", "₹45 today · demo"], ["Limits", "Super Admin policy"], ["Budget fallback", "Human support"])),
    ),
  ],
};

const ad025Templates: ScreenView = {
  scope: "· Templates & outgoing SMS · Assigned scope only",
  kpis: [
    k("08", "Approved templates", "blue", ChartColumn),
    k("02", "Drafts", "green", ChartColumn),
    k("03", "SMS sent today", "orange", Clock),
    k("01", "Failed SMS", "red", AlertTriangle),
    k("02", "Review pending", "orange", Clock),
    k("02", "Languages", "green", ChartColumn),
  ],
  rows: [
    top(
      316,
      panel(
        "Communication Templates & Outgoing SMS",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search templates & outgoing sms..." },
        tbl(
          ["Template ID", "Channel", "Purpose", "Language", "Status"],
          [
            ["TPL-031", "SMS", "Request acknowledgement", "Hindi", "g:Approved"],
            ["TPL-032", "WhatsApp", "Document reminder", "English", "g:Approved"],
            ["TPL-033", "Email", "Case update", "Hindi", "g:Approved"],
            ["TPL-034", "SMS", "Task reminder", "English", "b:Draft"],
            ["TPL-035", "WhatsApp", "Service follow-up", "Hindi", "a:Review"],
          ],
        ),
        btns("Create draft", "Test preview", "Review delivery"),
      ),
      panel(
        "Template preview",
        kvd(["Name", "Request acknowledgement"], ["Version", "v2 approved"], ["Variables", "Name, request ID"], ["Audience", "Authorised recipient"], ["Publish", "Super Admin approval"]),
        SCOPE3,
        kvd(["Version comparison", "v1 → v2 · review"]),
        obtns("Preview template", "Review SMS delivery"),
      ),
    ),
    bottom(
      174,
      panel("Template preview · TPL-031", doc("Hindi preview · demo", ["नमो गंगे नमस्कार। आपका सेवा अनुरोध {request_id} प्राप्त हुआ है। सत्यापन के बाद हमारी टीम संपर्क करेगी।"])),
      panel("Variable mapping", kvd(["{request_id}", "Required"], ["{name}", "Optional / masked"], ["Language", "Hindi / English"], ["Test send", "Approved recipient"])),
      panel("SMS delivery · today", meters(["Submitted", 75, "3"], ["Failed", 25, "1"]), kvd(["Direction", "Outgoing only"], ["Retry", "Audited"], ["Delivered", "2 · demo"])),
    ),
  ],
};

const ad026Budget: ScreenView = {
  scope: "· Budget & approvals · Assigned scope only",
  kpis: [
    k("₹2.00 L", "Budget (demo)", "blue", IndianRupee),
    k("₹1.24 L", "Posted expenses", "green", IndianRupee),
    k("₹0.20 L", "Committed", "orange", IndianRupee),
    k("₹0.56 L", "Uncommitted", "purple", IndianRupee),
    k("04", "Pending approvals", "orange", Clock),
    k("02", "Expense approvals", "green", IndianRupee),
  ],
  rows: [
    top(
      316,
      panel(
        "Department Finance & Approval Monitoring",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search budget & approvals..." },
        tbl(
          ["Approval ID", "Category", "Amount", "Owner", "Status"],
          [
            ["APV-031", "Transport expense", "₹4,500", "Admin 01", "a:Pending"],
            ["APV-032", "Material expense", "₹3,000", "Admin 01", "a:Pending"],
            ["APV-035", "Expense review", "₹2,000", "Finance Admin", "g:Approved"],
          ],
        ),
        btns("Review approvals", "Request budget", "Escalate"),
      ),
      panel(
        "Budget and authority",
        kvd(["Scope", "Assigned department"], ["Budget period", "FY 2026–27"], ["Delegated limit", "₹5,000 / claim · demo only"], ["Payment release", "Separate"], ["Cash donations", "Not accepted"]),
        SCOPE3,
        stack("Budget breakdown · posted / committed / uncommitted", [62, "blue"], [10, "amber"], [28, "grey"]),
        obtns("Review invoice", "Return", "Escalate to AD-004"),
      ),
    ),
    bottom(
      174,
      panel("Department budget · FY", meters(["Posted (₹000)", 62, "124"], ["Committed (₹000)", 20, "20"], ["Uncommitted (₹000)", 35, "56"])),
      panel("Approval limits", kvd(["Approved budget", "₹2,00,000"], ["Uncommitted", "₹56,000"], ["Self approval", "Blocked"])),
      panel(
        "Decision queue",
        kvd(["Pending approvals", "04"], ["Expense approvals", "02"], ["Over limit", "Escalate"], ["Payment release", "Separate authority"], ["Budget breach", "Block if funds insufficient"], ["Over-limit claim", "Escalate · no self-approval"], ["Non-financial decisions", "AD-004 central queue"]),
      ),
    ),
  ],
};

const ad026Claims: ScreenView = {
  scope: "· Expense claims · Assigned scope only",
  kpis: [
    k("05", "Expense claims", "blue", ChartColumn),
    k("02", "Pending approvals", "orange", Clock),
    k("02", "Approved", "green", CheckCircle2),
    k("01", "Returned", "red", Clock),
    k("₹18,500", "Claimed (demo)", "purple", Clock),
    k("₹7,500", "Pending (demo)", "orange", Clock),
  ],
  rows: [
    top(
      316,
      panel(
        "Case Expenses & Reimbursement",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search expense claims..." },
        tbl(
          ["Claim ID", "Case", "Expense", "Amount", "Status"],
          [
            ["EXP-031", "MS-26-1101", "Transport", "₹4,500", "a:Pending"],
            ["EXP-032", "MS-26-1100", "Cremation materials", "₹3,000", "a:Pending"],
            ["EXP-033", "MS-26-1099", "Vehicle fuel", "₹2,000", "g:Approved"],
            ["EXP-034", "MS-26-1098", "Cremation support", "₹6,000", "g:Approved"],
            ["EXP-035", "MS-26-1097", "Material claim", "₹3,000", "r:Returned"],
          ],
        ),
        btns("Submit claim", "Review evidence", "Escalate approval"),
      ),
      panel(
        "Selected expense",
        kvd(["Case", "MS-26-1101"], ["Claim", "₹4,500"], ["Invoice", "Preview restricted"], ["Duplicate check", "Required"], ["Approval", "Delegated limit"]),
        SCOPE3,
      ),
    ),
    bottom(
      174,
      panel("Claim amount by status", meters(["Pending", 75, "7500"], ["Approved", 80, "8000"], ["Returned", 30, "3000"])),
      panel("Invoice preview · demo", doc("EXP-031 · Transport", ["Claim: ₹4,500", "No actual invoice supplied · viewer pending", "Duplicate check: required"]), obtns("Open supporting bill")),
      panel("Variance & ageing", kvd(["Estimated cost", "₹4,000 · demo"], ["Actual claim", "₹4,500"], ["Pending since", "1 day · demo"], ["Payment release", "Separate authority"], ["Variance", "+₹500 · 12.5% demo"])),
    ),
  ],
};

const ad026Procurement: ScreenView = {
  scope: "· Procurement · Assigned scope only",
  kpis: [
    k("02", "Purchase requests", "blue", House),
    k("₹7,500", "Pending expense approvals", "orange", Radio),
    k("01", "Duplicate review", "purple", Bell),
    k("02", "Low stock items", "sky", CheckCircle2),
    k("₹56,000", "Uncommitted budget", "purple", UsersRound),
    k("01", "Escalation", "orange", Layers),
  ],
  rows: [
    top(
      316,
      panel(
        "Procurement & Expense Approval",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search procurement..." },
        tbl(
          ["Reference", "Item / purpose", "Amount", "Owner", "Status"],
          [
            ["PR-021", "Body covers", "₹2,500", "User 07", "a:Pending"],
            ["PR-022", "Sanitisation supplies", "₹1,500", "User 08", "a:Review"],
            ["APV-031", "Transport expense", "₹4,500", "Admin 01", "a:Pending"],
            ["APV-032", "Material expense", "₹3,000", "Admin 01", "a:Pending"],
          ],
        ),
        btns("Review request", "Preview bill", "Escalate"),
      ),
      panel(
        "Selected record & controls",
        kvd(
          ["Approval checks", "Independent approver"],
          ["Budget availability", "Check before commit"],
          ["Invoice duplicate", "Review"],
          ["Payment release", "Separate authority"],
          ["Delegated limit", "₹5,000 · demo only"],
          ["Selected claim", "₹4,500 · APV-031"],
          ["Budget gate", "Check before approval"],
          ["Duplicate invoice", "Pending review"],
          ["Approval authority", "Independent checker"],
        ),
      ),
    ),
    bottom(
      174,
      panel("Budget commitments", meters(["Posted (₹000)", 62, "124"], ["Committed (₹000)", 20, "20"], ["Uncommitted (₹000)", 35, "56"]), kvd(["Approved FY budget", "₹2,00,000"], ["Uncommitted balance", "₹56,000"])),
      panel("Invoice viewer · demo", doc("APV-031 · invoice review", ["No invoice supplied", "Secure viewer required", "Claim: ₹4,500 · duplicate check pending"]), obtns("Open bill")),
      panel("Approval workflow", chips("Submit", "Verify", "Approve", "Release"), kvd(["Self approval", "Blocked"], ["Over limit", "Escalate"])),
    ),
  ],
};

const ad028Training: ScreenView = {
  scope: "· Training dashboard · Assigned scope only",
  kpis: [
    k("18", "Assigned users", "blue", UsersRound),
    k("15", "Training current", "green", CheckCircle2),
    k("03", "Training due", "orange", Clock),
    k("02", "Upcoming assessments", "purple", Clock),
    k("01", "Refresher due", "red", AlertTriangle),
    k("83%", "Current coverage", "green", CheckCircle2),
  ],
  rows: [
    top(
      316,
      panel(
        "Team Training Dashboard",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search training dashboard..." },
        tbl(
          ["Learner", "Course", "Due date", "Progress", "Status"],
          [
            ["User 07", "Legal clearance SOP", "28 Nov", "80%", "a:In progress"],
            ["User 08", "Family communication", "29 Nov", "100%", "g:Completed"],
            ["User 09", "Field safety", "30 Nov", "40%", "a:In progress"],
            ["User 10", "Data privacy", "30 Nov", "0%", "a:Pending"],
          ],
        ),
        btns("Assign training", "View course", "Send reminder"),
      ),
      panel(
        "Selected record & controls",
        kvd(
          ["Training priorities", "Mandatory SOP first"],
          ["Staff training", "Separate roster"],
          ["Volunteer training", "App scope"],
          ["Refresher", "Expiry based"],
          ["Qualification", "Practical review"],
          ["Overdue learners", "01 · demo"],
          ["Next assessment", "28 Nov · demo"],
          ["Qualification", "Separate from completion"],
          ["Training roster", "Staff / volunteers separately"],
        ),
      ),
    ),
    bottom(
      174,
      panel("Training coverage", meters(["Current", 83, "15"], ["Due", 17, "3"]), kvd(["Assigned learners", "18"], ["Coverage", "83%"])),
      panel("Upcoming calendar", days(["27 Fri", true], ["28 Sat"], ["29 Sun"], ["30 Mon"]), kvd(["28 · Legal clearance", "Assessment"], ["29 · Family communication", "Course"], ["30 · Field safety / privacy", "Course"])),
      panel("Priority learning actions", kvd(["Assessments due", "02"], ["Training due", "03"], ["Practical verification", "Required"]), obtns("Assign course", "Review results")),
    ),
  ],
};

const ad028Assessment: ScreenView = {
  scope: "· Assignments & assessment · Assigned scope only",
  kpis: [
    k("03", "Training due", "blue", House),
    k("02", "Assessments due", "orange", Radio),
    k("01", "Retest pending", "purple", Bell),
    k("04", "Assigned courses", "purple", CheckCircle2),
    k("02", "Practical reviews", "orange", UsersRound),
    k("01", "Refresher due", "green", Layers),
  ],
  rows: [
    top(
      316,
      panel(
        "Training Assignment & Assessment",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search assignments & assessment..." },
        tbl(
          ["Learner", "Module", "Due", "Assessment", "Status"],
          [
            ["User 07", "Legal clearance", "28 Nov", "Practical", "a:Pending"],
            ["User 09", "Field safety", "30 Nov", "MCQ", "a:In progress"],
            ["VOL-007", "Sewa induction", "30 Nov", "Practical", "a:Review"],
            ["User 10", "Privacy", "30 Nov", "MCQ", "a:Pending"],
          ],
        ),
        btns("Assign course", "Review assessment", "Request retest"),
      ),
      panel(
        "Selected record & controls",
        kvd(
          ["Assignment settings", "Approved course only"],
          ["Audience", "Assigned team"],
          ["Passing criteria", "Course policy"],
          ["Retest", "Authorised"],
          ["Certification", "Practical sign-off"],
          ["Expiry date", "From approved course policy"],
          ["Result detail", "Score + practical evidence"],
        ),
      ),
    ),
    bottom(
      174,
      panel("Learner preview", doc("User 07 · Legal clearance", ["Due 28 Nov · Practical assessment", "Result: pending", "Certificate: not issued"]), kvd(["Prerequisite", "Verify before enrolment"], ["Attempt", "01 · demo"])),
      panel("Assessment history", kvd(["Current attempt", "Pending practical"], ["Retest queue", "01"], ["Appeal", "Independent review"], ["Passing criteria", "Approved course"], ["Previous attempt", "No prior attempt · demo"])),
      panel("Certification gate", chips("Learn", "Assess", "Verify", "Certify"), kvd(["Practical sign-off", "Required"], ["Expiry", "Policy based"], ["Certificate status", "Not issued"])),
    ),
  ],
};

const ad028Performance: ScreenView = {
  scope: "· Performance & coaching · Assigned scope only",
  kpis: [
    k("18", "Assigned users", "blue", House),
    k("82%", "Task completion", "green", Radio),
    k("91%", "SLA compliance", "green", Bell),
    k("05", "Overdue tasks", "pink", CheckCircle2),
    k("03", "Training due", "orange", UsersRound),
    k("02", "Open complaints", "green", Layers),
  ],
  rows: [
    top(
      316,
      panel(
        "Team Performance & Coaching",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search performance & coaching..." },
        tbl(
          ["User", "Open tasks", "Completion", "SLA", "Review"],
          [
            ["User 07", "4", "85%", "91%", "g:On track"],
            ["User 08", "3", "90%", "95%", "g:On track"],
            ["User 09", "5", "70%", "82%", "a:Review"],
            ["User 10", "2", "80%", "90%", "a:Review"],
          ],
        ),
        btns("Review performance", "Create coaching plan", "View history"),
      ),
      panel(
        "Selected record & controls",
        kvd(
          ["Review context", "Task complexity"],
          ["Quality evidence", "Verified only"],
          ["Coaching", "Human review"],
          ["Complaints", "Verified records"],
          ["AI score", "Advisory only"],
          ["Period", "This week · demo"],
          ["Denominator", "Completed / assigned due tasks"],
          ["Next coaching review", "30 Nov · demo"],
          ["Prior week comparison", "Await verified historical data"],
        ),
      ),
    ),
    bottom(
      174,
      panel("Task completion · selected users", meters(["User 07", 85, "85"], ["User 08", 90, "90"], ["User 09", 70, "70"], ["User 10", 80, "80"])),
      panel("SLA compliance · selected users", meters(["User 07", 91, "91"], ["User 08", 95, "95"], ["User 09", 82, "82"], ["User 10", 90, "90"])),
      panel("Coaching timeline", kvd(["Review", "Discuss evidence"], ["Plan", "Agree improvement"], ["30 Nov", "Next review · demo"], ["AI score", "Advisory only"]), obtns("Coaching history")),
    ),
  ],
};

const ad028Recognition: ScreenView = {
  scope: "· Recognition · Assigned scope only",
  kpis: [
    k("02", "Pending nominations", "orange", House),
    k("01", "Review due", "orange", Radio),
    k("03", "Service milestones", "blue", Bell),
    k("—", "Approved recognition", "orange", CheckCircle2),
    k("—", "Certificates issued", "purple", UsersRound),
    k("—", "Verified sewa hours", "green", Layers),
  ],
  rows: [
    top(
      316,
      panel(
        "Sewa Excellence & Recognition",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search recognition..." },
        tbl(
          ["Reference", "Member", "Recognition", "Evidence", "Status"],
          [
            ["REC-021", "VOL-007", "Service milestone", "24 hours", "a:Review"],
            ["REC-022", "User 08", "Compassion in service", "Verified feedback", "a:Pending"],
            ["REC-023", "Field Team 01", "Team excellence", "Case review", "b:Draft"],
            ["REC-024", "VOL-012", "Sewa contribution", "Duty log", "g:Verified"],
          ],
        ),
        btns("Nominate", "Preview certificate", "Submit review"),
      ),
      panel(
        "Selected record & controls",
        kvd(
          ["Recognition criteria", "Verified contribution"],
          ["Family feedback", "Optional"],
          ["Privacy", "Consent before publicity"],
          ["Approval", "Authorised reviewer"],
          ["Certificate", "Approved template"],
          ["Selected nomination", "REC-021 · review"],
          ["Publicity consent", "Not recorded · do not publish"],
        ),
      ),
    ),
    bottom(
      174,
      panel("Contribution timeline", kvd(["VOL-007", "24 verified hours"], ["User 08", "Compassion review"], ["Field Team 01", "Team nomination"], ["VOL-012", "Duty log verified"])),
      panel("Appreciation preview", doc("NAMO GANGE TRUST · MOKSHA SEWA", ["Certificate of Appreciation", "Demo Volunteer 07", "Service milestone · Draft / not issued"])),
      panel("Nomination controls", chips("Nominate", "Verify", "Review", "Recognise"), kvd(["Publicity", "Consent required"], ["Pending", "02"])),
    ),
  ],
};

const ad029Reports: ScreenView = {
  scope: "· Reports & MIS · Assigned scope only",
  kpis: [
    k("12", "Active cases", "blue", House),
    k("34", "Completed cases", "green", Radio),
    k("24", "Pending tasks", "orange", Bell),
    k("05", "Overdue tasks", "pink", CheckCircle2),
    k("91%", "SLA compliance", "blue", UsersRound),
    k("06", "Pending replies", "green", Layers),
  ],
  rows: [
    top(
      316,
      panel(
        "Department Reports & MIS",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search reports & mis..." },
        tbl(
          ["Report", "Period", "Scope", "Updated", "Status"],
          [
            ["Sewa case summary", "This month", "Ghaziabad", "10:24", "g:Ready"],
            ["Task ageing", "Today", "Assigned team", "10:24", "g:Ready"],
            ["Expense summary", "FY 26–27", "Department", "10:20", "g:Ready"],
            ["Communication SLA", "Today", "Assigned channels", "10:18", "a:Review"],
          ],
        ),
        btns("Preview report", "Save filter", "Request export"),
      ),
      panel(
        "Selected record & controls",
        kvd(
          ["Report controls", "Assigned scope only"],
          ["Period", "Configurable"],
          ["Sensitive fields", "Masked"],
          ["Export", "Permission required"],
          ["Data freshness", "Show timestamp"],
          ["Selected report", "Sewa case summary"],
          ["Date range", "01–27 Nov 2026 · demo"],
          ["Refresh", "Request verified dataset"],
          ["Period options", "Today / week / month / FY / custom"],
          ["Output", "Table / chart / PDF / Excel"],
          ["Delivery history", "Sent / failed · authorised"],
        ),
        obtns("Favourite report", "Review scheduled MIS"),
      ),
    ),
    bottom(
      174,
      panel("Report preview · case summary", meters(["Active", 26, "12"], ["Completed", 74, "34"])),
      panel("Saved filters & favourites", kvd(["Sewa case summary", "This month"], ["Task ageing", "Today"], ["Expense summary", "FY 26–27"]), obtns("Save filter", "Favourite")),
      panel("Delivery & freshness", kvd(["Last update", "10:24 · demo"], ["Sensitive fields", "Masked"], ["Recipients", "Approved only"], ["Export", "Authorisation required"])),
    ),
  ],
};

const ad029Knowledge: ScreenView = {
  scope: "· Knowledge base & SOPs · Assigned scope only",
  kpis: [
    k("12", "Approved SOPs", "blue", House),
    k("02", "Review due", "orange", Radio),
    k("01", "Change request", "purple", Bell),
    k("00", "Expired in use", "green", CheckCircle2),
    k("03", "Saved guides", "blue", UsersRound),
    k("02", "Training links", "green", Layers),
  ],
  rows: [
    top(
      316,
      panel(
        "Knowledge Base & SOP Workspace",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search knowledge base & sops..." },
        tbl(
          ["SOP ID", "Title", "Version", "Review date", "Status"],
          [
            ["SOP-004", "Legal clearance", "v1.2", "30 Nov", "g:Approved"],
            ["SOP-005", "Field safety", "v1.1", "30 Nov", "a:Review"],
            ["SOP-006", "Family communication", "v1.0", "15 Dec", "g:Approved"],
            ["SOP-007", "Case closure", "v1.0", "15 Dec", "g:Approved"],
          ],
        ),
        btns("Open SOP", "Request change", "Link training"),
      ),
      panel(
        "Selected record & controls",
        kvd(
          ["Selected SOP", "Legal clearance"],
          ["Source", "Approved knowledge base"],
          ["AI index", "Approved versions only"],
          ["Preview", "Read only"],
          ["Publish", "Super Admin"],
          ["Index freshness", "10:24 · demo"],
          ["Review due", "30 Nov"],
          ["Version access", "Read-only archive"],
          ["Document search", "Approved versions only"],
          ["Source reference", "SOP ID + version"],
        ),
        obtns("Bookmark SOP", "Preview document"),
      ),
    ),
    bottom(
      174,
      panel("SOP viewer · sample excerpt", doc("SOP-004 · v1.2 — sample excerpt", ["Legal clearance checklist", "1. Verify applicable authority documents.", "2. Record clearance status and reviewer.", "3. Block dispatch until required clearance."])),
      panel("Version comparison", kvd(["Current", "v1.2 · approved"], ["Previous", "Open archived version"], ["Change request", "01"], ["Review due", "30 Nov"])),
      panel("Knowledge safeguards", kvd(["AI indexing", "Approved only"], ["Expired in use", "00"], ["Publish", "Super Admin"], ["Source links", "Required"]), obtns("Compare versions")),
    ),
  ],
};

const ad030Complaints: ScreenView = {
  scope: "· Complaints · Assigned scope only",
  kpis: [
    k("02", "Open complaints", "blue", House),
    k("01", "Urgent", "pink", Radio),
    k("01", "Awaiting response", "orange", Bell),
    k("00", "Overdue", "green", CheckCircle2),
    k("01", "Review due", "orange", UsersRound),
    k("02", "Resolved this month", "green", Layers),
  ],
  rows: [
    top(
      316,
      panel(
        "Complaints & Grievance Resolution",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search complaints..." },
        tbl(
          ["Complaint ID", "Category", "Owner", "Age", "Status"],
          [
            ["GR-021", "Response delay", "Admin 01", "2h", "a:Open"],
            ["GR-022", "Service coordination", "Admin 01", "1h", "a:Review"],
            ["GR-019", "Communication", "Admin 01", "Closed", "g:Resolved"],
            ["GR-020", "Follow-up", "Admin 01", "Closed", "g:Resolved"],
          ],
        ),
        btns("Assign complaint", "Record response", "Escalate"),
      ),
      panel(
        "Selected record & controls",
        kvd(
          ["Complaint controls", "Confidential access"],
          ["SLA", "Approved policy"],
          ["Evidence", "Restricted"],
          ["Appeal", "Escalate independently"],
          ["Feedback", "Optional"],
          ["Selected complaint", "GR-021 · urgent"],
          ["Response remaining", "00:30 · demo"],
          ["Conflict check", "Independent reviewer required"],
          ["Evidence", "Restricted case drill-down"],
          ["Response history", "View authorised timeline"],
        ),
        obtns("Confidential queue", "Independent review"),
      ),
    ),
    bottom(
      174,
      panel("Complaint ageing · open", meters(["GR-021 (hours)", 67, "2"], ["GR-022 (hours)", 33, "1"])),
      panel("Response & escalation", kvd(["Urgent", "01"], ["Awaiting response", "01"], ["Overdue", "00"], ["Countdown", "Server SLA"]), obtns("Review queue")),
      panel("Confidential cases", kvd(["Visibility", "Restricted"], ["Conflict of interest", "Independent reviewer"], ["Closure", "Evidence required"], ["Appeal", "Escalate independently"])),
    ),
  ],
};

const ad030Settings: ScreenView = {
  scope: "· Settings & support · Assigned scope only",
  kpis: [
    k("01", "Open support ticket", "blue", House),
    k("01", "Access request", "orange", Radio),
    k("00", "Critical issues", "green", Bell),
    k("02", "Notification rules", "purple", CheckCircle2),
    k("Active", "MFA policy", "blue", UsersRound),
    k("10:24", "Last sync", "green", Layers),
  ],
  rows: [
    top(
      316,
      panel(
        "Admin Settings & Support",
        { t: "filter", search: true, all: "Assigned scope", placeholder: "Search settings & support..." },
        tbl(
          ["Reference", "Setting / issue", "Owner", "Updated", "Status"],
          [
            ["SUP-021", "WhatsApp sync delay", "Technical team", "10:18", "a:Open"],
            ["ACC-021", "Team access request", "Super Admin", "10:20", "a:Pending"],
            ["SET-001", "Language preference", "Admin 01", "10:24", "g:Active"],
            ["SET-002", "Notification preference", "Admin 01", "10:24", "g:Active"],
          ],
        ),
        btns("Raise ticket", "Request access", "Save preferences"),
      ),
      panel(
        "Selected record & controls",
        kvd(
          ["Account controls", "Mobile + password + OTP"],
          ["Scope", "Assigned departments"],
          ["Session", "Manage own sessions"],
          ["Global settings", "Restricted"],
          ["Emergency alerts", "Cannot mute"],
          ["Ticket severity", "Medium · demo"],
          ["Support scope", "No unrestricted vendor access"],
          ["Session revocation", "Own sessions only"],
          ["Resolution SLA", "Approved support policy"],
          ["Evidence", "Attach screenshot securely"],
          ["Closure", "Requester confirmation"],
        ),
        obtns("New support ticket", "View ticket history"),
      ),
    ),
    bottom(
      174,
      panel("Personal preferences", kvd(["Language", "Hindi / English"], ["Notifications", "Scoped preferences"], ["Emergency alerts", "Cannot mute"], ["Session", "Manage own only"])),
      panel("Technical ticket timeline", kvd(["10:18", "SUP-021 raised"], ["Status", "Open · WhatsApp delay"], ["Owner", "Technical team"], ["Next action", "Review sync"])),
      panel("Access & support", kvd(["Access request", "ACC-021 pending"], ["Vendor access", "Time limited"], ["MFA", "Mandatory"], ["Global settings", "Restricted"]), obtns("View ticket history")),
    ),
  ],
};

export const screensC: Screen[] = [
  {
    code: "AD-021",
    title: "Communication & Collaboration Hub",
    demo: true,
    plain: true,
    tabs: ["Channel overview", "Team collaboration"],
    ...ad021Overview,
    views: {
      "Channel overview": ad021Overview,
      "Team collaboration": ad021Collab,
    },
  },
  {
    code: "AD-022",
    title: "Official Email Workspace",
    demo: true,
    plain: true,
    scope: "· Shared inbox · Assigned scope only",
    kpis: [
      k("08", "Inbox today", "blue", ChartColumn),
      k("04", "Unread", "green", ChartColumn),
      k("03", "Assigned to me", "orange", ChartColumn),
      k("02", "Drafts", "purple", Clock),
      k("04", "Awaiting reply", "green", ChartColumn),
      k("01", "Delivery failure", "red", AlertTriangle),
    ],
    tabs: ["Mail folders", "Official Email Workspace · register", "Selected email thread", "Attachment & draft controls", "Thread actions"],
    rows: [
      top3(
        316,
        panel("Mail folders", list("Inbox · 08", "Unread · 04", "Assigned to me · 03", "Drafts · 02", "Sent", "Archive", "Failed · 01", "Templates", "Spam / junk")),
        panel(
          "Official Email Workspace · register",
          { t: "filter", search: true, all: "Assigned scope", placeholder: "Search shared inbox..." },
          tbl(
            ["From", "Subject", "Linked record", "Time", "Status"],
            [
              ["Family 01", "Free cremation assistance", "MS-26-1101", "10:24", "b:Open"],
              ["Hospital desk", "Supporting document", "MS-26-1100", "10:17", "a:Pending"],
              ["Volunteer 04", "Task acknowledgement", "TASK-026", "09:56", "g:Resolved"],
              ["Donor 01", "Donation receipt enquiry", "DON-078", "09:32", "a:Pending"],
              ["Operations team", "Case verification", "MS-26-1099", "09:18", "g:Resolved"],
            ],
          ),
          btns("Compose email", "Reply / forward", "Assign thread"),
        ),
        panel(
          "Selected email thread",
          kvd(["From", "Family 01 (masked)"], ["Mailbox", "Operations"], ["Owner", "User 07"], ["Subject", "Free cremation assistance"], ["Received", "27 Nov · 10:24"]),
          chat(["in", "Please guide us regarding free cremation assistance."], ["out", "We will review your request and guide you through verification."]),
          reply("Write a reply (preview only)"),
          btns("Review draft", "Link case"),
          kvd(["Attachment", "No file supplied · viewer required"]),
          obtns("Preview attachment", "Internal note", "Handover"),
        ),
      ),
      bottom(
        174,
        panel("Attachment & draft controls", kvd(["Attachment scan", "Scan before preview"], ["AI draft", "Human review"], ["CC / BCC", "Scoped"], ["Scheduled send", "Approved only"])),
        panel("Thread actions", kvd(["Case link", "MS-26-1101"], ["Internal note", "Team only"], ["Handover", "User 08 → User 07 · 10:20 demo"])),
        panel("Delivery & audit", kvd(["Failed delivery", "01"], ["Retention", "Approved policy"], ["Export", "Permission required"])),
      ),
    ],
  },
  {
    code: "AD-023",
    title: "WhatsApp Business Desk",
    demo: true,
    plain: true,
    scope: "· Conversations · Assigned scope only",
    kpis: [
      k("16", "Incoming chats", "blue", ChartColumn),
      k("06", "Pending replies", "orange", Clock),
      k("02", "Unassigned", "orange", Clock),
      k("10", "Resolved today", "green", CheckCircle2),
      k("Delayed", "Sync status", "orange", ChartColumn),
      k("01", "Failed sends", "red", AlertTriangle),
    ],
    tabs: ["Chat folders", "WhatsApp Business Desk · register", "Selected conversation", "Conversation controls", "Assignment & handover"],
    rows: [
      top3(
        316,
        panel("Chat folders", list("All chats · 16", "Pending · 06", "Unassigned · 02", "Resolved · 10", "Templates", "Media", "Failed · 01")),
        panel(
          "WhatsApp Business Desk · register",
          { t: "filter", search: true, all: "Assigned scope", placeholder: "Search conversations..." },
          tbl(
            ["Chat", "Linked record", "Owner", "Last message", "Status"],
            [
              ["WA-001 · Family 01", "MS-26-1101", "User 07", "10:24", "b:Open"],
              ["WA-002 · Family 02", "MS-26-1100", "Unassigned", "10:18", "a:Pending"],
              ["WA-003 · Volunteer", "TASK-026", "User 09", "09:56", "g:Resolved"],
              ["WA-004 · Family 03", "MS-26-1099", "User 08", "09:42", "a:Pending"],
              ["WA-005 · Donor", "DON-078", "User 10", "09:30", "g:Resolved"],
            ],
          ),
          btns("Open chat", "Assign / take over", "Use template"),
        ),
        panel(
          "Selected conversation",
          kvd(["Contact", "Family 01 · masked"], ["Case", "MS-26-1101"], ["Mode", "Human active"], ["Window", "02h 15m left · demo"], ["Consent", "Verify before outreach"]),
          chat(["in", "We need assistance for the final rites."], ["out", "May we confirm your location and required documents?"]),
          reply("Write a reply (preview only)"),
          btns("Review draft", "Link case"),
          kvd(["Delivery", "Delivered ✓✓ · demo"]),
          obtns("Review delivery", "Internal note", "Handover"),
        ),
      ),
      bottom(
        174,
        panel("Conversation controls", kvd(["Reply mode", "Human active"], ["AI takeover", "AI paused"], ["Window", "02h 15m left · demo"])),
        panel("Assignment & handover", kvd(["Owner", "User 07"], ["Unassigned", "02"], ["Handover", "Acceptance required"])),
        panel("Delivery & templates", kvd(["API sync", "a:Delayed"], ["Failed sends", "01"], ["Templates", "Approved only"], ["Read / delivery", "Sent / delivered / read"])),
      ),
    ],
  },
  {
    code: "AD-024",
    title: "AI Calling & Follow-ups",
    demo: true,
    plain: true,
    tabs: ["Inbound & helpline", "Outbound & callbacks"],
    ...ad024Inbound,
    views: {
      "Inbound & helpline": ad024Inbound,
      "Outbound & callbacks": ad024Outbound,
    },
  },
  {
    code: "AD-025",
    title: "AI Chatbot, Templates & SMS",
    demo: true,
    plain: true,
    tabs: ["Chatbot & takeover", "Templates & outgoing SMS"],
    ...ad025Chatbot,
    views: {
      "Chatbot & takeover": ad025Chatbot,
      "Templates & outgoing SMS": ad025Templates,
    },
  },
  {
    code: "AD-026",
    title: "Finance, Expenses & Procurement",
    demo: true,
    plain: true,
    tabs: ["Budget & approvals", "Expense claims", "Procurement"],
    ...ad026Budget,
    views: {
      "Budget & approvals": ad026Budget,
      "Expense claims": ad026Claims,
      Procurement: ad026Procurement,
    },
  },
  {
    code: "AD-027",
    title: "Donation & Donor Coordination",
    demo: true,
    plain: true,
    scope: "· Donations & receipts · Assigned scope only",
    kpis: [
      k("08", "Donations today", "blue", House),
      k("₹24,000", "Received today", "green", IndianRupee),
      k("02", "Receipts pending", "orange", Bell),
      k("01", "Settlement review", "purple", CheckCircle2),
      k("04", "Donor follow-ups", "orange", UsersRound),
      k("00", "Cash accepted", "green", Layers),
    ],
    tabs: ["Donation & Donor Coordination", "Selected record & controls", "Receipt preview · demo", "Settlement exceptions", "Donor follow-up"],
    rows: [
      top(
        316,
        panel(
          "Donation & Donor Coordination",
          { t: "filter", search: true, all: "Assigned scope", placeholder: "Search donations & receipts..." },
          tbl(
            ["Receipt ref", "Donor", "Amount", "Channel", "Status"],
            [
              ["DON-078", "Donor 01", "₹5,000", "UPI", "g:Verified"],
              ["DON-079", "Donor 02", "₹2,000", "Bank", "a:Pending"],
              ["DON-080", "Donor 03", "₹3,000", "Gateway", "a:Review"],
              ["DON-081", "Anonymous", "₹1,000", "UPI", "g:Verified"],
            ],
          ),
          btns("Review receipt", "Assign follow-up", "Refer exception"),
        ),
        panel(
          "Selected record & controls",
          kvd(
            ["Donation controls", "Official payment channels only"],
            ["Receipt issue", "Finance authorised"],
            ["80G status", "Verify eligibility"],
            ["Donor contact", "Consent required"],
            ["Settlement", "Finance reconciliation"],
            ["Selected receipt", "DON-078 · verified"],
            ["Settlement age", "1 day · demo"],
            ["Refund status", "No refund on selected record"],
            ["Month received", "View verified ledger"],
            ["Gateway reference", "Required on settlement"],
          ),
          obtns("Donor history", "Receipt status", "Settlement review"),
        ),
      ),
      bottom(
        174,
        panel("Receipt preview · demo", doc("NAMO GANGE TRUST · MOKSHA SEWA", ["SAMPLE RECEIPT — NOT VALID", "DON-078 · Donor 01 (masked)", "UPI · ₹5,000 · verified", "Receipt issuance subject to settlement and eligibility"]), obtns("View receipt history")),
        panel("Settlement exceptions", kvd(["Pending receipts", "02"], ["Settlement review", "01"], ["Ageing", "Bank timestamp required"], ["Refund / reversal", "Review history"], ["Oldest pending receipt", "2 days · demo"], ["Refund history", "Finance review only"])),
        panel("Donor follow-up", kvd(["Follow-ups", "04"], ["Cash donations", "Not accepted"], ["80G", "Validate eligibility"], ["Export", "Scoped permission"], ["Receipt status filter", "Issued / pending / cancelled"], ["Payment channel", "UPI / bank / gateway"])),
      ),
    ],
  },
  {
    code: "AD-028",
    title: "Training, Performance & Recognition",
    demo: true,
    scopeOptions: ["All learners", "Staff only", "Volunteers only"],
    tabs: ["Training dashboard", "Assignments & assessment", "Performance & coaching", "Recognition"],
    ...ad028Training,
    views: {
      "Training dashboard": ad028Training,
      "Assignments & assessment": ad028Assessment,
      "Performance & coaching": ad028Performance,
      Recognition: ad028Recognition,
    },
  },
  {
    code: "AD-029",
    title: "Reports, MIS & Knowledge Base",
    demo: true,
    plain: true,
    tabs: ["Reports & MIS", "Knowledge base & SOPs"],
    ...ad029Reports,
    views: {
      "Reports & MIS": ad029Reports,
      "Knowledge base & SOPs": ad029Knowledge,
    },
  },
  {
    code: "AD-030",
    title: "Complaints, Settings & Support",
    demo: true,
    plain: true,
    tabs: ["Complaints", "Settings & support"],
    ...ad030Complaints,
    views: {
      Complaints: ad030Complaints,
      "Settings & support": ad030Settings,
    },
  },
];
