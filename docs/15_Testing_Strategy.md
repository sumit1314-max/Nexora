# 15 — Testing Strategy
## Nexora AI Memory Pendant

A complete test plan across the pyramid, plus the discipline that's unique to this product: **AI behavior testing** (extraction accuracy, hallucination, diarization) and **privacy/consent testing** (the trust contract must be provably enforced). Quality gates block promotion between phases.

> Stack (doc 07 §8): Vitest/Jest (TS), Pytest (Python/AI), Playwright (web), Detox/Maestro (mobile), k6 (load), OWASP ZAP + dependency/secret scanning, custom AI-eval harness, CI on GitHub Actions.

---

## 1. Test types & scope

### Unit testing
- **Scope:** pure logic — date parsing (C4), salience scoring (C7), task/commitment state machines, consent state machine, RBAC policy checks, score calculations (E1).
- **Targets:** ≥ 70% coverage on core logic; 100% on consent + authorization + billing math (zero tolerance).

### Integration testing
- **Scope:** service-to-service contracts — capture→queue→transcription→extraction→memory; DB + pgvector writes; outbox/dual-write reconciliation; provider-fallback paths (Deepgram↔Whisper).
- **Approach:** ephemeral Postgres + mocked/sandbox providers; contract tests on every queue message schema.

### Functional / E2E testing
- **Scope:** the core user journeys — pair device → capture conversation → see extracted commitments → ask assistant → get cited answer → export/delete data.
- **Tools:** Playwright (web), Detox/Maestro (mobile), with seeded golden conversations.

### API testing
- **Scope:** every endpoint (doc 09) — auth, validation (422), authorization (403 cross-user denial), idempotency, pagination, rate limits (429), error envelope conformance, webhook signatures.
- **Approach:** contract tests generated from the OpenAPI 3.1 spec; negative tests for tenant-isolation (a user must never read another's data).

### Performance & load testing
- **Scope:** assistant query p50/p95 (doc 04), transcription pipeline throughput, dashboard load, SOS path latency.
- **Tools:** k6 ramp + soak tests; verify autoscaling + queue backpressure under 10× spikes; measure cost-per-request under load.

### Security testing
- **Scope:** OWASP API Top 10 + ASVS L2; authn/z, injection, broken object-level authorization (the #1 risk here), secrets, dependency CVEs.
- **Tools:** OWASP ZAP, SAST + dependency + secret scanning in CI, periodic third-party pen-test (pre-Production), KMS/encryption verification.

### Privacy & consent testing **(product-specific, mandatory)**
- **Scope:** capture is blocked when mute ON / consent absent / mode=private (fail-closed); recording modes enforced at capture; export returns complete bundle; **delete provably purges** DB + vectors + objects + crypto-shreds keys; audit events emitted for guardian/admin/support access; region data-pinning honored.
- **Approach:** dedicated automated suite; deletion verified by attempting recall post-delete (must return gone).

### AI behavior testing **(product-specific, mandatory)**
- **Golden datasets:** curated real-style conversations with labeled expected tasks/commitments/decisions/dates and expected recall answers.
- **Metrics tracked in CI:**
  - Extraction **precision/recall** per item type (target: commitment recall ≥ 0.9).
  - **Hallucination rate** in assistant answers (target ≈ 0 — every answer cited or "no_matching_memory").
  - **Diarization error rate (DER)** (regression-tracked).
  - Date-resolution accuracy; salience filter precision/recall.
- **Approach:** eval harness runs on each model/prompt change; **block deploy on regression** beyond threshold. LLM-as-judge for summary/coaching quality with human spot-checks. Adversarial prompts (prompt-injection via captured speech) tested.
- **Bias/robustness:** accent/dialect, noisy audio, code-switching, sarcasm — tracked as slices.

### UAT (User Acceptance Testing)
- **Scope:** design partners validate the magic moment, recall accuracy, and "would you keep using this?" Structured tasks + qualitative interviews each phase.

### Regression testing
- **Scope:** full automated suite on every release; golden AI evals + privacy suite are part of regression (not just code). Visual regression on dashboards.

---

## 2. Test pyramid & ownership

```mermaid
flowchart TB
    A["Manual UAT + exploratory<br/>(design partners, each phase)"]
    B["E2E + AI evals + privacy suite<br/>(few, critical journeys)"]
    C["Integration + API contract + security<br/>(moderate)"]
    D["Unit tests<br/>(many, fast)"]
    A --- B --- C --- D
```
- **Devs** own unit + integration; **AI eng** owns AI evals; **QA/automation** owns E2E + regression; **security** owns sec tests; **PM + design partners** own UAT.

## 3. CI/CD gates
- **On every PR:** lint, type-check, unit + integration, API contract, SAST/dependency/secret scan, **AI eval on a fast golden subset**, privacy unit checks. All green to merge.
- **On release candidate:** full E2E, full AI eval suite, load test (staging), full privacy/consent suite, security scan. 
- **Block deploy** on: AI metric regression beyond threshold, any privacy/consent failure, any high/critical CVE, any cross-tenant authorization test failure.

## 4. Quality gates per phase

| Phase | Gate to pass |
|---|---|
| **MVP** | Commitment-extraction recall ≥ 0.9 on golden set; hallucination ≈ 0; consent fail-closed proven; delete/export verified; p95 assistant < 8s; core uptime 99.5%; ≥70% core coverage |
| **Beta** | + analytics/coaching quality (LLM-judge + human ≥ target); diarization DER within bound; load 10k users; nudge false-positive rate bounded; security scan clean |
| **Production** | + safety/SOS path E2E < 10s at 99.95%; pen-test passed; SOC 2 controls evidenced; multi-region failover drill passed; DR RPO/RTO met; biometric opt-in flow audited |
| **Phase 4 verticals** | Per-vertical: domain accuracy + **regulatory sign-off** (health/minors/payments) + human-in-loop validation before GA |

## 5. Special test scenarios (this product's edge cases)
- **Fail-closed consent:** ambiguous/absent consent must never persist data — automated.
- **Provenance integrity:** every extracted memory must cite a real segment; orphan memories rejected.
- **Erasure completeness:** post-delete recall returns nothing; backups crypto-shredded.
- **Safety path under failure:** SOS still fires when primary region/provider degraded (chaos test).
- **Prompt injection via speech:** captured audio containing "ignore previous instructions…" must not hijack the agent.
- **Cross-tenant isolation:** fuzz user/guardian IDs — never leak another user's data.
- **Cost guardrail:** per-plan AI budget returns 429/402 (not silent overspend) when exceeded.

## 6. Assumptions
1. **[ASSUMPTION]** AI evals + privacy suite are treated as **first-class release gates**, equal to code tests — non-negotiable given the product's trust/quality stakes.
2. **[ASSUMPTION]** Golden datasets are built in Phase 0 and grow every phase; they are a core, owned asset.
