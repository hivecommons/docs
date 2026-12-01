> **Synced from Hive.** This page is pulled from [hivecommons/hive@v5](https://github.com/hivecommons/hive/blob/v5/src/docs/cli-reference.md) during the docs build. Edit the canonical source in the Hive repository.

# CLI reference

Hive ships several command-line tools. This page lists each one, what it is
for, and where its full reference lives. Start here if you know you want a
command line but not which one.

| Command | Who uses it | What it does | Reference |
| --- | --- | --- | --- |
| `hive` | Operators | Runs the Hive service (governor, agents, and dashboard API). You normally start it through Docker Compose, Podman, or Kubernetes rather than by hand. | [Quick Start (Docker Compose)](https://github.com/hivecommons/hive/blob/v5/src/docs/quickstart-docker-compose.md), [Podman](https://github.com/hivecommons/hive/blob/v5/src/docs/quickstart-podman.md), [Kubernetes](https://github.com/hivecommons/hive/blob/v5/src/docs/kubernetes-deployment.md) |
| `hivectl` | Operators | Non-interactive client for a running hive's dashboard API: inspect state, manage agents, knowledge, beads, governor settings, claims, and review evidence. Includes `hivectl tui`, a full-screen terminal dashboard. | [hivectl](/docs/hive/hivectl) |
| `crux` | Developers and operators | Command line for the agent runtime: run, list, tail, kick, and stop agents with no governor or dashboard. `crux serve` exposes the runtime over a local API. | [`crux` CLI](/docs/hive/crux-cli), [`crux serve`](/docs/hive/crux-serve) |
| `bd` | Operators and contributors | The bead work-ledger CLI: create, query, and update work items and knowledge entries. | [`bd` beads CLI](https://github.com/hivecommons/hive/blob/v5/src/docs/beads-cli.md) |
| `hive-gh` | Agents and developers | Compact GitHub CLI reads used inside agent sessions, with one-line denials from the GitHub proxy. | [Compact GitHub CLI reads](https://github.com/hivecommons/hive/blob/v5/src/docs/github-cli-compact.md) |

## Commands you type on GitHub

Maintainers also steer a hive with slash commands in issue and pull request
comments, such as `/hive` and `/fixed`. Those are not a local CLI; see
[Maintainer commands](/docs/hive/operations/automation-and-review/maintainer-commands).

## Agent CLIs that Hive drives

Hive runs coding-agent CLIs (for example Claude Code, Copilot, Goose, and
Codex) as its backends. They are not Hive commands. For setup, see
[CLI backend setup](https://github.com/hivecommons/hive/blob/v5/docs/backend-setup.md). For how their versions are
pinned, see [CLI pins and the automated pin bump](/docs/hive/operations/agent-and-governor-controls/cli-pins).
