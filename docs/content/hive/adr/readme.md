> **Synced from Hive.** This page is pulled from [hivecommons/hive@v6](https://github.com/hivecommons/hive/blob/v6/src/docs/adr/README.md) during the docs build. Edit the canonical source in the Hive repository.

# Architecture Decision Records

Hive uses lightweight Architecture Decision Records (ADRs) to capture decisions
that shape the system's security model, operating model, and long-lived APIs.
ADRs are intentionally short: enough context to understand the choice, the
chosen direction, and consequences for future changes.

**Audience and reading route:** maintainers use these records for rationale
and implementation contracts, not installation steps. Operators should start
with [Securing your hive](/docs/hive/securing-your-hive) or
[Troubleshooting](/docs/hive/troubleshooting). Read a record's current-state note
before its historical context or amendments. **Accepted** records document a
decision, not proof that a control is enabled on your deployment; **Proposed**
records are not setup instructions. Retroactive/back-filled records explain
choices already present when recorded.

Suggested first records: [autonomy levels](/docs/hive/adr/0003-acmm-autonomy-levels) for
permission boundaries, [network enforcement](/docs/hive/adr/0002-mitm-proxy-network-enforcement)
for the proxy, [work ledger](/docs/hive/adr/0004-beads-work-ledger) for agent coordination,
and [escalation](/docs/hive/adr/0019-escalation-over-stalling) for human decisions. The
numbered list remains the complete chronological index.

## Process

1. Copy the template below to `NNNN-short-title.md` using the next number.
   Numbers below `0100` are allocated on `v5` first; on `v6`, ADRs that exist
   only on `v6` use the reserved `0100`+ block so forward-merges from `v5`
   never collide with them (hivecommons/hive#12816).
2. Write in present tense for new decisions. For historical decisions, mark the
   status as `Accepted (retroactive)` or `Accepted (back-filled)` and cite the existing docs or code.
3. Keep each ADR focused on one decision. If a later change supersedes it, add a
   new ADR and update the older status to `Superseded by ADR-NNNN`.
4. Link ADRs from related documentation when they become operator-facing.

## Template

```markdown
# ADR-NNNN: Title

Status: Proposed | Accepted | Accepted (retroactive) | Accepted (back-filled) | Superseded by ADR-NNNN

## Context

What problem, constraint, or trade-off forced a durable architecture decision?

## Decision

What did we decide?

## Consequences

What becomes easier, harder, safer, or riskier because of this decision?
```

## Records

All records below are **Accepted** (including retroactive/back-filled records)
unless explicitly marked **Proposed**. ADR-0015/0016 preserve historical CSP
sequencing; ADR-0019/0025 give their current action/mode contract first.

- [ADR-0001: Record architecture decisions](/docs/hive/adr/0001-record-architecture-decisions)
- [ADR-0002: MITM proxy network enforcement](/docs/hive/adr/0002-mitm-proxy-network-enforcement)
- [ADR-0003: ACMM autonomy levels](/docs/hive/adr/0003-acmm-autonomy-levels)
- [ADR-0004: Beads work ledger](/docs/hive/adr/0004-beads-work-ledger)
- [ADR-0005: Forge-neutral source control interface](/docs/hive/adr/0005-forge-abstraction)
- [ADR-0006: Planning intelligence with human review](/docs/hive/adr/0006-planning-intelligence)
- [ADR-0007: Mint short-lived scoped agent credentials](/docs/hive/adr/0007-token-mint)
- [ADR-0008: Redact untrusted kick input with visible markers](/docs/hive/adr/0008-ioscan-untrusted-input)
- [ADR-0009: Trajectory review lane](/docs/hive/adr/0009-trajectory-review)
- [ADR-0010: Escalation circuit breaker for CI fix loops](/docs/hive/adr/0010-escalation-circuit-breaker)
- [ADR-0011: Knowledge system for durable agent context](/docs/hive/adr/0011-knowledge-system)
- [ADR-0012: Skill registry and BYO-agent contract](/docs/hive/adr/0012-skill-registry)
- [ADR-0013: CEL triggers over normalized forge events](/docs/hive/adr/0013-cel-triggers)
- [ADR-0014: Hub/spoke fleet over heartbeat callbacks](/docs/hive/adr/0014-hub-spoke)
- [ADR-0015: Scope `style-src` as two directives and accept inline style attributes](/docs/hive/adr/0015-csp-style-src-scope)
- [ADR-0016: Scope `script-src` as two directives, close the element half with hashes](/docs/hive/adr/0016-csp-script-src-scope)
- [ADR-0017: Quadlet `.container`/`.pod` units as the Podman persistent lifecycle](/docs/hive/adr/0017-podman-quadlet-lifecycle)
- [ADR-0018: Shared dashboard design tokens and component layer](/docs/hive/adr/0018-dashboard-design-tokens)
- [ADR-0019: Escalate to direction, spec, signal, or meta-issue instead of stalling](/docs/hive/adr/0019-escalation-over-stalling)
- [ADR-0020: External work sources over a versioned HTTP/JSON contract](/docs/hive/adr/0020-external-work-source-boundary)
- [ADR-0021: Named planning-engine boundary for Project Inception runs](/docs/hive/adr/0021-planning-engine-boundary)
- [ADR-0022: Opt-in redemption of earned Codex resets](/docs/hive/adr/0022-opt-in-earned-codex-reset-redemption)
- [ADR-0023: Hive may merge PRs whose author could merge them](/docs/hive/adr/0023-trusted-author-automerge)
- [ADR-0024: Provider credential lifecycle](/docs/hive/adr/0024-provider-credential-lifecycle) — **Proposed**, not a credential-pool or refresh-service setup guide.
- [ADR-0025: One stage engine derives and writes every `stage/*` label](/docs/hive/adr/0025-central-stage-engine)
- [ADR-0026: Sandbox runtime selection](/docs/hive/adr/0026-sandbox-runtime-selection) (Accepted — phase 1 implemented, runtime opt-in)
- [ADR-0027: Hybrid wire and transcript cost accounting](/docs/hive/adr/0027-hybrid-wire-and-transcript-cost-accounting) — **Proposed**, design only; no phase is started.
- [ADR-0028: Position on interoperable context](/docs/hive/adr/0028-interoperable-context-position) — **Proposed**, documentation and vocabulary only; no format ships until a normative external schema exists.
- [ADR-0029: An enforcing review gate requires review fan-out](/docs/hive/adr/0029-enforcing-review-requires-fanout) — enabling `review.require_approval` implies `review.fan_out`; a gate reason that depends on another subsystem must carry a live signal or self-report.

### v6-only ADRs (`0100`+)

- [ADR-0100: Spek continuous convergence](/docs/hive/adr/0100-spek-continuous-convergence) (v6 addendum: run-rewind semantics for recheck)
- [ADR-0101: Post-quantum migration path for RSA and classical public-key use](/docs/hive/adr/0101-post-quantum-migration) — **Proposed**, design only; inventory in [rsa-inventory.csv](https://github.com/hivecommons/hive/blob/v6/src/docs/adr/rsa-inventory.csv).
- [ADR-0102: Dashboard skins, experience layers and the skin marketplace](/docs/hive/adr/0102-dashboard-skins-layers-marketplace) — direction accepted on #22969 (AES part 1); design only, no phase has shipped. Design: [rfc-22969](https://github.com/hivecommons/hive/blob/v6/docs/rfc-22969-adaptive-experience-skins.md).
- [ADR-0103: More than one merge per CI cycle comes from the native merge queue, not hive-side stacking](/docs/hive/adr/0103-merge-throughput-native-queue) — decided on #26315: the native queue is the only mechanism that raises merges per CI cycle while keeping every merge tested on the base it lands on; the pull-request-branch stack and a hive-side throwaway-ref queue are rejected.
