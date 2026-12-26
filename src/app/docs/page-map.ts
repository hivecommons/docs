import { normalizePageMap } from 'nextra/page-map'
import fs from 'fs'
import path from 'path'
import { type ProjectId } from '@/config/versions'

// Local docs path - docs are now in this repository
export const docsContentPath = path.join(process.cwd(), 'docs', 'content')
export const basePath = 'docs'

// Get content path for a project
export function getContentPath(projectId: ProjectId): string {
  switch (projectId) {
    case 'hotshot':
      return path.join(process.cwd(), 'docs', 'content', 'hotshot')
    case 'pluk':
      return path.join(process.cwd(), 'docs', 'content', 'pluk')
    case 'rationguard':
      return path.join(process.cwd(), 'docs', 'content', 'rationguard')
    case 'promptargs':
      return path.join(process.cwd(), 'docs', 'content', 'promptargs')
    case 'dibs':
      return path.join(process.cwd(), 'docs', 'content', 'dibs')
    case 'crux':
      return path.join(process.cwd(), 'docs', 'content', 'crux')
    case 'spektacular':
      return path.join(process.cwd(), 'docs', 'content', 'spektacular')
    case 'buzzsaw':
      return path.join(process.cwd(), 'docs', 'content', 'buzzsaw')
    case 'quorum':
      return path.join(process.cwd(), 'docs', 'content', 'quorum')
    case 'hive':
    default:
      return path.join(process.cwd(), 'docs', 'content', 'hive')
  }
}

// Get base path for a project
export function getBasePath(projectId: ProjectId): string {
  switch (projectId) {
    case 'hotshot':
      return 'docs/hotshot'
    case 'pluk':
      return 'docs/pluk'
    case 'rationguard':
      return 'docs/rationguard'
    case 'promptargs':
      return 'docs/promptargs'
    case 'dibs':
      return 'docs/dibs'
    case 'crux':
      return 'docs/crux'
    case 'spektacular':
      return 'docs/spektacular'
    case 'buzzsaw':
      return 'docs/buzzsaw'
    case 'quorum':
      return 'docs/quorum'
    case 'hive':
    default:
      return 'docs/hive'
  }
}

// Strong types for page-map nodes
type MdxPageNode = { kind: 'MdxPage'; name: string; route: string }
type FolderNode = { kind: 'Folder'; name: string; route: string; children: PageMapNode[]; theme?: { collapsed?: boolean } }
type MetaNode = { kind: 'Meta'; data: Record<string, string> }
type PageMapNode = MdxPageNode | FolderNode | MetaNode

// Recursively get all markdown files from the local docs directory
function getAllDocFiles(dir: string, baseDir: string = dir): string[] {
  const files: string[] = []

  if (!fs.existsSync(dir)) {
    return files
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true })

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    const relativePath = path.relative(baseDir, fullPath)

    if (entry.isDirectory()) {
      // Skip hidden directories and node_modules
      if (!entry.name.startsWith('.') && entry.name !== 'node_modules') {
        files.push(...getAllDocFiles(fullPath, baseDir))
      }
    } else if (entry.isFile() && (entry.name.endsWith('.md') || entry.name.endsWith('.mdx'))) {
      // Normalize to forward slashes for cross-platform consistency
      files.push(relativePath.replace(/\\/g, '/'))
    }
  }

  return files
}

// Navigation structure based on mkdocs.yml
type NavItem = { [title: string]: string | NavItem[] }

const NAV_STRUCTURE_HIVE: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { 'Introduction': 'readme.md' },
      { 'Getting Started': 'getting-started.md' },
      { 'Documentation Map': 'documentation-map.md' },
      { 'Supported agents & inference engines': 'integrations.md' },
      { 'Architecture': 'architecture.md' },
      { 'Roadmap': 'roadmap.md' },
      { 'Landscape': 'landscape.md' },
    ]
  },
  {
    title: 'Getting started',
    items: [
      { 'Manual provisioning': 'manual-provisioning.md' },
      { 'Network admin requirement': 'net-admin-requirement.md' },
    ]
  },
  {
    title: 'Operations',
    items: [
      { 'Agent Definition YAML': 'agent-definition-yaml.md' },
      { 'Variable Substitution': 'variable-substitution.md' },
      { 'Governor': 'governor.md' },
      { 'GitHub webhooks and the hub relay key': 'webhooks.md' },
      { 'hivectl': 'hivectl.md' },
      { 'crux CLI': 'crux-cli.md' },
      { 'Crux durable lanes': 'crux-lanes.md' },
      { 'crux serve API': 'crux-serve.md' },
      { 'Publishing crux': 'crux-publish.md' },
      { 'Work sources': 'work-sources.md' },
      { 'Agent configuration': 'agent-configuration.md' },
      { 'Contributor relay': 'contributor-relay.md' },
      { 'Using Spektacular with Hive': 'spektacular-runs.md' },
      { 'The agent Terminal window': 'agent-terminal.md' },
      { 'Agent and governor controls': [
        { 'Agent peer-awareness logging': 'agent-logging.md' },
        { 'Agent watchdog': 'agent-watchdog.md' },
        { 'Agent backend support tiers': 'backend-support-tiers.md' },
        { 'CLI pins': 'cli-pins.md' },
        { 'Governor thresholds': 'governor-thresholds.md' },
      ] },
      { 'Automation and review': [
        { 'Advisory digest': 'advisory.md' },
        { 'Audit campaign': 'audit-campaign.md' },
        { 'CEL triggers': 'cel-triggers.md' },
        { 'Formal verification': 'formal-verification.md' },
        { 'Hive merge': 'hive-merge.md' },
        { 'Maintainer commands': 'maintainer-commands.md' },
        { 'Native GitHub merge queues': 'native-merge-queue.md' },
        { 'Retro lane': 'retro-lane.md' },
        { 'Review-bot threads': 'review-bot-threads.md' },
        { 'Review swarm': 'review-swarm.md' },
        { 'Spektacular stage runner': 'spektacular.md' },
        { 'Trajectory review': 'trajectory-review.md' },
        { 'Upstream watch': 'upstream-watch.md' },
      ] },
      { 'Troubleshooting': 'troubleshooting.md' },
      { 'Kick refusals': 'kick-refusals.md' },
      { 'Release channels': 'release-channels.md' },
      { 'Stable soak and promotion policy': 'stable-soak-policy.md' },
      { 'Backup and disaster recovery': 'backup-dr.md' },
      { 'Running on macOS': 'macos.md' },
      { 'Running at ACMM Level 6': 'running-at-level-6.md' },
    ]
  },
  {
    title: 'Workflows',
    items: [
      { 'Workflows in hive': 'workflows/overview.md' },
      { 'DAG workflows': 'workflows/dag-workflows.md' },
      { 'Importing GitHub Actions workflows': 'workflows/import-github-actions.md' },
      { 'Importing Tekton pipelines': 'workflows/import-tekton.md' },
      { 'Task workflows': 'workflows/task-workflows.md' },
      { 'Task workflow notifications': 'workflows/task-workflow-notifications.md' },
    ]
  },
  {
    title: 'Dashboard',
    items: [
      { 'Notifications': 'notifications.md' },
      { 'Public snapshots': 'snapshots.md' },
      { 'Data collection and telemetry': 'telemetry.md' },
      { 'Dashboard sections explained': 'dashboard-sections.md' },
      { 'Dashboard UI map': 'dashboard-ui-map.md' },
      { 'Dashboard settings explained': 'settings.md' },
      { 'Dashboard page reference': 'dashboard.md' },
      { 'Dashboard glossary': 'dashboard-glossary.md' },
      { 'Dashboard overview and metrics': 'dashboard-sections/overview-and-metrics.md' },
      { 'Dashboard workflow and agents': 'dashboard-sections/workflow-and-agents.md' },
      { 'Dashboard activity monitor': 'dashboard-sections/activity-monitor.md' },
      { 'Labels and control signals': 'labels-and-control-signals.md' },
      { 'Labels reference': 'labels-and-control-signals/reference.md' },
      { 'Stage labels': 'labels-and-control-signals/stage-labels.md' },
      { 'Labels glossary and operations': 'labels-and-control-signals/glossary-and-operations.md' },
    ]
  },
  {
    title: 'Hub',
    items: [
      { 'Hosted Hive Hub onboarding': 'hosted-hub.md' },
      { 'Self-hosted hub deployment': 'hub-deployment.md' },
      { 'Fleet activity': 'hub-fleet-activity.md' },
      { 'Fleet health': 'fleet-health.md' },
      { 'Review evidence bundle': 'review-evidence.md' },
    ]
  },
  {
    // Hive Skins ship on the v6 line only (hivecommons/hive#22969); since the
    // sync default moved to v6 (hivecommons/hive#26042) these pages need no
    // per-entry `ref` in scripts/sync-hive-docs.files.json. The skins guides
    // join this section when the scheduled refresh heals them in.
    title: 'Skins',
    items: [
      { 'Design record': 'adr/0102-dashboard-skins-layers-marketplace.md' },
    ]
  },
  {
    title: 'Integrating with Hive',
    items: [
      { 'Integration guide': 'integration-guide.md' },
      { 'GitHub App setup': 'github-app-setup.md' },
      { 'Linear agent integration': 'linear-agent.md' },
      { 'Public knowledge MCP endpoint': 'public-knowledge-mcp.md' },
      { 'Work-source providers': 'integrations/work-source-providers.md' },
      { 'Clanker (Flue-style) interface': 'integrations/clanker-flue.md' },
      { 'Spektacular project inception': 'integrations/spektacular.md' },
      { 'Cline coding workers': 'integrations/cline.md' },
      { 'Forges: GitLab, Gitea and Forgejo': 'integrations/forges.md' },
      { 'Forgejo': 'integrations/forgejo.md' },
    ]
  },
  {
    title: 'Security',
    items: [
      { 'Securing your hive': 'securing-your-hive.md' },
      { 'Security model': 'security-model.md' },
      { 'Security threat model': 'security-threat-model.md' },
      { 'Hive trust levels vs Copilot assisted permissions': 'copilot-permissions-comparison.md' },
      { 'ACMM policy matrix': 'acmm-policy-matrix.md' },
      { 'Compliance controls': 'compliance.md' },
      { 'Contributor trust and roles': 'contributor-trust-and-roles.md' },
      { 'ioscan': 'ioscan.md' },
      { 'Sandbox isolation': 'sandbox-isolation.md' },
      { 'Token mint': 'token-mint.md' },
    ]
  },
  {
    title: 'Reference',
    items: [
      { 'Architecture Decision Records': [
        { 'ADR index': 'adr/readme.md' },
        { '0001 Record architecture decisions': 'adr/0001-record-architecture-decisions.md' },
        { '0002 MITM proxy network enforcement': 'adr/0002-mitm-proxy-network-enforcement.md' },
        { '0003 ACMM autonomy levels': 'adr/0003-acmm-autonomy-levels.md' },
        { '0004 Beads work ledger': 'adr/0004-beads-work-ledger.md' },
        { '0005 Forge abstraction': 'adr/0005-forge-abstraction.md' },
        { '0006 Planning intelligence': 'adr/0006-planning-intelligence.md' },
        { '0007 Token mint': 'adr/0007-token-mint.md' },
        { '0008 ioscan untrusted input': 'adr/0008-ioscan-untrusted-input.md' },
        { '0009 Trajectory review': 'adr/0009-trajectory-review.md' },
        { '0010 Escalation circuit breaker': 'adr/0010-escalation-circuit-breaker.md' },
        { '0011 Knowledge system': 'adr/0011-knowledge-system.md' },
        { '0012 Skill registry': 'adr/0012-skill-registry.md' },
        { '0013 CEL triggers': 'adr/0013-cel-triggers.md' },
        { '0014 Hub-spoke': 'adr/0014-hub-spoke.md' },
        { '0015 CSP style-src scope': 'adr/0015-csp-style-src-scope.md' },
        { '0016 CSP script-src scope': 'adr/0016-csp-script-src-scope.md' },
        { '0017 Podman Quadlet lifecycle': 'adr/0017-podman-quadlet-lifecycle.md' },
        { '0018 Dashboard design tokens': 'adr/0018-dashboard-design-tokens.md' },
        { '0019 Escalation over stalling': 'adr/0019-escalation-over-stalling.md' },
        { '0022 Opt-in earned Codex reset redemption': 'adr/0022-opt-in-earned-codex-reset-redemption.md' },
        { '0023 Trusted-author automerge': 'adr/0023-trusted-author-automerge.md' },
        { '0024 Provider credential lifecycle': 'adr/0024-provider-credential-lifecycle.md' },
        { '0025 Central stage engine': 'adr/0025-central-stage-engine.md' },
        { '0026 Sandbox runtime selection': 'adr/0026-sandbox-runtime-selection.md' },
        { '0100 Spek continuous convergence': 'adr/0100-spek-continuous-convergence.md' },
      ] },
      { 'Environment variable reference': 'env-vars.md' },
      { 'How Hive injects knowledge and memory into agents': 'agent-knowledge-and-memory.md' },
      { 'Crux work services: S1 pinned checkout (hivecommons/crux#114)': 'design/crux-work-services.md' },
      { 'Crux work services: integration guide': 'crux-integration-guide.md' },
      { 'Achievement system 2.0: teamwork tiers and local always wins': 'design/achievements-2.md' },
      { 'Agent host confinement on the default launch path (#4918)': 'design/agent-host-confinement.md' },
      { 'Agent state inventory — where in-process suspended state lives today': 'design/agent-state-inventory.md' },
      { 'Evaluating a handoff path for the re-entrant turn model (#4002, step 3)': 'design/agent-turn-handoff.md' },
      { 'The agent turn model and where in-process state lives (#4002)': 'design/agent-turn-model.md' },
      { 'Capability-aware contributor task assignment: the hub/relay decision boundary': 'design/capability-aware-assignment-boundary.md' },
      { 'Draining CLI auto-memory into draft knowledge (#17033)': 'design/cli-memory-drain.md' },
      { 'Copilot per-repo cost capture at the MITM proxy (#4836 phase 4)': 'design/copilot-cost-capture.md' },
      { 'Crux: a generic tool policy for the MITM proxy (#14228)': 'design/crux-tool-policy.md' },
      { 'Headroom library boundary': 'design/headroom-library.md' },
      { 'Wrapped master delivery to push-reported spokes': 'design/master-delivery-wrapped.md' },
      { 'Hub master secret rotation': 'design/master-key-rotation.md' },
      { 'Mobile checkpoint payload': 'design/mobile-checkpoint.md' },
      { 'Nous → Spek: the winning experiment as a `spek-new` source': 'design/nous-spek-source.md' },
      { 'PR reach telemetry (#3973)': 'design/pr-reach-telemetry.md' },
      { 'RFC: Re-entrant Conversation-as-State Agent Turn Model (#4002)': 'design/reentrant-turn-model.md' },
      { 'The Tool-Approval Desk': 'design/tool-approval-desk.md' },
      { 'Fork PR stalled on Prow presubmits — recovery runbook': 'fork-pr-presubmit-stall-runbook.md' },
      { 'Red-team agent': 'redteam.md' },
      { 'Benchmarks: publishing per-PR agent/model/runtime outcomes': 'benchmarks.md' },
      { 'Workflow models': 'design/workflow-models.md' },
      { 'Task workflows design': 'design/task-workflows.md' },
      { 'Dashboard REST API reference — Hub server': 'api-reference/hub-server.md' },
      { 'Inbox and voice sources': 'inbox-voice-sources.md' },
      { 'CNCF TechDocs AI-assisted assessment — curated workflow model': 'workflows/techdocs-assessment.md' },
      { 'Dashboard REST API reference — Auth and external accounts': 'api-reference/auth.md' },
      { 'Dashboard REST API reference — Beads': 'api-reference/beads.md' },
      { 'Dashboard REST API reference — Configuration': 'api-reference/configuration.md' },
      { 'Dashboard REST API reference — Contribute': 'api-reference/contribute.md' },
      { 'Dashboard REST API reference — Cost, tokens, telemetry': 'api-reference/cost-tokens-telemetry.md' },
      { 'Dashboard REST API reference — Dashboard miscellaneous': 'api-reference/dashboard-misc.md' },
      { 'Dashboard REST API reference — Health, status, events': 'api-reference/health-status-events.md' },
      { 'Dashboard REST API reference — Hub SaaS': 'api-reference/hub-saas.md' },
      { 'Dashboard REST API reference — Inception': 'api-reference/inception.md' },
      { 'Dashboard REST API reference — Knowledge': 'api-reference/knowledge.md' },
      { 'Dashboard REST API reference — Nous / strategy lab': 'api-reference/nous.md' },
      { 'Dashboard REST API reference — Packs and ACMM': 'api-reference/packs-and-acmm.md' },
      { 'Dashboard REST API reference — Sessions': 'api-reference/sessions.md' },
      { 'Dashboard REST API reference — Snapshots and style': 'api-reference/snapshots-and-style.md' },
      { 'Hive operator reference': 'operator-reference/readme.md' },
      { 'Register a self-hosted hive on a hub': 'register-self-hosted-hive.md' },
      { 'Email to Inbox: a per-hive inbound address': 'design/email-inbox.md' },
      { 'OpenBao Transit as the spoke keystore': 'integrations/openbao.md' },
      { 'DCO provider unavailable on large forward merges': 'operator-reference/dco-provider-unavailable.md' },
      { 'Hive operator reference': 'operator-reference/runtime-and-quota.md' },
      { 'Hive operator reference': 'operator-reference/sweeps-and-operations.md' },
      { 'Meeting recordings in the Inbox: Zoom and Microsoft Teams': 'design/meeting-recordings.md' },
      { 'Inbox transcription': 'inbox-transcription.md' },
      { 'Meetings': 'meetings.md' },
      { 'Betty on Zoom without a Zoom app: dial-in, desktop companion, live stream': 'design/meetings-without-a-zoom-app.md' },
      { 'Recording into the Inbox': 'inbox-recording.md' },
      { 'Add files and links to the Inbox': 'inbox-uploads.md' },
      { 'Release-feed watcher': 'release-feeds.md' },
      { 'Dashboard REST API reference — Customers': 'api-reference/customers.md' },
      { 'Customers: a profile per person and a customer graph': 'design/customers.md' },
      { 'Input methods and the Inbox': 'inbox-input-methods.md' },
      { 'UI render evidence': 'ui-render-evidence.md' },
      { 'Evaluation: fronting the model backend with a generic AI gateway': 'ai-gateway-evaluation.md' },
      { 'Editing `hive.yaml`': 'editing-hive-yaml.md' },
      { 'Repository knowledge entries (`src/docs/knowledge/`)': 'knowledge-entries.md' },
      { 'techdocs-assessment-evidence': 'knowledge/techdocs-assessment-evidence.md' },
      { 'techdocs-assessment-ownership': 'knowledge/techdocs-assessment-ownership.md' },
      { 'Outbound text: no em-dashes': 'outbound-prose.md' },
      { 'Quality report and README badges': 'quality-report.md' },
      { 'Pre-registration: does Hive improve outcomes, and at what cost? (2026-10)': 'research/preregistration-2026-10.md' },
      { 'Reviewer-stated rules from review feedback': 'review-feedback-rules.md' },
      { 'RFC and proposal process': 'rfc-process.md' },
      { 'Refresh-only heads: which CI jobs skip a base refresh': 'ci-refresh-only-heads.md' },
      { 'Customers enrichment: public affiliation and activity': 'customers-enrichment.md' },
      { 'agent-pane-test-suite-hazard': 'knowledge/agent-pane-test-suite-hazard.md' },
      { 'changelog-fragment-exemptions': 'knowledge/changelog-fragment-exemptions.md' },
      { 'ci-is-the-verdict': 'knowledge/ci-is-the-verdict.md' },
      { 'docs-citation-guard': 'knowledge/docs-citation-guard.md' },
      { 'go-workspace-two-modules': 'knowledge/go-workspace-two-modules.md' },
      { 'trusted-scripts-tree-repin': 'knowledge/trusted-scripts-tree-repin.md' },
      { 'Pre-registration amendment: within-repo control arms (2026-10-22)': 'research/control-arm-amendment-2026-10-22.md' },
      { 'Prompt-injection defences: Hive compared with trentina': 'prompt-injection-trentina-comparison.md' },
      { 'Ask AI help': 'ask-ai-help.md' },
      { 'Contributing drift gate': 'contributing-drift-gate.md' },
      { 'Colony as the customer-data backend': 'design/colony-customer-data-backend.md' },
      { 'Customers: signal audit and using customer data to shape managed repos': 'design/customers-signal-audit.md' },
      { 'CLI reference': 'cli-reference.md' },
      { 'hive-status: agent health for the supervisor': 'hive-status.md' },
      { 'AI contribution policy template': 'ai-contribution-policy.md' },
      { 'Data janitor': 'data-janitor.md' },
      { 'Opening a hive that is down or upgrading': 'hosted-hive-upgrade-gate.md' },
      { 'ADR-0027: Hybrid wire and transcript cost accounting': 'adr/0027-hybrid-wire-and-transcript-cost-accounting.md' },
      { 'Cortex and a ClankeR (Contributor Relay)': 'integrations/clanker-cortex.md' },
      { 'ADR-0028: Position on interoperable context': 'adr/0028-interoperable-context-position.md' },
      { 'Fork PR automation': 'fork-pr-automation.md' },
      { 'Workflow applier: landing an approved `.github/workflows/` change': 'workflow-applier.md' },
      { 'ADR-0029: One volume entry per claim in generated pod specs': 'adr/0029-one-volume-per-claim.md' },
      { 'Working alongside a hive: guidance for non-Hive agents': 'working-alongside-hive.md' },
      { 'Admin MCP': 'admin-mcp.md' },
      { 'ADR-0020: External work sources over a versioned HTTP/JSON contract': 'adr/0020-external-work-source-boundary.md' },
      { 'ADR-0021: Named planning-engine boundary for Project Inception runs': 'adr/0021-planning-engine-boundary.md' },
      { 'ADR-0029: An enforcing review gate requires review fan-out': 'adr/0029-enforcing-review-requires-fanout.md' },
      { 'ADR-0101: Post-quantum migration path for RSA and classical public-key use': 'adr/0101-post-quantum-migration.md' },
      { 'Agent-first GUI (RFC phase 1)': 'agent-first-gui.md' },
      { 'App Connect pilot pack: idempotent CI triggers, permissions and walkthrough': 'appconnect-pilot.md' },
      { 'Restricting a Bob agent': 'bob-agent-restrictions.md' },
      { 'Validating the Bob command guard': 'bob-guard-validation.md' },
      { 'Branch protection runbook (GHSA-cjrc-j8qw-hv72)': 'branch-protection-runbook.md' },
      { 'Buzzsaw CI panel': 'buzzsaw-panel.md' },
      { 'Clanker autoscaler': 'clanker-autoscaler.md' },
      { 'Run a hive agent role in your ClankeR': 'clanker-hive-agent-roles.md' },
      { 'Code scanning issues': 'code-scanning.md' },
      { 'Contributor console diagnostics': 'contributor-console-diagnostics.md' },
      { 'External contributor agent enrollment': 'contributor-mcp-join.md' },
      { 'Contributor MCP: trust tiers, caps and anti-abuse controls': 'contributor-mcp-trust.md' },
      { 'Contributor MCP': 'contributor-mcp.md' },
      { 'Dashboard chat': 'dashboard-chat.md' },
      { 'Dashboard history reads': 'dashboard-history-api.md' },
      { 'Sign-off and authorship on multi-author and agent PRs': 'dco-multi-author-signoff.md' },
      { 'The operator-facing admin MCP': 'design/admin-mcp.md' },
      { 'The advisor lane': 'design/advisor-lane.md' },
      { 'Rossoctl components as opt-in runtime backends': 'design/rossoctl-backends.md' },
      { 'Standby contributors: protocol, configuration, state machine, and the suspend rule': 'design/standby-contributors.md' },
      { 'Task-scoped MCP': 'design/task-mcp.md' },
      { 'Experiment Lab (Nous) operator guide': 'experiment-lab.md' },
      { 'The fake-hub test fixture': 'fakehub-fixture.md' },
      { 'GitHub Actions trigger': 'github-actions-trigger.md' },
      { 'Hub login token': 'hub-login-token.md' },
      { 'Hub MCP': 'hub-mcp.md' },
      { 'Integration orchestration': 'integration-orchestration.md' },
      { 'Inbound issue intake': 'issue-intake.md' },
      { 'Jev smart classifier': 'jev-smart-classifier.md' },
      { 'Deprecated knowledge entries': 'knowledge-deprecations.md' },
      { 'dashboard-feature-flags': 'knowledge/dashboard-feature-flags.md' },
      { 'forager-hivectl-real-interface': 'knowledge/forager-hivectl-real-interface.md' },
      { 'retired-entries': 'knowledge/retired-entries.md' },
      { 'what-a-hive-deployment-looks-like': 'knowledge/what-a-hive-deployment-looks-like.md' },
      { 'Hive widgets on Linux desktops (KDE Plasma and GNOME)': 'linux-desktop-widgets.md' },
      { 'Model rankings': 'model-rankings.md' },
      { 'v6 operator controls': 'operator-reference/v6-controls.md' },
      { 'Portfolio search': 'search.md' },
      { 'Agents guide: how Bob, Claude, Copilot and Antigravity author a skin': 'skins-agents.md' },
      { 'Your first skin: from Settings to Skin Studio to a saved, applied, per-device skin': 'skins-first-skin.md' },
      { 'Skin format reference': 'skins-format.md' },
      { 'Experience layers: the adaptive view stack': 'skins-layers.md' },
      { 'Skin review policy: what a skin may and may not do': 'skins-review-policy.md' },
      { 'Stacked pull requests': 'stacked-prs.md' },
      { 'Task park and unpark: operator smoke test': 'task-park-smoke.md' },
      { 'Task workflows on self-managed OpenShift with Bob': 'task-workflows-openshift.md' },
      { 'Try Hive on kind': 'try-hive-on-kind.md' },
      { 'v6 readiness live-exercise runbook': 'v6-readiness-runbook.md' },
      { 'v6 readiness bar': 'v6-readiness.md' },
      { 'Secrets for task workflows: Bob key, Jenkins and OpenShift tokens': 'workflow-secrets.md' },
      { 'ADR-0103: More than one merge per CI cycle comes from the native merge queue, not hive-side stacking': 'adr/0103-merge-throughput-native-queue.md' },
      { 'Deploy and scale ClankeRs as hive agents': 'clanker-deploy-and-scale.md' },
      { 'ClankeR isolation: a locked-down worker and credentials outside the sandbox': 'clanker-isolation.md' },
      { 'Lock helper NFS test plan': 'filelock-nfs-test-plan.md' },
      { 'Forge operation readiness bar': 'forge-readiness.md' },
      { 'Migrating a deployment from v5 to v6': 'migration-v5-v6.md' },
      { 'Simple workflow': 'simple-workflow.md' },
      { 'Which policy rules the runtime enforces': 'policy-enforcement.md' },
    ]
  }
]

// hotshot Navigation Structure
const NAV_STRUCTURE_HOTSHOT: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { 'Introduction': 'readme.md' },
      { 'Roadmap': 'roadmap.md' },
    ]
  },
  {
    title: 'Platforms',
    items: [
      { 'Linux': 'linux.md' },
      { 'Windows': 'windows.md' },
    ]
  }
]

// pluk Navigation Structure
const NAV_STRUCTURE_PLUK: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { 'Introduction': 'readme.md' },
      { 'Roadmap': 'roadmap.md' },
    ]
  }
]

// rationguard Navigation Structure
const NAV_STRUCTURE_RATIONGUARD: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { 'Introduction': 'readme.md' },
      { 'Roadmap': 'roadmap.md' },
    ]
  }
]

// promptargs Navigation Structure
const NAV_STRUCTURE_PROMPTARGS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { 'Introduction': 'readme.md' },
    ]
  }
]

// dibs Navigation Structure
const NAV_STRUCTURE_DIBS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { 'Introduction': 'readme.md' },
      { 'Roadmap': 'roadmap.md' },
    ]
  },
  {
    title: 'Reference',
    items: [
      { 'Credit-wall API': 'credit-wall-api.md' },
      { 'MCP registry': 'mcp-registry.md' },
    ]
  }
]

// Crux Navigation Structure
const NAV_STRUCTURE_CRUX: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { 'Introduction': 'readme.md' },
    ]
  }
]

// Spektacular Navigation Structure (canonical site: https://spektacular.dev)
// readme.md and knowledge-base.md are synced from hivecommons/spektacular; the
// tutorials are converted from MDX in hivecommons/spektacular-website.
const NAV_STRUCTURE_SPEKTACULAR: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { 'Introduction': 'readme.md' },
    ]
  },
  {
    title: 'Tutorials',
    items: [
      { 'Getting started': 'getting-started.md' },
      { 'Unknown criteria': 'unknown-criteria.md' },
    ]
  },
  {
    title: 'Guides',
    items: [
      { 'Knowledge base': 'knowledge-base.md' },
    ]
  }
]

// Buzzsaw Navigation Structure (synced from hivecommons/buzzsaw)
const NAV_STRUCTURE_BUZZSAW: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { 'Introduction': 'readme.md' },
      { 'Roadmap': 'roadmap.md' },
    ]
  },
  {
    title: 'Guides',
    items: [
      { 'Using Buzzsaw with Hive': 'using-buzzsaw-with-hive.md' },
      { 'Forges': 'forges.md' },
      { 'CI triggers': 'ci-triggers.md' },
      { 'Unstick': 'unstick.md' },
      { 'Loop': 'loop.md' },
    ]
  },
  {
    title: 'Reference',
    items: [
      { 'Sizing model': 'sizing-model.md' },
      { 'Cache economics': 'cache-economics.md' },
      { 'Capacity detection': 'capacity-detection.md' },
      { 'Review readiness': 'review-readiness.md' },
      { 'Review time': 'review-time.md' },
      { 'Event log': 'event-log.md' },
      { 'Service objectives': 'slo.md' },
      { 'Results': 'results.md' },
    ]
  }
]

// Quorum Navigation Structure (synced from hivecommons/quorum)
const NAV_STRUCTURE_QUORUM: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { 'Introduction': 'readme.md' },
      { 'Roadmap': 'roadmap.md' },
    ]
  },
  {
    title: 'Guides',
    items: [
      { 'Self-hosted audio services': 'selfhost.md' },
    ]
  },
  {
    title: 'Reference',
    items: [
      { 'Contract': 'contract.md' },
      { 'Data handling': 'data-handling.md' },
    ]
  }
]

// Shared sections that appear once, below the projects, in every sidebar.
// Files live in docs/content/<section>/ (not synced from any project) and
// are routed at /docs/<section>/... — see GENERAL_SECTION_DIRS.
const GENERAL_SECTION_DIRS = ['contributing', 'community', 'news'] as const
const NAV_STRUCTURE_GENERAL: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Community',
    items: [
      { 'What is Hive Commons?': 'community/what-is-hive-commons.md' },
      { 'Join Hive Commons': 'community/join-hive-commons.md' },
      { 'Community meetings': 'community/meetings.md' },
    ]
  }
]

export function isGeneralSectionFile(file: string): boolean {
  return GENERAL_SECTION_DIRS.some(dir => file.startsWith(`${dir}/`))
}

// Get navigation structure for a project
function getNavStructure(projectId: ProjectId): Array<{ title: string; items: NavItem[] }> {
  return [...getProjectNavStructure(projectId), ...NAV_STRUCTURE_GENERAL]
}

function getProjectNavStructure(projectId: ProjectId): Array<{ title: string; items: NavItem[] }> {
  switch (projectId) {
    case 'hotshot':
      return NAV_STRUCTURE_HOTSHOT
    case 'pluk':
      return NAV_STRUCTURE_PLUK
    case 'rationguard':
      return NAV_STRUCTURE_RATIONGUARD
    case 'promptargs':
      return NAV_STRUCTURE_PROMPTARGS
    case 'dibs':
      return NAV_STRUCTURE_DIBS
    case 'crux':
      return NAV_STRUCTURE_CRUX
    case 'spektacular':
      return NAV_STRUCTURE_SPEKTACULAR
    case 'buzzsaw':
      return NAV_STRUCTURE_BUZZSAW
    case 'quorum':
      return NAV_STRUCTURE_QUORUM
    case 'hive':
    default:
      return NAV_STRUCTURE_HIVE
  }
}

export function buildPageMap(projectId: ProjectId = 'hive') {
  const contentPath = getContentPath(projectId)
  const projectBasePath = getBasePath(projectId)
  const navStructure = getNavStructure(projectId)

  // Project files plus the shared general-section files from docs/content/.
  const allDocFiles = [
    ...getAllDocFiles(contentPath),
    ...getAllDocFiles(docsContentPath).filter(isGeneralSectionFile),
  ]
  const processedFiles = new Set<string>()
  const routeMap: Record<string, string> = {}
  const _pageMap: PageMapNode[] = []

  function buildNavNodes(items: NavItem[], parentSlug: string): PageMapNode[] {
    const nodes: PageMapNode[] = []
    const meta: Record<string, string> = {}

    for (const item of items) {
      // Object with title: path or title: children
      const title = Object.keys(item)[0]
      const value = (item as Record<string, string | NavItem[]>)[title]

      if (typeof value === 'string') {
        // It's a file path
        if (allDocFiles.includes(value)) {
          processedFiles.add(value)
          // Use /docs path for general sections, project path for everything else
          const isGeneralSection = value.startsWith('contributing/') || value.startsWith('community/') || value.startsWith('news/')
          const baseName = value.replace(/\.(md|mdx)$/i, '').split('/').pop()!
          const slug = isGeneralSection
            ? baseName
            : title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
          const basePathForRoute = isGeneralSection ? 'docs' : projectBasePath
          const route = `/${basePathForRoute}/${parentSlug ? parentSlug + '/' : ''}${slug}`
          routeMap[`${parentSlug ? parentSlug + '/' : ''}${slug}`] = value
          nodes.push({ kind: 'MdxPage', name: title, route })
          meta[title] = title
        }
      } else if (Array.isArray(value)) {
        // It's a folder with children
        const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
        const newParentSlug = parentSlug ? `${parentSlug}/${slug}` : slug
        const children = buildNavNodes(value, newParentSlug)
        if (children.length > 0) {
          // Use /docs path for general sections, project path for everything else
          // Check both direct string entries and nested values in objects
          const isGeneralSection = Array.isArray(value) &&
            value.some(v =>
              // Check if any value in the entry starts with a general section path
              Object.values(v).some(val =>
                typeof val === 'string' &&
                (val.startsWith('contributing/') || val.startsWith('community/') || val.startsWith('news/'))
              )
            )
          const basePathForRoute = isGeneralSection ? 'docs' : projectBasePath
          nodes.push({
            kind: 'Folder',
            name: title,
            route: `/${basePathForRoute}/${newParentSlug}`,
            children
          })
          meta[title] = title
        }
      }
    }

    if (Object.keys(meta).length > 0) {
      nodes.unshift({ kind: 'Meta', data: meta })
    }

    return nodes
  }

  // Build navigation from navStructure (project-specific)
  for (const category of navStructure) {
    const categorySlug = category.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const children = buildNavNodes(category.items, categorySlug)

    if (children.length > 0) {
      // Use /docs path for general sections, project path for project-specific sections
      const isGeneralSection = ['Contributing', 'Community', 'News'].includes(category.title)
      const basePath = isGeneralSection ? 'docs' : projectBasePath

      const folderNode: FolderNode = {
        kind: 'Folder',
        name: category.title,
        route: `/${basePath}/${categorySlug}`,
        children
      }

      // Set theme for first category to be expanded
      if (category.title === 'Welcome' || category.title === 'Overview') {
        folderNode.theme = { collapsed: false }
      }

      _pageMap.push(folderNode)
    }
  }

  // Add top-level meta - only categories that produced a folder, since
  // normalizePageMap rejects meta keys that point at a missing page.
  const meta: Record<string, string> = {}
  for (const node of _pageMap) {
    if (node.kind === 'Folder') meta[node.name] = node.name
  }
  _pageMap.unshift({ kind: 'Meta', data: meta })

  // Populate routeMap with all files for fallback resolution (needed for link rewriting)
  for (const fp of allDocFiles) {
    const noExt = fp.replace(/\.(md|mdx)$/i, '')
    if (!routeMap[noExt]) {
      routeMap[noExt] = fp
    }
  }

  const pageMap = normalizePageMap(_pageMap)

  return { pageMap, routeMap, filePaths: allDocFiles, contentPath }
}

// Nav routes whose page is published at a different canonical URL. The
// integrations page is linked at /docs/hive/integrations (#552, llms.txt).
export const CANONICAL_ROUTE_OVERRIDES = new Map<string, string>([
  ['/docs/hive/overview/supported-agents-inference-engines', '/docs/hive/integrations'],
])

type RouteNode = { route?: string; children?: RouteNode[] }

/**
 * The one URL a source file is published at: the first navigation route that
 * resolves to it (the URL sitemap.ts lists), after CANONICAL_ROUTE_OVERRIDES.
 * Undefined when the navigation does not link the file.
 */
export function canonicalRouteForFile(projectId: ProjectId, file: string): string | undefined {
  const { pageMap, routeMap } = buildPageMap(projectId)
  const projectPrefix = `/${getBasePath(projectId)}/`

  function find(nodes: RouteNode[]): string | undefined {
    for (const node of nodes) {
      if (node.children) {
        const found = find(node.children)
        if (found) return found
      } else if (node.route?.startsWith('/docs/')) {
        const key = node.route.slice(node.route.startsWith(projectPrefix) ? projectPrefix.length : '/docs/'.length)
        if (routeMap[key] === file) return CANONICAL_ROUTE_OVERRIDES.get(node.route) ?? node.route
      }
    }
    return undefined
  }

  return find(pageMap as RouteNode[])
}

// For backwards compatibility, export a function that doesn't need branch parameter
export async function buildPageMapForBranch() {
  return buildPageMap()
}
