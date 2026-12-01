# Sewa Setu CRM — gap list (what the CRM cannot manage yet)

Audit of 1 December 2026. The CRM is meant to be the one place where all of Moksha Sewa is managed. This list shows what is still missing for that. Method: all 132 CRM pages opened in a browser (API mocked, no database touched), every link followed, every visible button checked; source code scanned for message-only buttons and prompt-based flows; every CMS Admin module compared with the CRM.

Fixed during the audit: Central Approvals, Users & Access Control and Roles crashed to a blank page when a summary field was missing — now safe.

## A. Whole areas the CRM does not manage yet (today only in CMS Admin, or not linked)

| # | Area | Today | What is needed for the CRM to manage it |
|---|---|---|---|
| A1 | Cases | CRM cases are separate from CMS cases. The mobile app and the website "Track request" read CMS cases, so changes in the CRM are not seen by families or field staff. | One case record (or a two-way bridge): CRM case ↔ CMS case, status/timeline back to the app and website tracking. |
| A2 | Volunteers | CMS → CRM only. CRM onboarding/activation and CRM assignments do not reach the CMS or the volunteer app. Volunteers are active in the app right after registering. | Two-way bridge: CRM activate → CMS verified + app access; CRM assignment → app; app accept/decline → CRM. Proper onboarding stepper UI; buttons for assign, hours, training, availability, deactivate/archive (APIs exist, no UI). |
| A3 | Staff (app users) | CRM users and mobile-app staff (CMS users) are separate accounts; the CRM only reads the CMS staff list. | Create / suspend / reset staff and their app access from the CRM. |
| A4 | Vehicles & service providers | CMS and CRM each keep their own vehicles and partners — two separate lists. | One list, managed in the CRM (migrate or link CMS records). |
| A5 | Donation campaigns | Only in CMS (website donation page). CRM "campaigns" are message broadcasts. | Create / edit / close donation campaigns and see their totals in CRM Finance. |
| A6 | Offline donations & receipts | CRM reads website donations and reconciles them. | Record offline/cash donations, reissue/cancel receipts, refunds from the CRM. |
| A7 | Careers / recruitment | Only in CMS (job postings, applications, AI screening). | HR recruitment module in the CRM (or a deliberate decision to keep it in CMS). |
| A8 | AI Calling & Chatbot settings | Agents, numbers, scripts, knowledge, chatbot training and settings only in CMS; CRM only reads calls/chats. | Configuration screens in the CRM (or a deliberate decision to keep them in CMS). |
| A9 | Newsletter subscribers, website enquiries list | Enquiries reach the CRM inbox; newsletter subscribers do not. | Subscriber list and unsubscribe in the CRM. |
| A10 | Printable forms MS-UB-01…05, MS-EWS-01/02 | Browser-only (localStorage), no menu link, not saved anywhere. | Open from a CRM request/case, pre-filled, saved to the server and attached to the case. |
| A11 | Website content (blogs, gallery, pages, SEO, FAQs, testimonials, menus) | CMS only. | Decision: keep website content in the CMS (recommended) or move to the CRM. |

## B. Pages that are placeholders ("This section isn't connected yet")

| Page | URL |
|---|---|
| User → Reports & Support | /dashboard/user/reports-support |
| User → Settings | /dashboard/user/settings |
| User → Training & Performance | /dashboard/user/training-performance |

No broken links (404) were found among the 132 pages.

## E. Flows that use the browser's small prompt / confirm boxes instead of a proper form or modal

About 230 prompt/confirm/choose calls. They work, but each should become a proper form or modal (field labels, pickers, validation). Biggest users: generic request/case/task actions (useScreenActions 42, useOperations 15), Finance (13), Workforce/planner (11), City & Zone (10), Backup Schedule (10), SLA (9), Knowledge Base (9), Consent & Privacy (9), Platform screens SA-071…082 (8), Organisation Setup (7), Incidents (7), AI screens (6). Volunteer onboarding is the worst case: the action name is typed into a text box.

## C. Buttons that only show a message (toast/alert) — need a real page, modal or popup

| Screen file | Buttons |
|---|---|
| screens-b | AI auto-fill, Save draft, Voice input, Resume draft, Escalate, Request clarification, Save update, Escalate to Admin, Voice note, Call reporting Admin, Call contact, WhatsApp reply, Add feedback |
| US014OfficialEmail | Compose, Forward, CC / BCC, Attach, Template, Link case, Save draft, Schedule, Internal note |
| screens-a | Open hub, Ask AI, View SOP, Request correction, Personal settings, Attendance correction, Escalate |
| US018AiSmartSearch | Voice, Search, Ask AI, Summarise, Draft daily report, Prepare report, Review AI usage |
| US025DailyReports | Save draft, Voice note, Edit preferences, Manage own sessions, Raise support ticket, Submit confidential complaint, View ticket history |
| SA055CourseManagement | Create course, Review content, Add lesson, Upload SOP / video, Preview, Publish review |
| SA057VirtualTrainer | Preview lesson, Submit configuration, Voice practice, Text practice, Run scenario, Review release |
| US015WhatsAppDesk | New message, Use template, Media, Link case, Review delivery, Request handover |
| SA058Assessments | Review assessment, Issue approved certificate, Exam builder, Preview certificate, Retest |
| US013CommunicationHub | New internal message, Share official file, Reply, Acknowledge, View handover |
| US016CallingFollowups | Schedule callback, Call history, AI summary, Escalate, View calendar |
| US022Assessment | Start assessment, Review instructions, View certificate, Request review, Request assessment review |
| SA004Approvals | Review selected, Reassign, Approval settings |
| SA019WorkflowBuilder | Submit for approval, Compare changes, Edit branch, Review node |
| SA051AiCostUsage | Review limits, Open usage report, Billing exceptions |
| SA053AiSmartSearch | Ask AI, View, Search |
| SA054TrainingAcademy | Assign course, Review results, Training calendar, Review overdue |
| SA056RoleTraining | Preview learners, Assign training, Check conflicts |
| SA059Performance | Review performance, Assign coaching, Review quality, Coaching history |
| SA060Recognition | Nominate, Approve recognition, Preview award, Review nomination |
| US020ExpensesReimbursement | View claim history, View, Filter claims, Resume draft |
| SA002LiveOperations | Escalate, Manual override, Pause case automation |
| SA003Notifications | Assign owner, Escalate, Retry failed |
| US012TaskExecution | Add voice note, Request clarification, Escalate |
| US021MyTraining | Resume last lesson, Voice practice |
| US023Performance | View work history, Review feedback, View recognition |
| SA007Departments | View performance, Configure workflow |
| SA064SessionMonitoring | Review session |
| SA065DeviceManagement | Review device |
| US011MyTasks | List view, Calendar view |
| US019VehicleMaterialRequests | Save draft, View request status |
| US024KnowledgeBase | Open full SOP, Ask AI about SOP |
| SA001Dashboard | Pause automation |
| SA005OrganisationSetup | Review policies |
| SA006CityZone | Sync preview |
| SA008Users | Edit access |
| SA013LeadsRequests | Review routing |
| SA014RequestDetails | Escalate |
| SA016CaseDetails | Preview evidence |
| SA017Tasks | Review failed delivery |
| SA052CommunicationTemplates | Test send |
| US017AiChatbot | Review usage |

## D. Buttons that are always disabled (no action behind them)

| Page | Buttons |
|---|---|
| dashboard | Pause automation |
| admin | Escalate |
| admin/approvals | Escalate, Preview invoice |
| admin/communication-hub | Assign conversation, Emergency callback, Human takeover, Reassign, Review cost, Review failures |
| admin/communication-hub/email | Assign thread, Compose email, Handover, Internal note, Link case, Preview attachment, Reply / forward, Review draft |
| admin/complaints-support | Assign complaint, Confidential queue, Escalate, Independent review, Record response, Review queue |
| admin/finance-donations | Escalate, Request budget, Review invoice |
| admin/fleet-resources | Record handover |
| admin/live-operations | Contact team, Escalate, Escalate to Super Admin |
| admin/notifications | Delivery history, Retry review |
| admin/requests-cases | Escalate |
| admin/requests-cases/create-request | AI auto-fill, Cancel, Find existing contact, Resume draft, Voice input |
| admin/requests-cases/legacy-requests | Escalate, Review delayed cases, Update status |
| admin/requests-cases/verification | Escalate |
| admin/staff-volunteers | Contact member, Review SOS |
| admin/tasks-workflow | Escalate |
| admin/team-management | Request update |
| admin/training-performance | Review results, Send reminder, View course |
| super-admin | Pause automation |
| super-admin/automation-ai/workflow-builder | Compare changes, Edit branch, Review node, Run simulation, View versions |
| super-admin/case-workflow/case-details | Add case note |
| super-admin/case-workflow/tasks | Reassign selected, Review failed delivery |
| super-admin/city-zone-centres | Sync preview |
| super-admin/communication-hub/email-accounts | Connect mailbox, Manage assignments, Save rule, Test connection, Test routing |
| super-admin/communication-hub/email-workspace | Assign, Compose email, Forward, Link case, Reply |
| super-admin/communication-hub/templates | Preview, Review version |
| super-admin/communication-hub/unified-dashboard | Assign conversation, Open inbox, Review failures |
| super-admin/communication-hub/whatsapp-desk | Assign conversation, New message, Open chat, Send reply, Use template |
| super-admin/communication-hub/whatsapp-monitoring | Assign, Audit chat, Escalate, Reassign, Review rule |
| super-admin/departments-centres | Configure workflow, View performance |
| super-admin/live-operations | Escalate, Manual override, Pause case automation |
| super-admin/organisation-setup | Review policies |
| super-admin/sewa-operations | Review routing |
| super-admin/sewa-operations/live-monitoring | Contact member, Reassign |
| super-admin/sewa-operations/request-details | Escalate, Request missing documents |
| super-admin/sewa-operations/service-network | Assign liaison |
| user | Ask AI, Make call, Open hub, Send reply, Submit expense |
| user/communication-hub/calling | Save outcome |
| user/communication-hub/chatbot | Escalate to Admin, Report incorrect reply, Request AI resume, Send reviewed reply |
| user/communication-hub/email | AI draft, Reply |
| user/communication-hub/whatsapp | Internal note, Send reply |
| user/my-cases/completion | Add feedback |
| user/my-cases/details | Call contact, Call reporting Admin, Escalate to Admin, Save update, Voice note, WhatsApp reply |
| user/my-profile | Attendance correction, Personal settings |
| user/my-profile-hrms | Attendance correction, Personal settings |
| user/my-tasks/execution | Add voice note, Escalate, Request clarification, Upload evidence |
| user/notifications | Acknowledge selected, Mark read, View SOP |
| user/notifications-instructions | Acknowledge selected, Mark read, View SOP |
| user/sewa-requests | Escalate |
| user/sewa-requests/create | AI auto-fill, Resume draft, Voice input |
| user/sewa-requests/verification | Escalate, Request clarification |
| super-admin/system-security/sessions | Export, Filter by risk (no handler) |
| super-admin/system-security/devices | Export (no handler) |