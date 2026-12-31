> **Synced from Hive.** This page is pulled from [hivecommons/hive@v6](https://github.com/hivecommons/hive/blob/v6/src/docs/dashboard-ui-map.md) during the docs build. Edit the canonical source in the Hive repository.

# Dashboard UI map

Where things are in the Hive dashboard, using the words the screen shows. Use
this page to find a section or a Setting by name, then follow the link for the
full explanation. For what each section means, see
[Dashboard sections explained](/docs/hive/dashboard-sections); for every Settings tab,
see [Dashboard settings explained](/docs/hive/dashboard/dashboard-settings-explained); for the words the dashboard
uses, see the [dashboard glossary](/docs/hive/dashboard-glossary).

The tables under [The map](#the-map) are generated from the dashboard source
(the sidebar markup, the section help registry and the Settings tab lists) by
`src/pkg/dashboard/uimap/render-dashboard-ui-map.py`, and CI fails when they go stale, so
the labels here match the labels on screen. The rest of the page is written by
hand.

## Signing in

Which sign-in you need depends on where the dashboard runs.

**The hosted hub** (<https://hive.hivecommons.dev>). Click **Sign in** or open
<https://hive.hivecommons.dev/login>, then pick a provider: the hosted hub
offers **Continue with GitHub**, **Continue with Google**, **Continue with
IBMid** and **Continue with Microsoft**. After signing in, **My Hives**
(`/dashboard`, also `/my-hives`) lists your hives. A self-hosted hub shows only
the providers its operator configured, and goes straight to the provider when
there is only one; see
[Self-hosted hub deployment](/docs/hive/hub/self-hosted-hub-deployment#minimal-hub-environment). The
full hosted walkthrough is [Hosted Hive Hub onboarding](/docs/hive/hub/hosted-hive-hub-onboarding#1-sign-in).

**A hosted hive's dashboard** (`<id>.hive.hivecommons.dev`). Open it from
**My Hives** on the hub. The hub checks your hub sign-in before it lets a
request through to the hive, so there is no second login; if you are not
signed in you land on the hub sign-in page.

**A self-hosted hive's dashboard.** Click **Sign in** in the top bar. The
dashboard opens **Sign in with GitHub** and shows a short code: click **Copy**,
then **Open GitHub →**, enter the code at <https://github.com/login/device> and
approve. The dashboard notices the approval and signs you in. If it shows
**GitHub App Setup Required** instead, the hive has no GitHub App or OAuth
client configured yet; follow the choice it offers. Who may sign in, and which
paths stay public, are set under `dashboard:` in `hive.yaml`; see
[Dashboard auth and access problems](/docs/hive/troubleshooting#dashboard-auth-and-access-problems).

Signing in to the dashboard is not the same as logging in an agent's coding
tool. The **Login** buttons on an agent card, and `/login` inside an agent's
terminal, sign in that agent's CLI (for example Copilot or Claude); see
[Troubleshooting](/docs/hive/troubleshooting).

## Common actions

| To do this | Go here |
|---|---|
| Open Settings | **⚙ Settings** in the top bar, or **Settings** in the account menu. A link of the form `<dashboard>/#config/governor/<tab>` opens a given tab ([Linking to a setting](/docs/hive/dashboard/dashboard-settings-explained#linking-to-a-setting)). |
| Find a setting by name | Open Settings and type in its search box. |
| Get help | **? Help** in the top bar opens a menu with the same entries as the sidebar Help group: **🚀 Getting started** (the setup checklist, for users who can change the hive; it links to the full guide), **📖 Docs** (docs.hivecommons.dev, new tab), **❓ FAQ** and **🐛 Report an issue**. Arrow keys move through it and Esc closes it. |
| Add a repository | Settings, **Repos** tab: type `org/repo` or a GitHub URL, click **+ Add**, then **Save & close**. See [Repos](/docs/hive/dashboard/dashboard-settings-explained#repos). |
| Pause or resume one agent | Sidebar, **Agents**, **Control panel**: on the agent's card click **⏸ pause**, and **▶ resume** to lift it. Owner only. See [Resuming a paused agent](/docs/hive/dashboard/dashboard-page-reference#resuming-a-paused-agent). |
| Pause every agent at once | The fleet breaker chip in the top bar. Releasing it restores only the agents the breaker paused. |
| Upgrade, restart, pause or resume a self-hosted hive you registered | Hub site, **My Hives**, **Self-hosted hives**: the entry's owner-only buttons ask for an approval signed with `hivectl owner-action sign`; the hive runs it on its next heartbeat and the badge shows `done`, `failed` or `rejected`. See [Upgrade, restart or pause a self-hosted hive from the hub](/docs/hive/hub/hosted-hive-hub-onboarding#5-upgrade-restart-or-pause-a-self-hosted-hive-from-the-hub). |
| See when the GitHub API budget runs out | The ⏳ **GitHub API** chip in the top bar: calls left, the reset and the burn, amber or red when the pace reaches conserve or critical before the reset. In the Advanced view, click it for Debug → GitHub API budget. See [Burn rate and projected run-out](/docs/hive/operator-reference/runtime-and-quota#burn-rate-and-projected-run-out). |
| Configure one agent | The ⚙ button on the agent's card opens its settings tabs (listed below). |
| Add an agent | Sidebar, **Agents** group: **＋ Add agent**. |
| Change the ACMM level | The level chip in the top bar, or Settings, **General**. See [ACMM levels](/docs/hive/agent-configuration#acmm-levels-agent-rosters-as-packs). |
| See what is waiting on you | Sidebar, **Dashboard**, **Hive activity monitor**. |
| Approve or reject a proposed action | The **Approvals** section. |
| Change the dashboard theme | Settings, **Appearance**. See [Appearance themes](/docs/hive/dashboard/dashboard-page-reference#appearance-themes). |
| Choose which sections show and in what order | Drag a section by its ⠿ grip, or reorder the **Dashboard** group in the sidebar. See [Reorder sections](/docs/hive/dashboard/dashboard-page-reference#reorder-sections). |
| Reorder or collapse sidebar groups | Drag a group heading by its ⠿ grip, use its ↑/↓ buttons or Alt+↑/↓, and click the group name to collapse or expand it. See [Arrange sidebar groups](/docs/hive/dashboard/dashboard-page-reference#arrange-sidebar-groups). |
| Read what a section means | The **?** mark beside its heading opens its entry in [Dashboard sections explained](/docs/hive/dashboard-sections). |
| Report a bug | Sidebar, **Help**, **Report an Issue**. |

## The map

<!-- BEGIN GENERATED: dashboard-ui-map (src/pkg/dashboard/uimap/render-dashboard-ui-map.py) -->

### Sidebar

| Sidebar group | Entry | Section heading | What it shows | Help |
|---|---|---|---|---|
| Dashboard | **Overview** | Overview | How many issues and pull requests Hive is tracking right now, and how many of them it can work on. | [Overview](/docs/hive/dashboard-sections#overview) |
| Dashboard | **Hive activity monitor** | Hive activity monitor | A progress strip per open issue and pull request showing which step of the pipeline it is on and who must act next. | [Hive activity monitor](/docs/hive/dashboard-sections#hive-activity-monitor) |
| Dashboard | **Hive News** | Hive News | A daily newspaper about your projects: what was finished, what is being worked on, why it matters, and every past day to read again. | [Hive News](/docs/hive/dashboard-sections#hive-news) |
| Dashboard | **Governor** | Governor | How busy Hive thinks your projects are right now, and how often it wakes its workers as a result. | [Governor](/docs/hive/dashboard-sections#governor) |
| Dashboard | **Runs** | Runs | Longer pieces of work Hive is carrying out in stages, and which ones are waiting for you. | [Runs](/docs/hive/dashboard-sections#runs) |
| Dashboard | **Throughput** | Throughput | How many pull requests were opened, merged and closed over a chosen time window, and who did the work. | [Throughput](/docs/hive/dashboard-sections#throughput) |
| Collaborate | **Inbox** | Inbox | Voice recordings and dictations waiting for you to file them as an RFC or keep as knowledge. | [Inbox](/docs/hive/dashboard-sections#inbox) |
| Collaborate | **Calendar** | Calendar | Meetings hive will join, about a minute before each starts: add one, approve or decline requests, or skip and cancel. | [Calendar](/docs/hive/dashboard-sections#calendar) |
| Collaborate | **Meetings** | Meetings | Meetings hive joins to take notes: send it to one, follow the live transcript, notes and research, or make it leave. | [Meetings](/docs/hive/dashboard-sections#meetings) |
| Collaborate | **Customers** (only when switched on) | Customers | The people you build for: who each one is, what they are trying to get done, and how it is going for them. | [Customers](/docs/hive/dashboard-sections#customers) |
| Collaborate | **Inception (spek)** (only when switched on) | Inception (spek) | Named terminal sessions running command-line AI tools inside Hive; everyone who can see one watches live and one person at a time holds the keyboard. | [Inception (spek)](/docs/hive/dashboard-sections#inception-spek) |
| Agents | **Control panel** | Control panel | One card per worker with its status and buttons to pause, restart or configure it. | [Control panel](/docs/hive/dashboard-sections#control-panel) |
| Agents | **Activity** | Activity | One line per worker showing what it is doing now, how long since it last acted, and which issues it has reserved. | [Activity](/docs/hive/dashboard-sections#activity) |
| Agents | **All agents (n)**: one entry per agent, plus **＋ Add agent** and **＋ Group** | | Opens that agent's card. The line under an agent says what it is working on and for how long, or when it was last kicked and what came of it. A ClankeR row is one person+role with a ×N count: click it to expand each live instance, the items it is working on right now (with an idle marker when it holds none), its state, when it was last heard from and the claim behind each item. The rows are polled from the live roster every few seconds: the list reads "updated Ns ago", or "ClankeR status last updated 3m ago" when no news has come for 30 seconds. A **mismatch** chip marks a worker whose heartbeat and claim ledger disagree. A runner the hub would refuse carries a 🔒 not-authorized pill naming the missing gate, with owner-only Authorize/Block actions under the row; granted roles with no live relay show as quiet "unregistered" rows only when work, a replica floor or a max_runners cap expects a runner. Collapsing the list keeps the entries above it visible. | [Control panel](/docs/hive/dashboard-sections#control-panel) |
| Resources | **Projects** | Projects | One card per repository Hive looks after, listing its open issues and pull requests grouped by what each one needs next. | [Projects](/docs/hive/dashboard-sections#projects) |
| Resources | **Contributors** | Contributors | The people who lend their computers or AI helpers to your projects, and how far Hive trusts each of them. | [Contributors](/docs/hive/dashboard-sections#contributors) |
| Intelligence | **Advisory** | Advisory | Reports, advice and suggestions Hive has written about your projects and about how it is running. | [Advisory](/docs/hive/dashboard-sections#advisory) |
| Intelligence | **ACMM Eval** | ACMM Eval | How ready your repositories are for Hive to work on them alone, scored against a published checklist. | [ACMM Eval](/docs/hive/dashboard-sections#acmm-eval) |
| Intelligence | **Knowledge** | Knowledge | The facts Hive has learned about your projects, where they came from, and how much Hive trusts each one. | [Knowledge](/docs/hive/dashboard-sections#knowledge) |
| Intelligence | **Search** (only when switched on) | Search | Find past pull requests, issues, review records and findings across your projects by keyword, with a link to each one. | [Search](/docs/hive/dashboard-sections#search) |
| Intelligence | **Experiment Lab (nous)** (only when switched on) | Experiment Lab | An experimental planner that tries out code changes in your repositories and records what it learned. | [Experiment Lab](/docs/hive/dashboard-sections#experiment-lab) |
| Pull requests | **Review** | Review | Review Pipeline shows pull requests by stage first; Review Queue lists the same open pull requests in Hive's suggested review order. | [Review](/docs/hive/dashboard-sections#review) |
| Pull requests | **PR timeline** | PR timeline | A timeline of recent pull requests, from when they were opened to when they were merged or got stuck. | [PR timeline](/docs/hive/dashboard-sections#pr-timeline) |
| Usage | **Tokens** | Tokens | How much text the AI models read and wrote for Hive recently, broken down by model and by worker. | [Tokens](/docs/hive/dashboard-sections#tokens) |
| Usage | **Cost** | Cost | What Hive's use of AI models would cost at public per-token list prices; an estimate, not a bill. | [Cost](/docs/hive/dashboard-sections#cost) |
| Troubleshooting | **Diagnostics** | Diagnostics | Health checks for Hive itself, such as its connections, credentials and safety switches, to help you find out why something is not working. | [Diagnostics](/docs/hive/dashboard-sections#diagnostics) |
| Troubleshooting | **Audit log** | Audit log | A searchable record of everything Hive has done, newest first. The collapsed “sensitive” badge opens a 24h sensitive-only view, matching the server-side risk count. | [Audit log](/docs/hive/dashboard-sections#audit-log) |
| Help | **Getting started** | | A link or dialog, not a dashboard section. | |
| Help | **Ask Hive** | | A link or dialog, not a dashboard section. | |
| Help | **FAQ** | FAQ | Short answers to the questions people ask once a hive is running, each linking to the guide that explains it fully. | [FAQ](/docs/hive/dashboard-sections#faq) |
| Help | **Docs** | | A link or dialog, not a dashboard section. | |
| Help | **API reference** | | A link or dialog, not a dashboard section. | |
| Help | **Report an issue** | | A link or dialog, not a dashboard section. | |
| Community | **Discord** | | A link or dialog, not a dashboard section. | |
| Community | **Live on Twitch** | | A link or dialog, not a dashboard section. | |

### Settings tabs

Open **⚙ Settings** in the top bar. The tabs, in the order the dialog shows them:

| Tab | Explained in |
|---|---|
| **General** | [Settings: General](/docs/hive/dashboard/dashboard-settings-explained#general) |
| **Appearance** | [Settings: Appearance](/docs/hive/dashboard/dashboard-settings-explained#appearance) |
| **Skins** | [Settings: Skins](/docs/hive/dashboard/dashboard-settings-explained#skins) |
| **Dashboard** | [Settings: Dashboard](/docs/hive/dashboard/dashboard-settings-explained#dashboard) |
| **Agents** | [Settings: Agents](/docs/hive/dashboard/dashboard-settings-explained#agents) |
| **Thresholds** | [Settings: Thresholds](/docs/hive/dashboard/dashboard-settings-explained#thresholds) |
| **Labels** | [Settings: Labels](/docs/hive/dashboard/dashboard-settings-explained#labels) |
| **Repos** | [Settings: Repos](/docs/hive/dashboard/dashboard-settings-explained#repos) |
| **Workflows** | [Settings: Workflows](/docs/hive/dashboard/dashboard-settings-explained#workflows) |
| **Budget** | [Settings: Budget](/docs/hive/dashboard/dashboard-settings-explained#budget) |
| **Notifications** | [Settings: Notifications](/docs/hive/dashboard/dashboard-settings-explained#notifications) |
| **Channels** | [Settings: Channels](/docs/hive/dashboard/dashboard-settings-explained#channels) |
| **Health** | [Settings: Health](/docs/hive/dashboard/dashboard-settings-explained#health) |
| **Sensing** | [Settings: Sensing](/docs/hive/dashboard/dashboard-settings-explained#sensing) |
| **Logging** | [Settings: Logging](/docs/hive/dashboard/dashboard-settings-explained#logging) |
| **Features** | [Settings: Features](/docs/hive/dashboard/dashboard-settings-explained#features) |
| **Extensions** | [Dashboard settings explained](/docs/hive/dashboard/dashboard-settings-explained) |
| **Skills** | [Dashboard settings explained](/docs/hive/dashboard/dashboard-settings-explained) |
| **Knowledge** | [Settings: Knowledge](/docs/hive/dashboard/dashboard-settings-explained#knowledge) |
| **Inbox** | [Settings: Inbox](/docs/hive/dashboard/dashboard-settings-explained#inbox) |
| **Project Observability** | [Settings: Project Observability](/docs/hive/dashboard/dashboard-settings-explained#project-observability) |
| **Meetings** | [Settings: Meetings](/docs/hive/dashboard/dashboard-settings-explained#meetings) |
| **Meeting attendee** | [Settings: Meeting attendee](/docs/hive/dashboard/dashboard-settings-explained#meeting-attendee) |
| **Advisory** | [Settings: Advisory](/docs/hive/dashboard/dashboard-settings-explained#advisory) |
| **Smart classifier** | [Dashboard settings explained](/docs/hive/dashboard/dashboard-settings-explained) |
| **Work Source** | [Settings: Work Source](/docs/hive/dashboard/dashboard-settings-explained#work-source) |
| **Hub** | [Settings: Hub](/docs/hive/dashboard/dashboard-settings-explained#hub) |
| **Forge App** | [Settings: Forge App](/docs/hive/dashboard/dashboard-settings-explained#forge-app) |
| **Model Gateways** | [Settings: Model Gateways](/docs/hive/dashboard/dashboard-settings-explained#model-gateways) |
| **Bob** | [Settings: Bob](/docs/hive/dashboard/dashboard-settings-explained#bob) |
| **Variables** | [Settings: Variables](/docs/hive/dashboard/dashboard-settings-explained#variables) |
| **Security** | [Settings: Security and Access](/docs/hive/dashboard/dashboard-settings-explained#security-and-access) |
| **Compliance** | [Settings: Compliance](/docs/hive/dashboard/dashboard-settings-explained#compliance) |

### Agent settings tabs

Open an agent's settings from its card (the ⚙ button) or from **＋ Add agent**. The tabs:

**General**, **Cadences**, **Pipeline**, **Hooks**, **Restrictions**, **Channels**, **Tools**, **Connections**, **Variables**, **Stats**, **Prompt Template**, **Prior Prompts**, **Export**.

<!-- END GENERATED: dashboard-ui-map -->

Sections without a sidebar entry (for example **Governor** sub-cards such as
**PRs by model**, **Advisory Digest** and **Hive Advice**) appear inside the
section above them and are explained in
[Dashboard sections explained](/docs/hive/dashboard-sections).
