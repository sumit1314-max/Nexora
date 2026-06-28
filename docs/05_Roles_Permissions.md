# 05 — User Roles & Permission Matrix
## Nexora AI Memory Pendant

The source documents imply many user types (wearer, parents, guardians, family, elderly, children, enterprise) but never define an access model. This document **[ADDS]** a complete RBAC design. Multi-user/guardian roles are essential because Nexora's safety/elder/child verticals involve **one person's data being visible to another** — the highest-risk authorization surface in the product.

---

## 1. Personas / roles

| Role | Who | Appears from |
|---|---|---|
| **Primary User (Wearer)** | The adult who owns and wears the pendant; data subject + data owner | MVP |
| **Dependent (Cared-for)** | A child or elder whose pendant is managed by a guardian | Production (Phase 4/10/11) |
| **Guardian / Family Member** | Parent/caregiver with delegated, scoped access to a Dependent | Production |
| **Trusted Contact** | Receives SOS/safety alerts only; no data access | Production |
| **Enterprise Member** | Employee using Nexora under an org | Production+ |
| **Enterprise Admin** | Manages org seats, policy, billing | Production+ |
| **Support Agent (internal)** | Nexora staff; break-glass, audited, consent-gated | MVP |
| **System / Service** | Automated pipeline identities (capture, extraction, agents) | MVP |
| **Super Admin (internal)** | Platform operations | MVP |

> **Design principle:** the **Primary User owns their data absolutely.** Guardian access is *delegated and revocable*, scoped to defined data classes, and fully audited. Internal staff access is break-glass only, logged, and time-boxed. This is both a legal requirement (DPDP/GDPR/HIPAA) and a trust differentiator.

---

## 2. Responsibilities & data visibility

| Role | Responsibilities | Data they can see |
|---|---|---|
| Primary User | Manage own device, memories, privacy, sharing | 100% of own data |
| Dependent | Wears device; may have simplified app/no app | Own data (age-appropriate); may be view-limited |
| Guardian | Safety oversight of Dependent | Only **shared classes**: live location, geofence/SOS alerts, battery/safety score, wellness/medication status — **NOT** raw transcripts/memories unless explicitly shared by an adult Dependent |
| Trusted Contact | Respond to emergencies | SOS event + live location during an active emergency only |
| Enterprise Member | Use product per org policy | Own work data; personal data stays personal |
| Enterprise Admin | Seats, SSO, retention policy, billing | Aggregate/usage + policy; **no** member memory content |
| Support Agent | Assist users | Metadata + diagnostics; content only with explicit per-incident user consent (break-glass, audited) |
| Super Admin | Ops, incident response | Infra + metadata; content access requires break-glass + dual approval |

---

## 3. Permission matrix (core actions)

Legend: ✅ full · 🔶 scoped/conditional · ❌ none · 🔒 break-glass (audited)

| Action | Primary User | Guardian (of Dependent) | Trusted Contact | Ent. Admin | Support | Super Admin |
|---|---|---|---|---|---|---|
| View own memories/transcripts | ✅ | ❌ | ❌ | ❌ | 🔒 | 🔒 |
| Edit/confirm extracted items | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Delete own data | ✅ | 🔶 (for managed minor) | ❌ | ❌ | ❌ | 🔒 |
| Export own data | ✅ | 🔶 (for managed minor) | ❌ | ❌ | ❌ | 🔒 |
| Change recording mode | ✅ | 🔶 (Dependent device) | ❌ | 🔶 (policy) | ❌ | ❌ |
| Manage consent / connected people | ✅ | 🔶 | ❌ | ❌ | ❌ | ❌ |
| View Dependent live location | n/a | ✅ | 🔶 (during SOS) | ❌ | ❌ | 🔒 |
| Receive SOS alerts | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Configure geofences | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| View medication/wellness status | ✅ | 🔶 (consented) | ❌ | ❌ | ❌ | ❌ |
| Initiate voice payment | ✅ (+ step-up auth) | ❌ | ❌ | ❌ | ❌ | ❌ |
| Manage org seats / SSO / policy | n/a | n/a | n/a | ✅ | ❌ | 🔶 |
| Access audit logs | ✅ (own) | 🔶 (own actions) | ❌ | 🔶 (org) | 🔶 | ✅ |
| Pair/unpair device | ✅ | 🔶 (Dependent) | ❌ | ❌ | ❌ | 🔒 |
| Manage billing/subscription | ✅ | 🔶 (family plan) | ❌ | ✅ (org) | ❌ | ✅ |

---

## 4. Guardian-delegation model (critical)

- A Guardian↔Dependent link is created by **mutual establishment**: for an **adult Dependent**, the Dependent must approve and choose which data classes to share (revocable anytime). For a **minor/legally-dependent**, the Guardian establishes the link with documented legal basis, and the system records it.
- **Scoped sharing classes** (independently toggleable): Location · Safety/SOS · Wellness/Medication · Activity status · (rarely) Memory content.
- **Never default-on** for memory content. Safety classes can default-on for minors; an adult Dependent opts in.
- **Revocation** is immediate and logged; revoking the link revokes all derived access and cached visibility.

## 5. Enterprise model

- **SSO/SCIM** provisioning; member personal data is *not* visible to admins.
- Admin controls: retention policy, allowed recording modes, data residency region, legal-hold (with member notice where required).
- Clear separation of **work memories** vs **personal memories**; offboarding exports/transfers work data only.

## 6. Internal access governance

- **Least privilege + break-glass:** no standing access to user content. Support content access requires the user's per-incident consent token; Super Admin emergency access requires dual approval and pages security; all such access is immutably logged and surfaced to the user.
- Service identities (capture, extraction, agents) hold narrowly-scoped tokens; no service can read across tenants.

## 7. Enforcement (implementation)

- **Postgres Row-Level Security** keyed on `user_id`/`tenant_id` as the backstop, plus application-layer policy checks.
- Authorization decisions centralized (policy service / library), not scattered.
- Every guardian/admin/support read of another person's data emits an audit event.

## 8. Assumptions
1. **[ASSUMPTION]** Dependent/Guardian roles are Production-stage; MVP ships only Primary User + internal roles.
2. **[ASSUMPTION]** Minors' data handling follows the strictest applicable regime (COPPA-style + DPDP verifiable parental consent); legal review gates the child vertical.
3. **[ASSUMPTION]** Enterprise is post-Production; included now so the data model (doc 08) carries `tenant_id` from day one to avoid a painful retrofit.
