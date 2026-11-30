# Codex task: wire every remaining CRM screen to the finished backend

The Sewa Setu CRM backend is now complete for all 157 screens (US-001…025, AD-001…050, SA-001…082). Your earlier pass (see `docs/API_INTEGRATION_REPORT.md`) wired the Phase 1–3 screens and disabled controls whose API did not exist yet. Those APIs now exist. Your job is to connect **every remaining screen and every control you disabled** to the real API, end to end.

The full, generated list of endpoints is in **`docs/CRM_API_ENDPOINTS.md`** (method, path, permission). Treat it as the source of truth; this file tells you which screen uses what and how the backend behaves.

## Hard rules

1. **Do not change the backend** (`moksha-backend/**`) or any CMS code. If an endpoint seems missing or wrong, stop and list it in your report — do not work around it with fake data.
2. **No UI changes.** Same layout, styles, components, texts and positions. Only data wiring, handlers, loading / empty / error states that already exist in the kit, and enabling controls that were disabled for lack of an API.
3. **No invented data.** A widget with no backend field keeps its existing neutral value. Never hard-code numbers, names or statuses.
4. Reuse the existing client and hooks in `src/lib/crm/` (`useResource`, `useDslData`, `useScreenActions`, `bindScreens.ts`, `screenSources.ts`, `useOperations`). Extend them; do not create a second HTTP client.
5. Keep the existing behaviours from your last pass: refresh-once on 401, double-click guards, query invalidation after writes, IST display helpers, paise ↔ rupee conversion, FormData uploads without a JSON content type.
6. Run `npm run lint` and the typecheck before you finish. The React Compiler rule `react-hooks/preserve-manual-memoization` is on — prefer plain derivations over `useMemo`.

## How the backend behaves (applies to every endpoint)

- **Base:** `/api/v1/crm`, header `Authorization: Bearer <accessToken>`.
- **Success:** `{ success: true, message, data, meta?, requestId }`. Lists return `data: []` plus `meta: { page, limit, total, totalPages }`; send `?page=&limit=` (limit ≤ 100).
- **Error:** `{ success: false, code, message, details?, requestId }`. Show `message` to the user; map `details[]` (`{ field, message }`) onto form fields.
- **Important codes:**
  - `CRM_STALE_VERSION` (409): someone else changed the record. Reload it and keep the user's input.
  - `CRM_VALIDATION_FAILED` (400): a form error.
  - `CRM_FORBIDDEN` (403): no permission, or outside the user's centre scope.
  - `CRM_INVALID_STATUS_TRANSITION` (422): the action is not allowed in the current status.
  - `CRM_SELF_APPROVAL_NOT_ALLOWED`: a maker cannot approve their own request.
  - `CRM_AI_NOT_AVAILABLE` (503): AI is off or the monthly budget is used up. Show the message and keep the screen usable.
  - `CRM_LOCKDOWN` (423): an emergency lockdown is active. Show the message; the record is not saved.
  - `CRM_RATE_LIMITED` (429).
- **Versions:** every editable record has `version`. Every PATCH and state change sends the **current** `version` in the body. Always use the version from the latest detail read, never from a stale list row.
- **Reasons:** archive, cancel, reject, pause and lockdown actions need `reason` (at least 5 characters).
- **Never deleted:** records are archived / cancelled / revoked and can be restored. Wire "Delete" buttons to the archive or cancel endpoint shown below.
- **Approvals:** many actions create a pending item in Central Approvals instead of applying at once. The response says so in `message` / `status`, and the record shows `PENDING_APPROVAL` / `PENDING_REVIEW`. Approvals are decided with `POST /approvals/:id/decision { decision: "APPROVE" | "REJECT" | "RETURN", reason }`. **`RETURN` now exists** — enable the Return button on SA-004 / AD-004.
- **Permissions:** `GET /auth/me` returns the grants. Disable controls the user cannot use (permission column in `CRM_API_ENDPOINTS.md`). The backend still enforces everything.
- **Downloads:** export endpoints return a file (`Content-Disposition: attachment`). Fetch them with the auth header as a blob and save; do not open the URL in a new tab.
- **Personal data:** lists mask names and mobiles. Do not try to unmask them on the client.

## Controls you disabled last time — now enable them

| Screen / control | Endpoint |
| --- | --- |
| Approval **Return for changes** (SA-004, AD-004) | `POST /approvals/:id/decision` with `decision: "RETURN"` |
| Individual other-user **session revoke** (SA-064, SA-065, SA-008) | `POST /users/:id/sessions/:sessionId/revoke { reason }` |
| **Permission change by approval** (SA-010 matrix) | `POST /roles/:id/change-requests { version, grants[], reason }`; a second Super Admin approves |
| **Master data import** and **ID series** (SA-012) | `POST /master-data/import { rows[], dryRun }` (show `errors[]` per row; run a dry run first), `GET /master-data/id-series` |
| **Generic case notes** and **standalone family feedback** (SA-016, AD-016…018, US-008…010) | `POST /cases/:id/notes { note }`; `GET/POST /cases/:id/feedback { version, rating 1-5, comment?, channel }` |
| **Drafts** (request / task forms: SA-013, SA-018, AD-012, AD-020) | `/drafts` — save, list, `PATCH`, `/:id/discard`, `/:id/restore`, `/:id/submit` (the server validates and creates the request / task) |
| **Template publication / version history** (SA-019, AD-021) | `GET /tasks/templates/:id/history`; `PATCH` now returns `revision`, `reviewDueAt`, `reviewOverdue` |
| **Manual escalation** and **escalation reassignment** (SA-020, AD-023, AD-024) | `POST /sla/escalations { entityType, entityId, reason, notify }`; `GET /sla/escalations/:id` (with `history`); `POST /sla/escalations/:id/reassign { assigneeId, reason }`; `POST /sla/escalations/:id/resolve { reason }` |
| **Task conflicts** (SA-018, AD-007/AD-020) | `GET /tasks/conflicts?maxOpen=&overlapMinutes=` → `ON_LEAVE` / `OVERLOADED` / `OVERLAP` |
| **HRMS status** (SA-008, SA-064) | `GET /users/hrms-status` |
| **Handover recipients** for users without users.view (US-002, AD-005) | `GET /workforce/handovers/recipients?search=` |
| **Notification filters and preferences** (US-003, AD-003, bell) | `GET /notifications?priority=&search=`; `GET/PUT /notifications/preferences { version, mutedCategories[], emailDigest, quietHours }` |
| **Stock reservations** (SA-025, AD-029) | `GET /inventory/stock` rows now carry `reserved` and `available` |
| **My vehicle & material requests** and the **combined form** (US-019) | `GET /inventory/my-resource-requests` (summary + items); `POST /inventory/resource-requests { trip?, material? }` — both are created or neither; `GET /fleet/trips?mine=true` |
| **Conversation linked to a request / case** (request & case 360° communication panels) | `GET /comms/conversations?linkType=REQUEST\|CASE&linkId=` |
| Finance / communication / AI / security / training slots shown as neutral on dashboards | the module endpoints below now exist — fill the slots that have a matching field |

## Screens still to wire (Phases 4–8 and list B)

Use the endpoint groups in `CRM_API_ENDPOINTS.md`.

**Finance & donations — `/finance`**
- SA-039…045, AD-039…042, US-020: donations, receipts and donors from the CMS (read-only).
- Case expenses and reimbursements: create → submit → approve → pay. A returned expense shows `RETURNED` with `returnNote`.
- Budgets, ledger entries, CSR & partners, fund utilisation.
- Users see only their own expenses.

**Communication — `/comms`, `/comms/insights`**
- SA-026…038, AD-031…035, AD-037, AD-038, US-013…016: unified inbox (website chats, calls and enquiries are imported automatically).
- Conversation lifecycle: assign, reply, notes, call logs, convert to a request.
- Mailboxes (email workspace), WhatsApp / e-mail templates (approval), campaigns (approval, opt-outs), social and ads leads, team channels and posts, meetings / calendar.
- SA-031…034 calling: `/comms/insights/calls/stats`, `/comms/insights/calls`, `/comms/insights/chatbot/stats`.

**AI & automation — `/ai`**
- SA-046…053, AD-036, US-018: `GET /ai/status` (budget, usage), summaries, reply drafts, smart search, suggested assignees.
- Automation rules: draft → submit (approval) → pause / resume / archive; runs and run review; AI quality tests.

**SA-057 AI virtual trainer, US-021 — `/training/virtual-trainers`**
- Admin side: create / `PATCH` (a change to a released trainer creates a new revision that needs review), `/:id/submit` (human quality review through approvals), `/:id/status { PAUSED | PUBLISHED | ARCHIVED | DRAFT }`, `GET /:id` (with `stats`), `/:id/sessions` (reviewers).
- Trainee side:
  - `GET /available`, then `POST /practice { trainerId, scenarioCode, language }`.
  - `POST /practice/:id/turns { version, text }`: typed phone numbers or e-mails are refused with 400. Show the message.
  - `/practice/:id/finish` (AI score against the rubric), `/practice/:id/abandon`, `GET /practice` (my sessions).
  - `/practice/:id/review` (a human trainer overrides the score).

**Training, knowledge, complaints, performance — `/training`, `/knowledge-base`, `/complaints`, `/performance`**
- SA-054…062, AD-043…049, US-021…024.
- Courses, assignments, attempts, certificates.
- Knowledge-base articles (publish via approval, acknowledgements).
- Complaints with SLA, assignment and resolution.
- Recognition (approval) and scorecards.

**US-017 AI chatbot & human assistance — `/ai/assist`**
- `GET /ai/assist/conversations?mode=AI|HUMAN&mine=&open=&search=` returns `{ items, summary }`. The summary gives the KPI tiles: assigned chats, human takeover, urgent review.
- `POST /conversations/:id/takeover` and `/handback` (both `{ version }`).
- `POST /conversations/:id/suggest { question? }` returns `suggestion`, `sources[]`, `confidence` and `disclaimer`. A `null` suggestion means no SOP covers the question; show the `note`. Nothing is sent automatically; the user copies the suggestion into the reply box (`POST /comms/conversations/:id/reply`).
- "Report incorrect reply": `POST /ai/assist/feedback { conversationId, kind, quote?, note? }`. The reviewer queue is `GET /ai/assist/feedback` and `/feedback/:id/review`.
- `GET /ai/assist/usage` fills the usage panel.

**Security, exports, privacy, backup, DR — `/security`, `/exports`, `/backup`, `/backup/dr`**
- SA-063…071: incidents and their log, sessions and devices, export requests (approval, one-time download), consent and privacy requests.
- Backup policy and runs, restore (approval), DR drills (result, evidence documents, second-person sign-off), dependencies and readiness.

**SA-072 Integration & API health — `/integrations`**
- `GET /integrations` returns `{ summary, items[] }`. Each item has status, last success, errors today, retry queue, `uptime24hPercent` (null = no telemetry yet), owner and credential state. Fill the KPI tiles from `summary`.
- `GET /integrations/:key` (with `recentFailures`).
- `PATCH /integrations/:key { version, ownerId, credential{label, rotatedAt, expiresAt, storage}, webhookValidated, notes }`. On the first edit, version is 0.
- `POST /integrations/check` runs a health check now.
- `POST /integrations/:key/sync` re-runs an import.
- Retry queue: `GET /integrations/retries`; `POST /integrations/retries { messageId }` or `{ integrationKey }` (this is the "Retry event" button); `POST /integrations/retries/:id/cancel`.
- History tab: `GET /integrations/history?key=`.

**SA-073 audit integrity — `/audit-logs`, `/audit-logs/integrity`** (chain status and verify).

**SA-074 Emergency lockdown — `/security/lockdowns`**
- **Preview impact:** `POST /preview` with the form body (no password).
- **Request lockdown:** `POST /` with the same body plus `password`. This is the step-up: ask for the user's password in the existing confirm dialog.
- Form field values:

  | Field | Values |
  | --- | --- |
  | `scope` | `INTEGRATION` / `MODULE` / `SESSIONS` / `CENTRE` / `EXPORTS` |
  | `restriction` | `PAUSE_SYNC` / `READ_ONLY` / `REVOKE_SESSIONS` / `DISABLE_EXPORT` (the server refuses wrong scope–restriction pairs) |
  | `target` | `{ integrationKey \| module \| centreId \| userIds[] }` |
  | `durationMinutes` | the form's duration |
  | `continuityRoute` | `MANUAL_INTAKE` / `HELPLINE_ONLY` / `READ_ONLY_PORTAL` |
  | other fields | `reason`, `rollbackPlan`, `incidentId?` |

- A second Super Admin approves in Central Approvals.
- `GET /summary` fills the KPIs (current mode, active lockdowns, approvals, incidents). Also: `GET /`, `GET /:id`, `POST /:id/release { version, reason }`, `POST /:id/review { version, notes }` (required after it ends).

**SA-075 settings — `/settings`**

**SA-076 Technical support — `/support/tickets`** (any signed-in user can raise and follow own tickets; US-025 support panel too)
- `POST /` creates a ticket: `{ module, title, description, severity }`. The module list is in `GET /stats` → `modules`.
- List with `?open=&severity=&unassigned=&overdue=&mine=&search=`.
- Lifecycle: `/:id/assign { version, ownerId }`, `/:id/start`, `/:id/escalate { version, reason, linkIncident }`, `/:id/resolve { version, rootCause, workaround?, vendorAccess? }`.
- `/:id/verify { version, fixed }`: the reporter or another support person confirms; the resolver cannot.
- `/:id/cancel`, `/:id/comments { body, internal }`.
- `GET /stats` fills the KPIs, Ageing, Severity and Resolution tabs (support staff only).

**Reports & MIS — `/reports`, `/reports/analytics`, `/reports/saved`**
- SA-077…080, AD-047, US-025: catalogue and run; daily reports (submit / review); impact, centre, department and communication analytics; saved reports.

**SA-081 Custom report builder — `/reports/builder`**
- `GET /catalogue` lists the allowed fields per source, with masking and the excluded personal fields. Use it for the "Allowed fields · masking" tab and the pickers.
- `POST /preview` takes the spec (`source`, `fields[]`, `filters[{field, op, value}]`, `groupBy`, `periodDays`, `format`, `rowLimit`) and returns `{ columns, rows, total, grouped }`.
- Save, revise and approve: `POST /` (save definition), `PATCH /:id` (every spec change makes a new `revision`), `POST /:id/submit { version, reason }` (Super Admin approval), `/:id/archive`, `/:id/restore`.
- Run and export: `POST /:id/run`, `GET /:id/export?format=CSV|PDF` (file).
- "Saved reports" tab: `GET /?mine=`.

**SA-082 Scheduled reports — `/reports/schedules`**
- Create: `POST /` with `{ name, definitionId | builtinKey, recipientIds[], recipientGroup?, frequency DAILY|WEEKLY|MONTHLY, time "HH:mm" (IST), dayOfWeek? (0–6), dayOfMonth? (1–28), centreId? }`. Built-in keys come from `GET /summary` → `builtinReports`.
- Manage: `PATCH /:id`, `/:id/pause`, `/:id/resume`, `/:id/archive`, `/:id/restore` (all `{ version, reason }` except PATCH).
- `GET /summary` fills the KPIs and `GET /calendar` the Calendar tab.
- Deliveries: `GET /deliveries?scheduleId=&status=&mine=` for the Delivery history and Failures tabs. A run shows `excluded[]` (recipients who lost access), `linkState` and `retries`.
- `GET /deliveries/:id/download`: the secure link, which only a recipient can open, for 48 hours.

## What is intentionally not available (keep neutral / disabled)

- **Sending SMS:** no gateway yet. In production a message is recorded as `FAILED`; show it as failed.
- **IMAP inbound e-mail, WhatsApp inbound webhook, click-to-call:** pending a provider decision.
- **Voice practice in the virtual trainer:** text only (`modes.voice: false`).
- **Live latency telemetry:** `uptime24hPercent` is null until status history builds up.

## Local testing

- Run the backend against the **dev database only** (`mokshasewa_crm_dev`, `OTP_PROVIDER=console`; the OTP prints in the backend console). **Never point at the live `mokshasewa` database.**
- Create test accounts with `npm run seed:crm-dev-users` (in `moksha-backend`).
- Check each screen as Super Admin, a centre Admin and a User:
  - lists are limited to the user's centre;
  - forbidden actions are disabled;
  - an approval cannot be decided by the person who made the request.

## Report when done

Update `docs/API_INTEGRATION_REPORT.md` with:
- per screen, what is wired;
- which slots stay neutral, and why;
- any endpoint you needed that does not exist (do not add it yourself);
- the lint and typecheck results.
