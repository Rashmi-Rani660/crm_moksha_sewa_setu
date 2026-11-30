# Sewa Setu CRM — backend endpoint reference

Generated from the backend route files on 30 November 2026 (639 endpoints). Base URL: `/api/v1/crm`. Every endpoint except the public sign-in routes under `/auth` and `/comms/leads/webhook` needs `Authorization: Bearer <accessToken>`.

Columns: method, path, permission (`module.action` from the role's grants; `signed-in` = any signed-in CRM user — the service may still restrict by owner / role).

## /auth

```
POST   /auth/login/otp                                                signed-in
POST   /auth/login                                                    signed-in
POST   /auth/device/verify                                            signed-in
POST   /auth/device/resend                                            signed-in
POST   /auth/device/deny                                              signed-in
POST   /auth/password/forgot                                          signed-in
POST   /auth/password/reset                                           signed-in
POST   /auth/refresh                                                  signed-in
POST   /auth/logout                                                   signed-in
GET    /auth/me                                                       signed-in
POST   /auth/password/change                                          signed-in
GET    /auth/sessions                                                 signed-in
DELETE /auth/sessions/:id                                             signed-in
GET    /auth/devices                                                  signed-in
DELETE /auth/devices/:id                                              signed-in
```

## /comms

```
POST   /comms/leads/webhook                                           signed-in
GET    /comms/insights/calls/stats                                    communication.view
GET    /comms/insights/calls                                          communication.view
GET    /comms/insights/chatbot/stats                                  communication.view
GET    /comms/summary                                                 communication.view
GET    /comms/sync                                                    communication.view
POST   /comms/sync                                                    communication.manage
GET    /comms/conversations                                           communication.view
POST   /comms/conversations                                           communication.create
GET    /comms/conversations/:id                                       communication.view
PATCH  /comms/conversations/:id                                       communication.create
POST   /comms/conversations/:id/assign                                communication.assign
POST   /comms/conversations/:id/status                                communication.create
POST   /comms/conversations/:id/reply                                 communication.create
POST   /comms/conversations/:id/notes                                 communication.create
POST   /comms/conversations/:id/calls                                 communication.create
POST   /comms/conversations/:id/convert                               requests.create
GET    /comms/templates                                               communication.view
POST   /comms/templates                                               communication.manage
GET    /comms/templates/:id                                           communication.view
PATCH  /comms/templates/:id                                           communication.manage
POST   /comms/templates/:id/preview                                   communication.view
POST   /comms/templates/:id/submit                                    communication.manage
POST   /comms/templates/:id/archive                                   communication.manage
POST   /comms/templates/:id/restore                                   communication.manage
GET    /comms/campaigns                                               communication.view
POST   /comms/campaigns                                               communication.manage
GET    /comms/campaigns/:id                                           communication.view
GET    /comms/campaigns/:id/messages                                  communication.view
PATCH  /comms/campaigns/:id                                           communication.manage
POST   /comms/campaigns/:id/submit                                    communication.manage
POST   /comms/campaigns/:id/cancel                                    communication.manage
GET    /comms/opt-outs                                                communication.view
POST   /comms/opt-outs                                                communication.create
POST   /comms/opt-outs/:id/revoke                                     communication.manage
GET    /comms/leads                                                   communication.view
POST   /comms/leads                                                   communication.create
GET    /comms/leads/:id                                               communication.view
PATCH  /comms/leads/:id                                               communication.create
POST   /comms/leads/:id/status                                        communication.create
POST   /comms/leads/:id/assign                                        communication.assign
GET    /comms/mailboxes                                               communication.view
POST   /comms/mailboxes                                               communication.manage
PATCH  /comms/mailboxes/:id                                           communication.manage
GET    /comms/mailboxes/:id                                           communication.view
POST   /comms/mailboxes/:id/archive                                   communication.manage
POST   /comms/mailboxes/:id/restore                                   communication.manage
GET    /comms/channels                                                signed-in
POST   /comms/channels                                                communication.create
PATCH  /comms/channels/:id                                            signed-in
POST   /comms/channels/:id/archive                                    signed-in
POST   /comms/channels/:id/restore                                    signed-in
GET    /comms/channels/:id/posts                                      signed-in
POST   /comms/channels/:id/posts                                      signed-in
PATCH  /comms/channels/:id/posts/:postId                              signed-in
POST   /comms/channels/:id/posts/:postId/remove                       signed-in
GET    /comms/meetings                                                signed-in
POST   /comms/meetings                                                signed-in
GET    /comms/meetings/:id                                            signed-in
PATCH  /comms/meetings/:id                                            signed-in
POST   /comms/meetings/:id/respond                                    signed-in
POST   /comms/meetings/:id/complete                                   signed-in
POST   /comms/meetings/:id/cancel                                     signed-in
```

## /approvals

```
GET    /approvals                                                     approvals.view
GET    /approvals/summary                                             approvals.view
GET    /approvals/:id                                                 approvals.view
POST   /approvals/:id/decision                                        approvals.approve
POST   /approvals/:id/cancel                                          approvals.view
```

## /audit-logs

```
GET    /audit-logs/integrity                                          audit.view
POST   /audit-logs/integrity/seal                                     audit.view
POST   /audit-logs/integrity/verify                                   audit.view
GET    /audit-logs                                                    audit.view
```

## /cases

```
GET    /cases                                                         cases.view
GET    /cases/summary                                                 cases.view
GET    /cases/:id                                                     cases.view
GET    /cases/:id/timeline                                            cases.view
PATCH  /cases/:id                                                     cases.edit
POST   /cases/:id/documents                                           cases.edit
POST   /cases/:id/assign                                              cases.assign
POST   /cases/:id/start                                               cases.edit
POST   /cases/:id/hold                                                cases.edit
POST   /cases/:id/release                                             cases.edit
POST   /cases/:id/service-delivered                                   cases.edit
POST   /cases/:id/priority                                            cases.manage
POST   /cases/:id/closure                                             cases.edit
POST   /cases/:id/cancel                                              cases.manage
POST   /cases/:id/reopen                                              cases.edit
POST   /cases/:id/sla/pause                                           sla.manage
POST   /cases/:id/sla/resume                                          sla.manage
POST   /cases/:id/apply-workflow                                      tasks.create
POST   /cases/:id/notes                                               cases.edit
GET    /cases/:id/feedback                                            cases.view
POST   /cases/:id/feedback                                            cases.edit
```

## /dashboard

```
GET    /dashboard                                                     dashboard.view
```

## /drafts

```
GET    /drafts                                                        signed-in
POST   /drafts                                                        signed-in
GET    /drafts/:id                                                    signed-in
PATCH  /drafts/:id                                                    signed-in
POST   /drafts/:id/discard                                            signed-in
POST   /drafts/:id/restore                                            signed-in
POST   /drafts/:id/submit                                             signed-in
```

## /departments

```
GET    /departments                                                   departments.view
GET    /departments/hierarchy                                         users.view
POST   /departments/import-cms                                        departments.create
GET    /departments/:id                                               departments.view
POST   /departments                                                   departments.create
PATCH  /departments/:id                                               departments.edit
POST   /departments/:id/archive                                       departments.archive
POST   /departments/:id/restore                                       departments.archive
```

## /documents

```
POST   /documents/:id/verification                                    signed-in
POST   /documents/:id/archive                                         signed-in
```

## /geography

```
GET    /geography/tree                                                geography.view
GET    /geography/coverage/:pincode                                   geography.view
GET    /geography/states                                              geography.view
POST   /geography/states                                              geography.create
GET    /geography/states/:id                                          geography.view
POST   /geography/states/:id/archive                                  geography.archive
POST   /geography/states/:id/restore                                  geography.archive
PATCH  /geography/states/:id                                          geography.edit
GET    /geography/cities                                              geography.view
POST   /geography/cities                                              geography.create
GET    /geography/cities/:id                                          geography.view
POST   /geography/cities/:id/restore                                  geography.archive
PATCH  /geography/cities/:id                                          geography.edit
POST   /geography/cities/:id/activate                                 geography.edit
POST   /geography/cities/:id/status                                   geography.edit
POST   /geography/cities/:id/archive                                  geography.archive
GET    /geography/zones                                               geography.view
POST   /geography/zones                                               geography.create
GET    /geography/zones/:id                                           geography.view
POST   /geography/zones/:id/archive                                   geography.archive
POST   /geography/zones/:id/restore                                   geography.archive
PATCH  /geography/zones/:id                                           geography.edit
GET    /geography/centres                                             geography.view
GET    /geography/centres/:id                                         geography.view
POST   /geography/centres                                             geography.create
PATCH  /geography/centres/:id                                         geography.edit
POST   /geography/centres/:id/restore                                 geography.archive
POST   /geography/centres/:id/status                                  geography.create
POST   /geography/centres/:id/archive                                 geography.archive
GET    /geography/pincodes                                            geography.view
POST   /geography/pincodes                                            geography.edit
GET    /geography/pincodes/:pincode                                   geography.view
PATCH  /geography/pincodes/:pincode                                   geography.edit
POST   /geography/pincodes/:pincode/restore                           geography.edit
POST   /geography/pincodes/:pincode/archive                           geography.edit
```

## /master-data

```
GET    /master-data/types                                             master_data.view
GET    /master-data/id-series                                         master_data.view
POST   /master-data/import                                            master_data.create
GET    /master-data                                                   master_data.view
GET    /master-data/:id                                               master_data.view
GET    /master-data/:id/history                                       master_data.view
POST   /master-data                                                   master_data.create
PATCH  /master-data/:id                                               master_data.edit
POST   /master-data/:id/status                                        master_data.archive
```

## /notifications

```
GET    /notifications                                                 signed-in
GET    /notifications/preferences                                     signed-in
PUT    /notifications/preferences                                     signed-in
GET    /notifications/summary                                         signed-in
POST   /notifications/read-all                                        signed-in
POST   /notifications/:id/read                                        signed-in
POST   /notifications/:id/acknowledge                                 signed-in
POST   /notifications/:id/dismiss                                     signed-in
GET    /notifications/queue                                           notifications.view
GET    /notifications/queue/summary                                   notifications.view
GET    /notifications/broadcasts                                      notifications.view
POST   /notifications/broadcasts/preview                              notifications.create
POST   /notifications/broadcasts                                      notifications.create
GET    /notifications/broadcasts/:id                                  notifications.view
PATCH  /notifications/broadcasts/:id                                  notifications.create
POST   /notifications/broadcasts/:id/submit                           notifications.create
POST   /notifications/broadcasts/:id/cancel                           notifications.create
```

## /organisation

```
GET    /organisation                                                  organisation.view
PATCH  /organisation                                                  organisation.edit
POST   /organisation/certificates                                     organisation.edit
PUT    /organisation/certificates/:certificateId                      organisation.edit
POST   /organisation/certificates/:certificateId/verification         organisation.approve
POST   /organisation/certificates/:certificateId/archive              organisation.edit
```

## /requests

```
GET    /requests                                                      requests.view
GET    /requests/summary                                              requests.view
GET    /requests/sync                                                 requests.view
POST   /requests/sync                                                 requests.manage
POST   /requests                                                      requests.create
GET    /requests/:id                                                  requests.view
GET    /requests/:id/timeline                                         requests.view
GET    /requests/:id/documents                                        requests.view
POST   /requests/:id/documents                                        requests.edit
PATCH  /requests/:id                                                  requests.edit
POST   /requests/:id/assign                                           requests.assign
POST   /requests/:id/start-verification                               requests.edit
POST   /requests/:id/checklist                                        requests.edit
POST   /requests/:id/legal                                            requests.edit
POST   /requests/:id/verify                                           requests.approve
POST   /requests/:id/hold                                             requests.edit
POST   /requests/:id/release                                          requests.edit
POST   /requests/:id/reject                                           requests.approve
POST   /requests/:id/duplicate                                        requests.edit
POST   /requests/:id/cancel                                           requests.edit
POST   /requests/:id/coverage-override                                requests.manage
POST   /requests/:id/sla/pause                                        sla.manage
POST   /requests/:id/sla/resume                                       sla.manage
POST   /requests/:id/convert                                          cases.create
```

## /roles

```
GET    /roles/catalogue                                               roles.view
POST   /roles/preview                                                 roles.view
GET    /roles                                                         roles.view
GET    /roles/:id                                                     roles.view
POST   /roles                                                         roles.create
PATCH  /roles/:id                                                     roles.edit
POST   /roles/:id/archive                                             roles.archive
POST   /roles/:id/restore                                             roles.archive
POST   /roles/:id/change-requests                                     roles.edit
```

## /sla

```
GET    /sla/rules                                                     sla.view
PATCH  /sla/rules/:id                                                 sla.edit
GET    /sla/monitor                                                   sla.view
GET    /sla/escalations                                               sla.view
POST   /sla/escalations                                               sla.manage
GET    /sla/escalations/:id                                           sla.view
POST   /sla/escalations/:id/reassign                                  sla.manage
POST   /sla/escalations/:id/resolve                                   sla.manage
POST   /sla/escalations/:id/acknowledge                               sla.view
```

## /tasks

```
GET    /tasks/templates                                               workflows.view
GET    /tasks/templates/:id                                           workflows.view
POST   /tasks/templates                                               workflows.create
GET    /tasks/templates/:id/history                                   workflows.view
PATCH  /tasks/templates/:id                                           workflows.edit
POST   /tasks/templates/:id/archive                                   workflows.archive
POST   /tasks/templates/:id/restore                                   workflows.archive
GET    /tasks                                                         tasks.view
GET    /tasks/summary                                                 tasks.view
GET    /tasks/assignees                                               tasks.assign
POST   /tasks                                                         tasks.create
GET    /tasks/conflicts                                               tasks.assign
GET    /tasks/:id                                                     tasks.view
PATCH  /tasks/:id                                                     tasks.edit
POST   /tasks/:id/accept                                              tasks.edit
POST   /tasks/:id/decline                                             tasks.edit
POST   /tasks/:id/start                                               tasks.edit
POST   /tasks/:id/checklist                                           tasks.edit
POST   /tasks/:id/evidence                                            tasks.edit
POST   /tasks/:id/submit                                              tasks.edit
POST   /tasks/:id/approve                                             tasks.approve
POST   /tasks/:id/return                                              tasks.approve
POST   /tasks/:id/reassign                                            tasks.assign
POST   /tasks/:id/cancel                                              tasks.edit
```

## /users

```
GET    /users                                                         users.view
GET    /users/summary                                                 users.view
GET    /users/cms-lookup                                              users.create
POST   /users                                                         users.create
GET    /users/hrms-status                                             users.view
GET    /users/:id                                                     users.view
GET    /users/:id/sessions                                            users.view
PATCH  /users/:id                                                     users.edit
POST   /users/:id/submit                                              users.create
POST   /users/:id/access                                              users.edit
POST   /users/:id/hrms-refresh                                        users.edit
POST   /users/:id/suspend                                             users.edit
POST   /users/:id/reactivate                                          users.edit
POST   /users/:id/exit                                                users.archive
POST   /users/:id/sessions/revoke                                     users.edit
POST   /users/:id/sessions/:sessionId/revoke                          users.edit
GET    /users/:id/devices                                             users.view
POST   /users/:id/devices/:deviceId/revoke                            users.edit
POST   /users/:id/password-mode                                       users.manage
```

## /volunteers

```
GET    /volunteers                                                    volunteers.view
GET    /volunteers/summary                                            volunteers.view
GET    /volunteers/sync                                               volunteers.view
POST   /volunteers/sync                                               volunteers.create
POST   /volunteers                                                    volunteers.create
GET    /volunteers/:id                                                volunteers.view
PATCH  /volunteers/:id                                                volunteers.edit
POST   /volunteers/:id/screen                                         volunteers.edit
POST   /volunteers/:id/consent                                        volunteers.edit
POST   /volunteers/:id/induction                                      volunteers.edit
POST   /volunteers/:id/verify-id                                      volunteers.approve
POST   /volunteers/:id/activate                                       volunteers.approve
POST   /volunteers/:id/reject                                         volunteers.approve
POST   /volunteers/:id/deactivate                                     volunteers.edit
POST   /volunteers/:id/archive                                        volunteers.archive
POST   /volunteers/:id/restore                                        volunteers.archive
POST   /volunteers/:id/availability                                   volunteers.edit
POST   /volunteers/:id/training                                       volunteers.edit
GET    /volunteers/:id/assignments                                    volunteers.view
POST   /volunteers/:id/assignments                                    volunteers.assign
POST   /volunteers/:id/assignments/:assignmentId/complete             volunteers.assign
POST   /volunteers/:id/assignments/:assignmentId/cancel               volunteers.assign
GET    /volunteers/:id/hours                                          volunteers.view
POST   /volunteers/:id/hours                                          volunteers.edit
```

## /fleet

```
GET    /fleet/summary                                                 fleet.view
GET    /fleet/vehicles                                                fleet.view
POST   /fleet/vehicles                                                fleet.create
GET    /fleet/vehicles/:id                                            fleet.view
PATCH  /fleet/vehicles/:id                                            fleet.edit
POST   /fleet/vehicles/:id/status                                     fleet.edit
POST   /fleet/vehicles/:id/driver                                     fleet.assign
POST   /fleet/vehicles/:id/archive                                    fleet.archive
POST   /fleet/vehicles/:id/restore                                    fleet.archive
GET    /fleet/vehicles/:id/maintenance                                fleet.view
POST   /fleet/vehicles/:id/maintenance                                fleet.edit
PATCH  /fleet/vehicles/:id/maintenance/:maintenanceId                 fleet.edit
POST   /fleet/vehicles/:id/maintenance/:maintenanceId/start           fleet.edit
POST   /fleet/vehicles/:id/maintenance/:maintenanceId/complete        fleet.edit
POST   /fleet/vehicles/:id/maintenance/:maintenanceId/cancel          fleet.edit
GET    /fleet/drivers                                                 fleet.view
POST   /fleet/drivers                                                 fleet.create
GET    /fleet/drivers/:id                                             fleet.view
PATCH  /fleet/drivers/:id                                             fleet.edit
POST   /fleet/drivers/:id/verify-licence                              fleet.approve
POST   /fleet/drivers/:id/duty                                        fleet.assign
POST   /fleet/drivers/:id/deactivate                                  fleet.edit
POST   /fleet/drivers/:id/activate                                    fleet.edit
POST   /fleet/drivers/:id/archive                                     fleet.archive
POST   /fleet/drivers/:id/restore                                     fleet.archive
GET    /fleet/trips                                                   fleet.view
POST   /fleet/trips                                                   fleet.create
GET    /fleet/trips/:id                                               fleet.view
PATCH  /fleet/trips/:id                                               fleet.create
POST   /fleet/trips/:id/dispatch                                      fleet.assign
POST   /fleet/trips/:id/start                                         fleet.view
POST   /fleet/trips/:id/complete                                      fleet.view
POST   /fleet/trips/:id/cancel                                        fleet.create
POST   /fleet/trips/:id/costs                                         fleet.create
```

## /network

```
GET    /network/summary                                               service_network.view
GET    /network/partners                                              service_network.view
POST   /network/partners                                              service_network.create
GET    /network/partners/:id                                          service_network.view
PATCH  /network/partners/:id                                          service_network.edit
POST   /network/partners/:id/verification                             service_network.approve
POST   /network/partners/:id/deactivate                               service_network.edit
POST   /network/partners/:id/activate                                 service_network.edit
POST   /network/partners/:id/archive                                  service_network.archive
POST   /network/partners/:id/restore                                  service_network.archive
POST   /network/partners/:id/agreements                               service_network.edit
PATCH  /network/partners/:id/agreements/:agreementId                  service_network.edit
POST   /network/partners/:id/agreements/:agreementId/activate         service_network.approve
POST   /network/partners/:id/agreements/:agreementId/terminate        service_network.approve
```

## /inventory

```
GET    /inventory/summary                                             inventory.view
GET    /inventory/items                                               inventory.view
POST   /inventory/items                                               inventory.edit
GET    /inventory/items/:id                                           inventory.view
PATCH  /inventory/items/:id                                           inventory.edit
POST   /inventory/items/:id/archive                                   inventory.archive
POST   /inventory/items/:id/restore                                   inventory.archive
GET    /inventory/my-resource-requests                                signed-in
POST   /inventory/resource-requests                                   signed-in
GET    /inventory/stock                                               inventory.view
GET    /inventory/movements                                           inventory.view
POST   /inventory/stock/receipts                                      inventory.edit
POST   /inventory/stock/returns                                       inventory.edit
POST   /inventory/stock/transfers                                     inventory.edit
GET    /inventory/material-requests                                   inventory.view
POST   /inventory/material-requests                                   inventory.create
GET    /inventory/material-requests/:id                               inventory.view
PATCH  /inventory/material-requests/:id                               inventory.create
POST   /inventory/material-requests/:id/cancel                        inventory.create
POST   /inventory/material-requests/:id/issue                         inventory.edit
GET    /inventory/purchase-requests                                   inventory.view
POST   /inventory/purchase-requests                                   inventory.create
GET    /inventory/purchase-requests/:id                               inventory.view
PATCH  /inventory/purchase-requests/:id                               inventory.create
POST   /inventory/purchase-requests/:id/cancel                        inventory.create
POST   /inventory/purchase-requests/:id/receive                       inventory.edit
GET    /inventory/stock-audits                                        inventory.view
POST   /inventory/stock-audits                                        inventory.edit
GET    /inventory/stock-audits/:id                                    inventory.view
```

## /workforce

```
GET    /workforce/attendance/me                                       attendance.view
POST   /workforce/attendance/check-in                                 attendance.create
POST   /workforce/attendance/check-out                                attendance.create
GET    /workforce/attendance                                          attendance.view
POST   /workforce/attendance/corrections                              attendance.edit
GET    /workforce/team-availability                                   attendance.view
GET    /workforce/leave                                               attendance.view
POST   /workforce/leave                                               attendance.create
PATCH  /workforce/leave/:id                                           attendance.create
POST   /workforce/leave/:id/cancel                                    attendance.create
GET    /workforce/duty/me                                             attendance.view
POST   /workforce/duty/start                                          attendance.create
POST   /workforce/duty/consent                                        attendance.create
POST   /workforce/duty/location                                       attendance.create
POST   /workforce/duty/safety                                         attendance.create
POST   /workforce/duty/end                                            attendance.create
GET    /workforce/planner                                             planner.view
POST   /workforce/planner                                             planner.create
PATCH  /workforce/planner/:id                                         planner.edit
POST   /workforce/planner/:id/done                                    planner.edit
POST   /workforce/planner/:id/cancel                                  planner.edit
POST   /workforce/planner/:id/restore                                 planner.edit
GET    /workforce/handovers/recipients                                planner.create
GET    /workforce/handovers                                           planner.view
POST   /workforce/handovers                                           planner.create
GET    /workforce/handovers/:id                                       planner.view
PATCH  /workforce/handovers/:id                                       planner.edit
POST   /workforce/handovers/:id/acknowledge                           planner.view
```

## /live

```
GET    /live/emergency-queue                                          live_operations.view
GET    /live/roster                                                   live_operations.view
GET    /live/duty/:id/trail                                           live_operations.manage
```

## /finance

```
GET    /finance/summary                                               finance.view
GET    /finance/funds                                                 finance.view
GET    /finance/fund-utilisation                                      finance.view
POST   /finance/funds                                                 finance.manage
GET    /finance/funds/:id                                             finance.view
PATCH  /finance/funds/:id                                             finance.manage
POST   /finance/funds/:id/archive                                     finance.manage
POST   /finance/funds/:id/restore                                     finance.manage
GET    /finance/ledger                                                finance.view
POST   /finance/ledger/entries                                        finance.approve
POST   /finance/ledger/transfers                                      finance.approve
GET    /finance/expenses                                              finance.view
POST   /finance/expenses                                              finance.create
GET    /finance/expenses/:id                                          finance.view
PATCH  /finance/expenses/:id                                          finance.create
POST   /finance/expenses/:id/submit                                   finance.create
POST   /finance/expenses/:id/return                                   finance.approve
POST   /finance/expenses/:id/cancel                                   finance.create
POST   /finance/expenses/:id/fund                                     finance.approve
POST   /finance/expenses/:id/pay                                      finance.approve
GET    /finance/budgets                                               finance.view
POST   /finance/budgets                                               finance.approve
GET    /finance/budgets/:id                                           finance.view
PATCH  /finance/budgets/:id                                           finance.approve
POST   /finance/budgets/:id/submit                                    finance.approve
POST   /finance/budgets/:id/revise                                    finance.approve
POST   /finance/budgets/:id/close                                     finance.approve
GET    /finance/donations/summary                                     finance.view
GET    /finance/donations                                             finance.view
GET    /finance/donations/:id                                         finance.view
POST   /finance/donations/:id/reconcile                               finance.edit
POST   /finance/donations/:id/exception                               finance.edit
POST   /finance/donations/:id/clear-exception                         finance.edit
POST   /finance/donations/:id/reverse                                 finance.approve
GET    /finance/donors                                                finance.view
GET    /finance/donors/:id                                            finance.view
GET    /finance/csr                                                   finance.view
POST   /finance/csr                                                   finance.create
GET    /finance/csr/:id                                               finance.view
PATCH  /finance/csr/:id                                               finance.edit
POST   /finance/csr/:id/diligence                                     finance.edit
POST   /finance/csr/:id/stage                                         finance.edit
POST   /finance/csr/:id/funds                                         finance.approve
POST   /finance/csr/:id/archive                                       finance.edit
POST   /finance/csr/:id/restore                                       finance.edit
```

## /ai

```
GET    /ai/assist/usage                                               signed-in
GET    /ai/assist/conversations                                       communication.view
POST   /ai/assist/conversations/:id/takeover                          communication.create
POST   /ai/assist/conversations/:id/handback                          communication.create
POST   /ai/assist/conversations/:id/suggest                           communication.create
GET    /ai/assist/feedback                                            signed-in
POST   /ai/assist/feedback                                            communication.view
POST   /ai/assist/feedback/:id/review                                 ai_automation.edit
GET    /ai/status                                                     ai_automation.view
GET    /ai/search                                                     ai_automation.view
POST   /ai/summaries/:entityType/:id                                  ai_automation.view
POST   /ai/reply-drafts/:id                                           communication.create
GET    /ai/suggest-assignees/:entityType/:id                          ai_automation.view
GET    /ai/rules/catalogue                                            ai_automation.view
GET    /ai/rules                                                      ai_automation.view
POST   /ai/rules                                                      ai_automation.create
GET    /ai/rules/:id                                                  ai_automation.view
PATCH  /ai/rules/:id                                                  ai_automation.edit
POST   /ai/rules/:id/submit                                           ai_automation.edit
POST   /ai/rules/:id/pause                                            ai_automation.manage
POST   /ai/rules/:id/resume                                           ai_automation.manage
POST   /ai/rules/:id/archive                                          ai_automation.manage
POST   /ai/rules/:id/restore                                          ai_automation.manage
GET    /ai/runs                                                       ai_automation.view
POST   /ai/runs/:id/review                                            ai_automation.edit
GET    /ai/tests                                                      ai_automation.view
POST   /ai/tests                                                      ai_automation.create
POST   /ai/tests/:id/archive                                          ai_automation.manage
POST   /ai/tests/run                                                  ai_automation.manage
```

## /knowledge-base

```
GET    /knowledge-base                                                knowledge_base.view
POST   /knowledge-base                                                knowledge_base.create
GET    /knowledge-base/:id                                            knowledge_base.view
PATCH  /knowledge-base/:id                                            knowledge_base.edit
POST   /knowledge-base/:id/submit                                     knowledge_base.edit
POST   /knowledge-base/:id/withdraw                                   knowledge_base.edit
POST   /knowledge-base/:id/archive                                    knowledge_base.archive
POST   /knowledge-base/:id/restore                                    knowledge_base.archive
POST   /knowledge-base/:id/acknowledge                                knowledge_base.view
GET    /knowledge-base/:id/acknowledgements                           knowledge_base.edit
```

## /complaints

```
GET    /complaints                                                    complaints.view
POST   /complaints                                                    complaints.create
GET    /complaints/:id                                                complaints.view
PATCH  /complaints/:id                                                complaints.edit
POST   /complaints/:id/assign                                         complaints.assign
POST   /complaints/:id/investigation                                  complaints.edit
POST   /complaints/:id/resolve                                        complaints.edit
POST   /complaints/:id/close                                          complaints.approve
POST   /complaints/:id/reopen                                         complaints.edit
```

## /training

```
GET    /training/virtual-trainers/available                           training.view
GET    /training/virtual-trainers/practice                            training.view
POST   /training/virtual-trainers/practice                            training.view
GET    /training/virtual-trainers/practice/:id                        training.view
POST   /training/virtual-trainers/practice/:id/turns                  training.view
POST   /training/virtual-trainers/practice/:id/finish                 training.view
POST   /training/virtual-trainers/practice/:id/abandon                training.view
POST   /training/virtual-trainers/practice/:id/review                 training.approve
GET    /training/virtual-trainers                                     training.edit
POST   /training/virtual-trainers                                     training.create
GET    /training/virtual-trainers/:id                                 training.edit
PATCH  /training/virtual-trainers/:id                                 training.edit
POST   /training/virtual-trainers/:id/submit                          training.edit
POST   /training/virtual-trainers/:id/status                          training.edit
GET    /training/virtual-trainers/:id/sessions                        communication.view
GET    /training/summary                                              training.view
GET    /training/me                                                   training.view
GET    /training/courses                                              training.view
POST   /training/courses                                              training.create
GET    /training/courses/:id                                          training.view
PATCH  /training/courses/:id                                          training.edit
POST   /training/courses/:id/publish                                  training.approve
POST   /training/courses/:id/archive                                  training.approve
POST   /training/courses/:id/restore                                  training.approve
POST   /training/courses/:id/assign                                   training.assign
GET    /training/assignments                                          training.view
POST   /training/assignments/:id/lessons                              training.view
POST   /training/assignments/:id/attempts                             training.view
POST   /training/assignments/:id/cancel                               training.assign
```

## /performance

```
GET    /performance                                                   training.view
GET    /performance/recognition                                       training.view
POST   /performance/recognition                                       training.create
POST   /performance/recognition/:id/withdraw                          training.create
```

## /security

```
GET    /security/lockdowns/summary                                    security.view
POST   /security/lockdowns/preview                                    security.manage
GET    /security/lockdowns                                            security.view
POST   /security/lockdowns                                            security.manage
GET    /security/lockdowns/:id                                        security.view
POST   /security/lockdowns/:id/release                                security.manage
POST   /security/lockdowns/:id/review                                 security.manage
GET    /security/summary                                              security.view
GET    /security/sessions                                             security.view
GET    /security/login-events                                         security.view
POST   /security/users/:userId/unlock                                 security.manage
POST   /security/users/:userId/sign-out                               security.manage
GET    /security/incidents                                            security.view
POST   /security/incidents                                            security.manage
GET    /security/incidents/:id                                        security.view
PATCH  /security/incidents/:id                                        security.manage
POST   /security/incidents/:id/log                                    security.manage
POST   /security/incidents/:id/close                                  security.approve
GET    /security/consents                                             security.view
POST   /security/consents                                             security.manage
GET    /security/privacy-requests                                     security.view
POST   /security/privacy-requests                                     security.manage
POST   /security/privacy-requests/:id/submit                          security.manage
```

## /exports

```
GET    /exports                                                       reports.view
POST   /exports                                                       reports.export
POST   /exports/:id/cancel                                            reports.export
GET    /exports/:id/download                                          reports.export
```

## /backup

```
GET    /backup/dr/dependencies                                        backup.view
GET    /backup/dr/readiness                                           backup.view
GET    /backup/dr/drills                                              backup.view
POST   /backup/dr/drills                                              backup.manage
GET    /backup/dr/drills/:id                                          backup.view
PATCH  /backup/dr/drills/:id                                          backup.manage
POST   /backup/dr/drills/:id/result                                   backup.manage
POST   /backup/dr/drills/:id/sign-off                                 backup.approve
POST   /backup/dr/drills/:id/cancel                                   backup.manage
GET    /backup/policy                                                 backup.view
PATCH  /backup/policy                                                 backup.manage
GET    /backup/runs                                                   backup.view
POST   /backup/runs                                                   backup.manage
POST   /backup/runs/:id/verify                                        backup.view
POST   /backup/runs/:id/restore                                       backup.manage
```

## /reports

```
GET    /reports/analytics/impact                                      reports.view
GET    /reports/analytics/centres                                     reports.view
GET    /reports/analytics/departments                                 reports.view
GET    /reports/analytics/communication                               reports.view
GET    /reports/saved                                                 reports.view
POST   /reports/saved                                                 reports.create
PATCH  /reports/saved/:id                                             reports.create
POST   /reports/saved/:id/archive                                     reports.create
POST   /reports/saved/:id/restore                                     reports.create
GET    /reports/saved/:id/run                                         reports.view
GET    /reports/builder/catalogue                                     reports.view
POST   /reports/builder/preview                                       reports.view
GET    /reports/builder                                               reports.view
POST   /reports/builder                                               reports.create
GET    /reports/builder/:id                                           reports.view
PATCH  /reports/builder/:id                                           reports.create
POST   /reports/builder/:id/submit                                    reports.create
POST   /reports/builder/:id/archive                                   reports.create
POST   /reports/builder/:id/restore                                   reports.create
POST   /reports/builder/:id/run                                       reports.view
GET    /reports/builder/:id/export                                    reports.export
GET    /reports/schedules/summary                                     reports.view
GET    /reports/schedules/calendar                                    reports.view
GET    /reports/schedules/deliveries                                  reports.view
GET    /reports/schedules/deliveries/:id/download                     reports.view
GET    /reports/schedules                                             reports.view
POST   /reports/schedules                                             reports.manage
GET    /reports/schedules/:id                                         reports.view
PATCH  /reports/schedules/:id                                         reports.manage
POST   /reports/schedules/:id/pause                                   reports.manage
POST   /reports/schedules/:id/resume                                  reports.manage
POST   /reports/schedules/:id/archive                                 reports.manage
POST   /reports/schedules/:id/restore                                 reports.manage
GET    /reports/catalogue                                             reports.view
GET    /reports/daily                                                 reports.view
POST   /reports/daily                                                 reports.create
POST   /reports/daily/:id/review                                      reports.view
GET    /reports/:key                                                  reports.view
```

## /settings

```
GET    /settings                                                      settings.view
PUT    /settings/:key                                                 settings.manage
```

## /integrations

```
GET    /integrations                                                  integrations.view
POST   /integrations/check                                            integrations.manage
GET    /integrations/history                                          integrations.view
GET    /integrations/retries                                          integrations.view
POST   /integrations/retries                                          integrations.manage
POST   /integrations/retries/:id/cancel                               integrations.manage
GET    /integrations/:key                                             integrations.view
PATCH  /integrations/:key                                             integrations.manage
POST   /integrations/:key/sync                                        security.view
```

## /support

```
GET    /support/tickets/stats                                         settings.view
GET    /support/tickets                                               signed-in
POST   /support/tickets                                               signed-in
GET    /support/tickets/:id                                           signed-in
PATCH  /support/tickets/:id                                           signed-in
POST   /support/tickets/:id/assign                                    signed-in
POST   /support/tickets/:id/start                                     signed-in
POST   /support/tickets/:id/escalate                                  signed-in
POST   /support/tickets/:id/resolve                                   signed-in
POST   /support/tickets/:id/verify                                    signed-in
POST   /support/tickets/:id/cancel                                    signed-in
POST   /support/tickets/:id/comments                                  reports.view
```

