# 13 — Cost Estimation
## Nexora AI Memory Pendant

Order-of-magnitude estimates for a **startup-budget**, open-source-first build. Figures are planning ranges (USD), not quotes; they assume the lean team (doc 12), hardware-light MVP (doc 11), and the stack in doc 07. Local-currency note: salaries assume a **blended India-based team** with some senior/remote talent — Western-market dev costs would be ~2.5–4×.

> **The one cost that dominates and scales with usage = AI (STT + LLM).** Everything else is comparatively fixed. Manage AI cost or unit economics break (doc 04 §12).

---

## 1. Development cost (people + tooling)

Assumes blended fully-loaded cost ~$2,500–$4,500/mo per engineer (India-blended); adjust for geography.

| Stage | Duration | Team | Est. dev cost |
|---|---|---|---|
| **Phase 0 Discovery** | 1 mo | 3–4 | $12k–$25k |
| **Phase 1 MVP** | 4–5 mo | 6–8 | **$90k–$180k** |
| **Phase 2 Beta** | 5 mo | 10–14 | $180k–$350k |
| **Phase 3 Production + HW v1** | 10 mo | 18–30 | $700k–$1.6M + **hardware NRE $300k–$1.5M** |

- **MVP all-in (incl. fractional legal/hardware advisor + tooling + small infra):** **~$120k–$220k** to an investor-ready demo. With a technical founding team taking equity instead of salary, cash cost can drop to **$40k–$90k** (mostly AI usage, infra, design, legal).
- **Hardware NRE** (custom device) intentionally lands in Production once funded — the single biggest avoidable early cost.

## 2. Infrastructure + AI cost (monthly, by scale)

**Per-user usage assumption:** ~2–3 hrs of *salient* (post-VAD/salience-filter) speech/day sent to STT, modest LLM extraction + a few assistant queries/day.

### Unit AI cost per active user / month
- **STT:** ~2.5 hr/day × 30 = 75 hr/mo. After VAD+salience filtering (~40–60% reduction) ≈ 30–45 hr → at Deepgram ~$0.0043–$0.0077/min ≈ **$8–$20/user/mo** (managed). **Self-hosted Whisper at scale cuts this 60–80%.**
- **LLM extraction + assistant:** batched extraction + cached recall ≈ **$2–$6/user/mo** with a frontier model for high-value reasoning + OSS for bulk.
- **Embeddings/TTS/other:** **<$1/user/mo** (OSS embeddings; TTS only if voice used).
- **→ Blended AI cost ≈ $10–$25/active user/mo (managed) → $3–$8 (self-hosted at scale).** This is why the target subscription is $9–$19+ and why self-hosting is the Production unit-economics unlock.

### Platform infra (excludes per-user AI above)

| Scale | Users | Compute | Managed DB/Redis/Queue | Object storage (R2, ~zero egress) | Observability/misc | **Infra subtotal/mo** |
|---|---|---|---|---|---|---|
| **Early** | ~1k | $150–$400 | $50–$150 | $20–$80 | $50–$150 | **~$300–$800** |
| **Medium** | ~50k | $1.5k–$4k | $800–$2.5k | $300–$1k | $500–$1.5k | **~$3k–$9k** |
| **Large** | ~500k–1M | $15k–$50k | $8k–$30k | $3k–$12k | $4k–$15k | **~$30k–$110k** |

> At Early scale, AI usage ($10–25 × 1k = $10k–$25k/mo) **dwarfs** platform infra ($0.3k–$0.8k). **AI is ~95% of variable cost early** — hence the relentless focus on filtering, caching, and self-hosting.

## 3. Blended monthly run-rate (illustrative)

| Scale | Infra | AI (blended) | **Total/mo** | Implied cost/user |
|---|---|---|---|---|
| Early (1k) | ~$0.5k | ~$15k (managed) | **~$15.5k** | ~$15 |
| Medium (50k) | ~$6k | ~$250k→$120k (self-host) | **~$130k–$256k** | ~$2.5–$5 (self-host) |
| Large (1M) | ~$70k | ~$3M→$1.2M (self-host) | **~$1.3M–$3.1M** | ~$1.5–$3 (self-host) |

**Implication:** managed AI is fine for MVP/Beta (low volume, speed matters); **self-hosting STT/embeddings/secondary-LLM is mandatory by Medium scale** to keep cost/user well under the subscription price.

## 4. Cost-saving strategy
1. **Filter before you pay:** VAD + salience filter (C7) removes 40–60% of audio before STT — the single biggest lever.
2. **Self-host at the break-even** (~500k STT min/mo): Whisper/faster-whisper, OSS embeddings, OSS secondary LLM. Keep frontier LLM only for high-value reasoning.
3. **Cache aggressively:** dedupe identical/near-identical queries; cache summaries and aggregates.
4. **Batch over stream** where latency allows (extraction, summaries) — batch STT is ~40% cheaper than streaming.
5. **Zero-egress object storage (Cloudflare R2)** for audio-heavy workloads.
6. **Managed-first, then own** infra (PaaS → k8s only at scale).
7. **Short audio TTL** (≤7 days) — storage + privacy win.
8. **Per-plan AI budgets** enforced at the API (doc 09) to cap runaway cost from heavy users.
9. **Open-source everything non-differentiating** (auth, observability, framework, DB).
10. **Equity-for-salary** founding team; contract (not FTE) hardware/legal until funded.

## 5. Scaling strategy (cost)
- **MVP/Beta:** optimize for *speed*, accept higher per-user AI cost (low volume = low absolute cost).
- **Production:** optimize for *unit economics* — migrate to self-hosted AI, partition DB, autoscale, reserved/committed compute discounts.
- **Target unit economics by Production:** total cost/active user **< 30% of ARPU**; gross margin **> 70%**; LTV/CAC **> 3**.

## 6. Funding-stage mapping
| Raise | Use | Gets you to |
|---|---|---|
| **Pre-seed / bootstrap ($50k–$250k)** | MVP demo + design partners | Investor-ready demo, early retention data |
| **Seed ($1M–$3M)** | Beta, paid launch, small team | PMF signal, paying cohorts, hardware design start |
| **Series A ($8M–$20M)** | Production scale, custom hardware, compliance, verticals | GA, hardware v1, enterprise/family revenue |

## 7. Assumptions
1. **[ASSUMPTION]** India-blended team rates; Western teams cost 2.5–4×.
2. **[ASSUMPTION]** ~2.5 hr/day salient capture per user; heavier users gated by per-plan AI budget.
3. **[ASSUMPTION]** Self-hosting begins at ~Medium scale; before that, managed AI is cheaper all-in (no ML-ops headcount).
4. **[ASSUMPTION]** Hardware NRE deferred to Production; MVP uses off-the-shelf units (procurement, not NRE).
