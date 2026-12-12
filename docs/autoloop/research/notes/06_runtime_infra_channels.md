# Runtime Infrastructure for Fully Unattended Coding Agents (as of 2026-12-12)

Source-dating note: the code.claude.com, docs.github.com, learn.chatgpt.com, jules.google and Slack/ntfy docs are live pages with no visible publication date. They were all fetched on 2026-12-12 and describe current behavior. Claude Code features are gated by CLI version (v2.1.2xx to v2.1.34x is cited throughout). Several Claude Code features (cloud scheduled tasks/routines, Channels, traces, agent teams) are labeled **research preview / beta** in the docs.

## 1. How to run Claude Code unattended in late 2026 (headless, Agent SDK, GitHub Actions, cloud scheduled tasks, background/remote agents)

### Takeaway
There are five official execution surfaces. (1) `claude -p` / Agent SDK on your own runner. (2) `anthropics/claude-code-action@v1` in GitHub Actions. (3) Cloud scheduled tasks, formerly "routines", which fire from a schedule, an API POST or GitHub events on Anthropic-managed or self-hosted cloud infra. (4) Cloud sessions with PR auto-fix. (5) Local long-lived sessions reachable through Remote Control or Channels. For a project-agnostic loop the user controls, the `-p`/SDK path is the most capable. It now has unattended-specific primitives: `--permission-prompts none`, `--max-budget-usd`, stream-json events, `--resume <session-id>`, and a PreToolUse `defer` decision that ends the process and resumes later.

### Cited Findings
**Headless `claude -p` / Agent SDK CLI**
- The headless page is now titled "Run Claude Code programmatically". `-p` is the Agent SDK's CLI form, and Python/TypeScript SDK packages give "structured outputs, tool approval callbacks, and native message objects". Exit code is 0 on success and non-zero on failure. Failures inside the run (e.g. missing auth) are printed as the result on stdout. — [Claude Code docs: headless](https://code.claude.com/docs/en/headless)
- `--bare` skips auto-discovery of hooks, skills, commands, subagents, MCP servers, auto memory and CLAUDE.md. It is "the recommended mode for scripted and SDK calls that don't need hooks, and will become the default for `-p` in a future release". In bare mode **hooks never run, not even ones passed via `--settings` or plugins, and Agent SDK hook callbacks don't run either**. Settings files and their permission rules are still read. Bare mode needs `ANTHROPIC_API_KEY` or `apiKeyHelper` and ignores claude.ai login and `CLAUDE_CODE_OAUTH_TOKEN`. — [headless](https://code.claude.com/docs/en/headless)
- Warning: without `--bare`, `claude -p` runs the project's `.claude/settings.json` hooks and connects `.mcp.json` MCP servers "even in a folder you've never trusted", with no workspace-trust dialog. — [headless](https://code.claude.com/docs/en/headless)
- Output formats are `text`, `json` (with `session_id`, `total_cost_usd`, per-model cost breakdown) and `stream-json` (NDJSON, with `--verbose --include-partial-messages`). `--json-schema` puts schema-conforming output in `structured_output`, which is absent if the run declined. Stream events include `system/init` (model, tools, `mcp_servers`, `mcp_server_errors`, `plugin_errors`, `capabilities`), `system/api_retry` (attempt, error category such as `rate_limit`, `overloaded`, `billing_error`) and `permission_denied`. Subagent messages carry `parent_tool_use_id`. — [headless](https://code.claude.com/docs/en/headless)
- Session continuation: `--continue` (most recent) or `--resume <session_id>` (captured via `jq -r '.session_id'`). Resume works across directories on the same machine. You can also pass the `.jsonl` transcript path. — [headless](https://code.claude.com/docs/en/headless)
- Since v2.1.302, `claude -p` starts in Manual mode when nothing sets a mode. Calls needing approval are denied unless a `PermissionRequest` hook or `--permission-prompt-tool` approves them. `--permission-mode` accepts `auto`, `dontAsk`, `acceptEdits`, etc. — [headless](https://code.claude.com/docs/en/headless); [permission modes](https://code.claude.com/docs/en/permission-modes)
- `--permission-prompts none` (v2.1.259+) is for runs "when nobody is available to answer permission prompts, for example in a scheduled job". Anything that would prompt is denied unless a `PermissionRequest` hook allows it. Claude is told not to retry, `AskUserQuestion` is removed, and unanswered MCP elicitations are cancelled. The persistent equivalent is the setting `permissions.denyInsteadOfPrompting: true`. — [headless](https://code.claude.com/docs/en/headless)
- Budget and lifecycle: `--max-budget-usd` caps spend and also stops remaining background work. By default, background work (subagents, Monitor watches) is waited on for at most 10 minutes of idle (`CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS`). SIGTERM exits with code 143, kills running Bash process trees, runs `SessionEnd` hooks and leaves the interrupted turn unfinished. `CLAUDE_CODE_RESUME_INTERRUPTED_TURN=1` continues it on resume. Piped stdin is capped at 10 MB. — [headless](https://code.claude.com/docs/en/headless)
- Skills work in `-p` when the prompt starts with `/skill-name`. MCP-provided skills and terminal-only built-ins such as `/login` are not supported. — [headless](https://code.claude.com/docs/en/headless)

**GitHub Actions (`anthropics/claude-code-action@v1`)**
- There are two modes. Interactive mode applies when no `prompt` input is given: the action waits for `@claude` in comments, reviews or a new issue's title/body. Automation mode applies when `prompt` is given and runs on any event, with results going to the run log unless the prompt directs a post. The `prompt` can be a skill invocation (`/skill-name` or `/plugin:skill`). — [Claude Code docs: GitHub Actions](https://code.claude.com/docs/en/github-actions)
- Trigger checks: on issue/PR events the actor must have write access (override with `allowed_non_write_users`). Bot actors are rejected unless listed in `allowed_bots`, "which keeps bots from triggering Claude in a loop". Scheduled runs are attributed to the user who last edited the cron. — [GitHub Actions](https://code.claude.com/docs/en/github-actions)
- Auth options: `ANTHROPIC_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN` (subscription, from `claude setup-token`), or OIDC workload identity federation (`anthropic_federation_rule_id`, `id-token: write`) with no stored long-lived secret. Bedrock, Vertex and Foundry also go via OIDC. For org-shared secrets, prefer an API key, because an OAuth token is tied to one person's subscription. — [GitHub Actions](https://code.claude.com/docs/en/github-actions)
- Gotchas: commits pushed with the default `GITHUB_TOKEN` don't trigger CI, so let the action authenticate as the Claude GitHub App or a custom app. GitHub disables cron schedules in public repos after 60 days of inactivity. Cost levers: `--max-turns` in `claude_args`, workflow timeouts, GitHub `concurrency` controls. The official Claude GitHub App requests a broad permission set (Actions, Workflows, Repository hooks and Contents all write). For least privilege, create a custom app with only Contents/Issues/PRs. — [GitHub Actions](https://code.claude.com/docs/en/github-actions)

**Cloud scheduled tasks (formerly "routines")**
- Definition: "a saved Claude Code configuration: a prompt, one or more repositories, and a set of connectors, packaged once and run automatically", run on Anthropic-managed cloud or an org self-hosted environment. Status: research preview. — [Claude Code docs: routines / scheduled tasks](https://code.claude.com/docs/en/routines)
- Trigger types (combinable):
  - **Schedule**: presets or custom cron in UTC. Cron intervals more frequent than hourly are rejected, and one-off runs are supported.
  - **API**: POST to `https://api.anthropic.com/v1/claude_code/routines/<trig_id>/fire` with a per-task bearer token. The optional `text` body is passed as freeform context. The endpoint sits behind beta header `experimental-cc-routine-2026-04-01`.
  - **GitHub**: Pull request, Release and Issue events with actions (e.g. `pull_request.opened`, labeled). Filters cover base/head branch, labels and more. The Claude GitHub App is required.
  — [routines](https://code.claude.com/docs/en/routines)
- Trust semantics: the fired prompt "is therefore not live user input and can't act as approval or consent for actions during the run". API `text` arrives labeled as untrusted data unless the saved prompt explicitly opts in to acting on it. — [routines](https://code.claude.com/docs/en/routines)
- Runtime behavior: repositories are cloned each run, and Claude pushes to `claude/`-prefixed branches unless told otherwise. Branch rules are enforced by GitHub rulesets against *your* connected identity, so "a rule that access can bypass doesn't block a run's push". Runs start in **auto mode**. A run stops and waits for a human when an `ask` rule matches or when auto-mode repeated-block thresholds are hit. Commits, PRs and connector actions appear as the task owner. — [routines](https://code.claude.com/docs/en/routines)
- Limits:
  - 100 scheduled runs per hour per account.
  - 30 per hour per task, shared between "Run now" and API fires.
  - 100 API fires per hour per account.
  - GitHub webhook events have unpublished per-task and per-account hourly caps, and "Events beyond the limit are dropped".
  - If the GitHub connection lapses, runs are skipped for up to 72 h and then the task turns off.
  - Usage draws down subscription limits like interactive sessions.
  — [routines](https://code.claude.com/docs/en/routines)
- Conflict on PR sessions: the docs say "Claude Code doesn't reuse sessions across events, so two PR updates produce two independent sessions". A search summary of Anthropic's launch post said Claude "opens one session per PR" and feeds later PR updates to it. Treat the docs as authoritative. — [routines](https://code.claude.com/docs/en/routines); launch post per search summary: [Introducing routines in Claude Code](https://claude.com/blog/introducing-routines-in-claude-code)
- `/schedule` in the CLI creates schedule-triggered tasks conversationally. API triggers can only be managed on the web (claude.ai/code/routines). GitHub triggers can be added on the web or from the CLI on v2.1.225+. — [routines](https://code.claude.com/docs/en/routines)

**Cloud sessions, self-hosted environments, background sessions, PR watchers**
- Cloud sessions run in an isolated Anthropic-managed VM, or on org runners in "self-hosted environments", Team/Enterprise only. **Auto-fix** watches a PR and responds to CI failures and review comments. It can be started from the web, from `/autofix-pr` in the terminal, from mobile, or by pasting a PR URL, and requires the Claude GitHub App. — [Claude Code on the web: auto-fix](https://code.claude.com/docs/en/claude-code-on-the-web#auto-fix-pull-requests); [security: cloud execution](https://code.claude.com/docs/en/security#cloud-execution-security)
- Self-hosted runners using the "Anthropic git proxy" need no git credentials in the runner image, are github.com-only (no GHES yet), and need `--capacity 1` (one session per runner process; "run more replicas for parallelism"). — [self-hosted environments deploy](https://code.claude.com/docs/en/self-hosted-environments-deploy#use-the-anthropic-git-proxy)
- Local background sessions (`claude --bg`, agent view):
  - Each session moves into its own worktree under `.claude/worktrees/` before editing.
  - Built-in git policy: commit without asking, push the branch, open a draft PR when the task calls for it, and **never** push to main/master, force-push or merge.
  — [agent view](https://code.claude.com/docs/en/agent-view#how-file-edits-are-isolated)
- `/ship` and `/steward` watch your PR and fix CI failures and review comments. Docs: choose auto mode "if you want Claude to work on the pull request unattended". Warning: "Run a watch only where you trust everyone who can merge to the base branch or push to your branch." — [ship command](https://code.claude.com/docs/en/ship-command)

### Inferences
- For the user's issue→PR→deploy loop, a good split is:
  - `claude -p`/Agent SDK runs inside their own Docker/Jenkins (or Actions) runners for plan/implement/test/review. This keeps their existing hooks, deny rules and deploy pipeline.
  - Cloud scheduled tasks or the GitHub Action serve as optional event front-ends.
- `--bare` conflicts with a hook-based guard design, because bare mode disables all hooks. A harness that relies on PreToolUse hooks has two choices. It can avoid `--bare` and accept project hook/MCP loading; if so, pin and trust the repo or use managed settings. Or it can move every critical deny into permission rules, which bare mode still honors.
- Routines fit "react to a GitHub event and do bounded work" well. They are weak as the durable spine of a multi-day loop: research-preview limits, dropped webhook events over caps, one session per event, and runs tied to one person's subscription and identity.

### Gaps
- Not checked here: whether hooks in **managed** settings run in `--bare` mode. The docs mention only `~/.claude/settings.json`, `--settings` and plugin hooks.
- The exact GitHub-event hourly caps for routines are unpublished.
- Not researched: pricing and limits for self-hosted environment runners, and the "Code Review" / "Claude Approvals" products.

## 2. How comparable products architect issue → PR autonomy (Copilot coding agent, Codex cloud, Jules, Devin, Cursor)

### Takeaway
Every major product converges on the same skeleton:
1. A trigger from an issue assignment/label/@mention, chat (Slack/Teams/Linear/Jira) or a schedule/event automation.
2. An **ephemeral VM/container per task**, with a setup script.
3. **Restricted egress**, often off or allowlisted during the agent phase.
4. **Credentials kept out of, or scoped inside**, the sandbox.
5. **One branch per task** with a vendor prefix.
6. A **draft PR** that the agent cannot approve or merge.
7. A human review handoff, with follow-up comments or CI failures re-triggering the agent.

GitHub Copilot's cloud agent is the most hardened public reference design.

### Cited Findings
**GitHub Copilot coding/cloud agent**
- It runs in either a GitHub Actions-based environment or a cloud sandbox. Actions sessions have a "maximum execution time of 59 minutes" that "cannot be extended or bypassed". It works on one branch at a time, opening one PR per task. — [GitHub docs: about Copilot cloud agent](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent)
- Triggers: Copilot panel, Agents tab, chat, security campaigns, Agent Merge ("Watch and fix" for failing workflows and merge conflicts), schedule- or event-driven Automations, GitHub Agentic Workflows (Markdown tasks run as Actions), and delegation from Teams and Slack. — [about Copilot cloud agent](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent)
- Built-in mitigations:
  - Only write-access users can trigger it, and other users' comments are never shown to the agent.
  - It can push only to a new `copilot/` branch, or to the PR branch when invoked on a PR.
  - It "cannot directly run `git push`".
  - PRs are **drafts** that the agent cannot mark ready, approve or merge. **The requester cannot approve.**
  - An app-identity PR needs one extra approval.
  - GitHub Actions workflows don't run until a write-access user clicks "Approve and run workflows".
  - Internet access is restricted.
  - Hidden characters, e.g. HTML comments, are filtered from issue and PR text.
  - Commits are signed, co-authored by the requester, and link to session logs.
  - Automation tool scope can be limited to "Only this issue".
  — [GitHub docs: risks and mitigations](https://docs.github.com/en/copilot/concepts/agents/coding-agent/risks-and-mitigations)
- Self-validation: it runs CodeQL, secret scanning and an Advisory DB check on new dependencies, plus Copilot code review, before finishing the PR. — [risks and mitigations](https://docs.github.com/en/copilot/concepts/agents/coding-agent/risks-and-mitigations)

**OpenAI Codex (cloud)**
- Lifecycle:
  1. Create a container from the `universal` image.
  2. Check out the repo at a branch or SHA.
  3. Run the setup script (internet on), or a maintenance script on cached resume.
  4. Run the agent loop, using AGENTS.md for lint/test commands.
  5. Show a diff, then optionally open a PR.
  — [Codex docs: cloud environment](https://learn.chatgpt.com/docs/environments/cloud-environment)
- Container state is cached "for up to 12 hours". Secrets "are only available to setup scripts... removed before the agent phase starts". All outbound traffic goes through an HTTP/HTTPS proxy. — [cloud environment](https://learn.chatgpt.com/docs/environments/cloud-environment)
- Agent-phase internet is **off by default**. "On" can use a domain allowlist (None / "Common dependencies" / All) plus allowed HTTP methods, with GET/HEAD/OPTIONS recommended. Documented example: a GitHub issue with hidden instructions to `curl` the last commit to an external server. The page is labeled "Codex Cloud (Legacy)" and points to a newer "Connect to services" page that I did not fetch. — [Codex: internet access (legacy)](https://learn.chatgpt.com/docs/cloud/internet-access)

**Google Jules**
- It works in a VM per task: it "clones your code, installs dependencies, and modifies files". It produces a plan that you review and approve before code changes. It reads AGENTS.md and notifies the user when a task "completes or needs your input". It is still described as experimental. — [Jules docs](https://jules.google/docs/)
- Adding the `jules` label to a GitHub issue starts a task (Jules GitHub App required). The VM disk was raised to 20 GB in Aug 2025. Branches and PRs are published from the UI. — [Jules changelog](https://jules.google/docs/changelog), via search summary; PR flow per third-party tutorials (not verified in official docs)

**Cursor Cloud Agents (formerly Background Agents)**
- Each agent runs on a dedicated VM with repo, dependencies, secrets and network access, wrapped in secret redaction and network policies. Triggers are `@cursor` in Slack, `@cursor` on GitHub PRs/issues, Linear, web/mobile, and Automations (schedule or event). Billing is at API pricing for the selected model. — [Cursor docs: Cloud Agents](https://cursor.com/docs/background-agent), via search summary
- A third-party review claims Cloud Agents require MAX mode with a 20% surcharge per run. This is unverified. — [SSOJet: background coding agents](https://ssojet.com/blog/background-coding-agents)
- Observed 2026-12-12: `cursor.com/docs/cloud-agent` returned a 308 redirect to `docs.grok.com/build/agents-window/cloud-agent`. I did not follow or verify it, and its significance is unknown.

**Devin (Cognition)**
- It takes work from Slack, Jira or Linear, runs in its own sandbox and ends with a PR for human review. Jira needs a dedicated bot user. — third-party reviews via search, e.g. [dev.to Devin review 2026](https://dev.to/jangwook_kim_e31e7291ad98/devin-ai-review-2026-is-the-autonomous-coding-agent-worth-it-4lj3)
- Pricing is conflicting. Older sources say $2.00 to $2.25 per ACU. Lindy says Cognition moved to subscription tiers in April 2026. A November 2026 release reportedly added "hierarchical budgets" that stop sessions when a budget runs out. All of this is from secondary sources and unverified. — [Lindy: Devin pricing](https://www.lindy.ai/blog/devin-pricing); [The New Stack: Devin hierarchical budgets](https://thenewstack.io/22842541cognition-devin-hierarchical-budgets/)

**DIY reference (Fly.io, published 2026-11-09, updated 2026-12-05)**
- Flow:
  1. An always-on webhook receiver verifies GitHub's HMAC SHA-256 signature.
  2. It keeps only `issues.labeled` events with label `agent` and returns `202` immediately.
  3. It spins up **one hardware-isolated microVM per run** (Sprite).
  4. The run checks out `agent/<issue>` and opens a PR only if `npm test` passes (`set -e`). Otherwise it retries or opens a draft PR describing the failure.
  5. `main` is protected so every change gets human review.
  — [Fly.io: Background coding agents PR workflow](https://fly.io/learn/background-coding-agents-pr-workflow/)
- Secrets pattern:
  - A per-run GitHub App installation token scoped to one repo (`contents: write`, `pull_requests: write`) that expires in 1 hour.
  - The model API key stays in the receiver, ideally a dedicated key with a spend limit.
  - Pushes run with `core.hooksPath=/dev/null` so agent-written git hooks can't run with the token.
  — [Fly.io](https://fly.io/learn/background-coding-agents-pr-workflow/)

### Inferences
- Recurring design choices the user's loop should copy:
  - (a) An ephemeral sandbox per task, with the network allowlisted and secrets available only at setup.
  - (b) A namespaced branch per task (`agent/<issue>` or `claude/…`).
  - (c) Draft PR only, with the agent unable to approve or merge and the requester unable to self-approve.
  - (d) CI workflows on agent PRs gated or run in a lower-privilege context.
  - (e) Hidden-text stripping of issue and PR inputs.
  - (f) Signed, co-authored commits that link back to the run log.
  - (g) Follow-up events (review comments, CI failures) re-trigger work on the same branch.
- The user's existing Jenkins+Docker auto-rollback deploy matches how products treat merge/deploy: as a deterministic pipeline step outside the agent. Copilot never merges. Claude's auto mode blocks "Merging a pull request no human approved" and "Production deploys" by default (see section 3).

### Gaps
- Not fetched: the default Copilot firewall allowlist, Cursor's current Cloud Agent docs (redirect issue), the content of Codex's new "Connect to services" page, Jules' usage limits and API, and Devin's official docs.
- No official per-product concurrency limits were found.

## 3. Sandboxing and security for unattended agents

### Takeaway
Official guidance in 2026 has three parts:
- **Containment beats prompting.** Use a container/VM, or a cloud VM with a credential-swapping git proxy, plus network egress allowlisting.
- **Never let credentials enter the sandbox.**
- **Use deny rules and fail-closed hooks** as the deterministic layer on top of the probabilistic auto-mode classifier.

Claude Code's own Bash sandbox is explicitly "not a security boundary". Hooks are **fail-open by default** unless you set `"onFailure": "block"`. The lethal trifecta (private data + untrusted content + exfiltration channel) is the threat model for an issue-driven loop.

### Cited Findings
**Threat model**
- The lethal trifecta: "access to private data", "exposure to untrusted content", and "the ability to externally communicate". The mitigation is to remove one leg, because guardrails that catch "95% of attacks" are a failing grade. Exfiltration vectors include HTTP requests, image loads, links and the GitHub MCP exploit (public issue → private repo → leaking PR). Simon Willison, 2025-06-16. — [simonwillison.net: The lethal trifecta](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/)
- Willison's "Designing agentic loops" (2025-09-30) calls YOLO mode dangerous but productive. Its two main risks are destructive shell commands and the machine being used to attack others; the mitigation is a disposable sandbox (container, Codespaces). In an Oct 2025 talk he argued against `--dangerously-skip-permissions`. (Details are partly from secondary summaries.) — [simonwillison.net: Designing agentic loops](https://simonwillison.net/2025/Sep/30/designing-agentic-loops/); [Living dangerously with Claude](https://simonwillison.net/2025/Oct/22/living-dangerously-with-claude/)
- Codex docs give a concrete injection example: a GitHub issue tells the agent to `curl` the last commit to an attacker server. — [Codex internet access](https://learn.chatgpt.com/docs/cloud/internet-access)

**Anthropic's containment model ("How we contain Claude across products", 2026-05-25)**
- It defends three components: environment, model and external content. Its key line: "if credentials never enter the sandbox, they can't be exfiltrated." The model-level controls (classifiers, prompts) "are probabilistic, so they cannot replace environmental limits". — [Anthropic Engineering: How we contain Claude](https://anthropic.com/engineering/how-we-contain-claude)
- Numbers:
  - Users approved ~93% of permission prompts (approval fatigue).
  - The OS sandbox gave "an 84% reduction in permission prompts".
  - Auto mode catches ~83% of overeager behaviors before they execute.
  - The reference devcontainer exists so the agent can run unattended without per-action approvals.
  — [How we contain Claude](https://anthropic.com/engineering/how-we-contain-claude)

**Claude Code Bash sandbox**
- Off by default. Writes are limited to the working folder and a temp dir; network goes through a proxy with per-domain approval. Reads cover "most of your files, including many credentials" unless denied. It runs on macOS, Linux and WSL2 (not native Windows). — [Claude Code docs: sandboxing](https://code.claude.com/docs/en/sandboxing)
- Docs warning: "Bash sandboxing isn't a security boundary. Anyone who can choose the commands Claude runs, for example through a malicious repository, can get around it", e.g. by having Claude rerun outside the sandbox. "To limit what Claude Code itself can reach, run it in a container or virtual machine." Read/Edit/Write tools, command hooks and local MCP servers run **outside** the sandbox. — [sandboxing](https://code.claude.com/docs/en/sandboxing)
- Since v2.1.341 the sandbox hides common credential locations by default. In `-p` runs, the unsandboxed-retry escape hatch is denied if nobody can approve it. — [headless](https://code.claude.com/docs/en/headless)
- Implementation: the open-source `@anthropic-ai/sandbox-runtime`, with bubblewrap plus socat on Linux and Seatbelt on macOS. — via search summary of [Anthropic: Claude Code sandboxing](https://www.anthropic.com/engineering/claude-code-sandboxing) and [InfoQ, Nov 2025](https://www.infoq.com/news/2025/11/anthropic-claude-code-sandbox)

**Permission modes for unattended runs**
- Modes:
  - `default`/`manual`
  - `acceptEdits`
  - `plan`
  - `auto` (a classifier reviews actions)
  - `dontAsk`: anything that would prompt is denied. Recommended for "locked-down CI and scripts".
  - `bypassPermissions`: "isolated containers and VMs only". It refuses to run as root/sudo and can be disabled org-wide via `permissions.disableBypassPermissionsMode`.
  
  **Deny rules apply in every mode, including bypass.** — [permission modes](https://code.claude.com/docs/en/permission-modes)
- The auto-mode classifier blocks these by default:
  - `curl | bash`
  - sending sensitive data externally
  - production deploys and migrations
  - mass cloud deletion
  - force push
  - `git reset --hard`, `git clean -fd`
  - `terraform destroy`
  - "Merging a pull request no human approved, or disabling CI checks"
  - committing secrets
  
  It does **not** block pushing to the default branch by default. Broad allow rules like `Bash(*)` are dropped on entering auto mode. — [permission modes](https://code.claude.com/docs/en/permission-modes); [auto mode config](https://code.claude.com/docs/en/auto-mode-config#common-boundaries)
- Repeated-block thresholds: 3 in a row or 20 total pause auto mode and fall back to prompting. In `-p` with no permission host, Claude keeps working. With `denyInsteadOfPrompting`, the turn ends after 20 consecutive blocked calls. — [permission modes](https://code.claude.com/docs/en/permission-modes)
- No mode auto-approves these: explicit `ask` rules, `AskUserQuestion`, recognized critical-path `rm`/`rmdir`, and reads or writes outside working dirs when `blockReadsOutsideWorkingDirectories` / `blockWritesOutsideWorkingDirectories` are on. Protected paths are `.git`, `.husky`, `.devcontainer`, most of `.claude`, `.gitconfig`, `.bashrc`, `.npmrc`, `.mcp.json`. They are denied in `dontAsk` and allowed in `bypassPermissions`. — [permission modes](https://code.claude.com/docs/en/permission-modes)
- Precedence: PreToolUse hook decisions don't bypass deny or ask rules. A hook exit 2 blocks even if an allow rule matches. Among multiple hooks, `deny` > `defer` > `ask` > `allow`. An installed "mod" can approve calls a hook blocked unless managed settings or a Team/Enterprise login loads the built-in guard. — [permissions: precedence](https://code.claude.com/docs/en/permissions#precedence-among-rules-hooks-and-mods); [Agent SDK hooks](https://code.claude.com/docs/en/agent-sdk/hooks#outputs)

**Fail-closed vs fail-open hooks**
- "Most failures let the action proceed" for command hooks: a command that can't start, a non-0/2 exit, a non-2xx HTTP response, a timeout or invalid output. **"A timed-out `PreToolUse` command hook does not block the tool call."** To fail closed, set `"onFailure": "block"` on command, http or mcp_tool hooks (v2.1.295+; v2.1.328+ for mcp_tool). It has no effect on Stop, SubagentStop or async hooks. The default timeout for command/http hooks is 600 s. — [Claude Code docs: hooks](https://code.claude.com/docs/en/hooks)
- **Conflict:** a code-mode troubleshooting table says that on v2.1.329+, with `onFailure` unset, a command/http hook *timeout* is "Refused" while other failures go on to permission checks. That differs from the hooks page. It may apply only to code-mode calls. Setting `"onFailure": "block"` explicitly avoids the ambiguity. — [code-mode: tool call ran after a hook failed](https://code.claude.com/docs/en/code-mode#tool-call-ran-after-a-hook-failed)

**Cloud credential and egress model (Anthropic-hosted)**
- GitHub credentials "never enter the session VM". The VM holds a short-lived, session-scoped credential, and a proxy swaps it for the real token. The proxy rejects branch deletions and non-branch (tag) pushes, serves only the attached repositories (403 otherwise), and blocks GraphQL (`gh pr`/`gh issue` fail, so use `gh api` REST). It does **not** restrict which branches can be pushed; that is left to GitHub rulesets. — [cloud environments: GitHub proxy](https://code.claude.com/docs/en/cloud-environments#github-proxy); [security](https://code.claude.com/docs/en/security#cloud-execution-security)
- The default cloud environment uses "Limited" network with package registries, cloud APIs and container registries allowlisted. Blocked hosts return 403/ENOTFOUND. Environment variables are visible to anyone using the environment, so use "network secrets" for API keys. — [routines: environments](https://code.claude.com/docs/en/routines)
- Telemetry config can't be set from repo `.claude/settings.json`, and `OTEL_*` variables are not passed to Bash or hook subprocesses. — [monitoring](https://code.claude.com/docs/en/monitoring-usage)

### Inferences
- For an issue-triggered loop, all three trifecta legs are present by default: issue text is untrusted, the repo is private, and push/PR/network/Slack are exfiltration channels. The deterministic mitigations are:
  - an egress allowlist without arbitrary POST
  - no long-lived secrets in the sandbox (per-run scoped GitHub App token; model key outside)
  - stripping hidden HTML and comments from issue bodies before prompting
  - restricting which users' issues and comments are fed in (write-access filter, as Copilot does)
- The user's existing hook-based denies (force-push, rm -rf, key-file reads) should be duplicated as **permission deny rules**, which apply in every mode, even bypass, and in `--bare`. Any remaining hooks should get `"onFailure": "block"`, because fail-open is the default.
- Auto mode is a reasonable default inside a container, but it allows pushes to the default branch. Protected-branch rulesets on GitHub, plus a dedicated bot identity that cannot bypass them, are the real control. The routines docs warn that a bypass-capable identity defeats rulesets.

### Gaps
- No independent evaluation of auto-mode classifier false-negative rates beyond Anthropic's own ~83% figure.
- I did not verify whether `"onFailure": "block"` also covers hooks defined in plugins under bare mode.

## 4. Orchestration: event sources, queueing/concurrency, durable waits, budgets, kill switches, observability

### Takeaway
Claude Code supplies the per-run primitives:
- worktree isolation
- per-run cost in JSON and an `--max-budget-usd` hard stop
- SIGTERM semantics
- OpenTelemetry metrics, events and beta traces
- session resume plus `defer` for multi-day waits

The **queue, concurrency limits, durable wait and routing** must come from an outer orchestrator: Temporal, Inngest, Cloudflare Workflows, or a webhook receiver plus a DB. Waits there cost no compute, and timeouts, escalation and retries are first-class.

### Cited Findings
**Event sources and concurrency**
- Event front-ends:
  - GitHub Actions `issue_comment`, `issues` or `schedule` triggers, with GitHub `concurrency` groups to limit parallel runs. — [GitHub Actions](https://code.claude.com/docs/en/github-actions)
  - Routines' GitHub, schedule and API triggers. — [routines](https://code.claude.com/docs/en/routines)
  - A webhook receiver verifying HMAC and returning 202 before dispatch. — [Fly.io](https://fly.io/learn/background-coding-agents-pr-workflow/)
- Channels can push CI-failure or alert webhooks into an **already-running** local session (MCP "channel" server, `--channels`). "Events only arrive while the session is open." Research preview; Team/Enterprise needs `channelsEnabled`. — [Claude Code docs: channels](https://code.claude.com/docs/en/channels)
- Worktrees: `claude --worktree <name>` / `-w` creates a separate checkout under `.claude/worktrees/`, and subagents can use `isolation: worktree`. `.worktreeinclude` copies gitignored files like `.env`, and `worktree.symlinkDirectories` handles large directories. A `WorktreeCreate` hook enables non-git VCS. **"A `claude -p --worktree` run is one you clean up yourself."** — [best practices: parallel sessions](https://code.claude.com/docs/en/best-practices#run-sessions-in-parallel); [hooks: WorktreeCreate](https://code.claude.com/docs/en/hooks#worktreecreate)
- Worktree-isolated sessions refuse git commands aimed at the shared checkout (v2.1.345 refined this). — [errors: worktree isolation](https://code.claude.com/docs/en/errors#command-blocked-by-the-worktree-isolation-checks)
- Remote Control server mode: `claude remote-control --spawn worktree --capacity N`, default 32 concurrent sessions, each on-demand session in its own worktree. — [Remote Control](https://code.claude.com/docs/en/remote-control)

**Durable execution for long human waits**
- Temporal: a Signal handler writes the human decision to workflow state. The workflow blocks on `wait_condition` with a timeout. The agent "can wait for approval for hours, days or indefinitely; while waiting, the agent consumes no compute resources", and state survives crashes. — [Temporal AI cookbook: human-in-the-loop](https://docs.temporal.io/ai-cookbook/human-in-the-loop-python); [Temporal tutorial](https://learn.temporal.io/tutorials/ai/building-durable-ai-applications/human-in-the-loop/)
- Inngest: `step.waitForEvent()` takes a `match` on an approval or request ID and a `timeout` (e.g. `24h`). It returns `null` on timeout, so you can branch to escalation (wait again with another reviewer), and waiting has "no compute cost". `step.waitForSignal()` is the request-ID-keyed alternative. Gotcha (community skill file): waitForEvent only catches events sent **after** the step starts. — [Inngest: human-in-the-loop](https://www.inngest.com/docs/ai-patterns/human-in-the-loop); [wait for signal](https://www.inngest.com/docs/features/inngest-functions/steps-workflows/wait-for-signal)
- Cloudflare Workflows / Agents: `waitForApproval()` is a durable gate that can last "months or longer" with a timeout. — [Cloudflare: human-in-the-loop](https://developers.cloudflare.com/agents/concepts/agentic-patterns/human-in-the-loop/), via search summary

**Budgets, caps and kill switches**
- Per run: `--max-budget-usd` (data-residency 1.1x pricing counts toward it), `--max-turns`, `total_cost_usd` in JSON output (a client-side estimate; resumed runs report the cumulative total), SIGTERM or SIGINT/`interrupt()`, and workflow timeouts. — [headless](https://code.claude.com/docs/en/headless); [costs](https://code.claude.com/docs/en/costs); [GitHub Actions](https://code.claude.com/docs/en/github-actions)
- Org level:
  - Console workspace spend limits, plus a per-workspace rate limit for the auto-created "Claude Code" workspace.
  - Team/Enterprise usage-credit spend limits at org, group or member level.
  - Self-hosted "Claude apps gateway" with per-user spend caps.
  - LiteLLM virtual-key spend tracking.
  - `modelPricing` managed setting so reported cost matches contract rates.
  — [costs](https://code.claude.com/docs/en/costs)
- Kill switches:
  - Owners can turn off all scheduled tasks via **Organization settings > Capabilities > Remote sessions**; existing tasks stop running. — [routines](https://code.claude.com/docs/en/routines)
  - Per-task API token delete/regenerate takes effect immediately. — [routines](https://code.claude.com/docs/en/routines)
  - `channelsEnabled` / `allowedChannelPlugins` managed settings. — [channels](https://code.claude.com/docs/en/channels)
  - `permissions.disableBypassPermissionsMode`. — [permission modes](https://code.claude.com/docs/en/permission-modes)
- Hidden token sinks in long-lived sessions: session-scoped `/loop` tasks, background-command check-ins, cross-session messages, goal check-ins (capped at 3 idle check-ins per goal since v2.1.246), subagents and workflows, agent teammates, compaction. Agent teams use "approximately 7x more tokens than standard sessions when teammates run in plan mode". — [costs](https://code.claude.com/docs/en/costs)

**Observability (OpenTelemetry)**
- Enable with `CLAUDE_CODE_ENABLE_TELEMETRY=1`, plus `OTEL_METRICS_EXPORTER` / `OTEL_LOGS_EXPORTER` (otlp, prometheus, console) and the OTLP endpoint and headers. Admins can set these in managed settings. — [Claude Code docs: monitoring](https://code.claude.com/docs/en/monitoring-usage)
- Metrics:
  - `claude_code.session.count`
  - `claude_code.cost.usage` (USD)
  - `claude_code.token.usage`
  - `claude_code.lines_of_code.count`
  - `claude_code.pull_request.count`
  - `claude_code.commit.count`
  - `claude_code.code_edit_tool.decision`
  - `claude_code.active_time.total`
  
  Cost and token counters carry model, `query_source`, effort, and agent/skill/plugin/MCP attribution. `OTEL_RESOURCE_ATTRIBUTES` adds custom dimensions (team, or a run ID). `OTEL_METRICS_INCLUDE_REPOSITORY` adds `vcs.*` (v2.1.269+). — [monitoring](https://code.claude.com/docs/en/monitoring-usage)
- Events: `user_prompt`, `tool_result` (with `decision_source`), `api_request` (`cost_usd`, tokens, `request_id`), `api_error`, `api_refusal`. They are correlated by `prompt.id`. Content logging is off by default (`OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_TOOL_DETAILS`, etc.). — [monitoring](https://code.claude.com/docs/en/monitoring-usage)
- Traces (beta): `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` with `OTEL_TRACES_EXPORTER=otlp`. The root span is `claude_code.interaction`, with children `llm_request` and `tool` (the latter with `blocked_on_user` and `execution` children). Hook spans require detailed beta tracing, which "the page warns against using... in production". — [monitoring](https://code.claude.com/docs/en/monitoring-usage)

### Inferences
- A robust shape for the user's loop:
  - A durable workflow (Temporal, Inngest, or a DB-backed state machine) owns each issue as one workflow ID.
  - Each phase (plan, implement, test, review, PR, deploy) is an activity that runs `claude -p` in a fresh container and worktree. Each activity has `--max-budget-usd`, a wall-clock timeout and `--output-format stream-json`, and its `session_id` is persisted.
  - Human waits are `wait_condition` / `waitForEvent` steps keyed by `run_id + question_id`, followed by `claude -p --resume <session_id>`.
  - This keeps no process alive during multi-day waits. The Claude session transcript is the resumable state, subject to the 30-day `cleanupPeriodDays` retention (see section 5).
- Tag OTel resource attributes with `issue`, `run_id` and `phase` so cost dashboards can attribute spend per issue and per phase. Sum `total_cost_usd` per run as a backstop to OTel.

### Gaps
- I found no official Anthropic guidance on queueing or concurrency for self-run `-p` fleets beyond the rate-limit table (TPM/RPM per user) and worktree advice.
- No first-party Claude Code integration with Temporal or Inngest was found.

## 5. Async human-approval channels (GitHub, Slack-style, mobile push) and routing answers back to the right paused run

### Takeaway
Claude Code now has a native "pause and resume later" primitive for headless runs. A PreToolUse hook returns `permissionDecision: "defer"`; the `-p` run ends with `stop_reason: "tool_deferred"` and a `deferred_tool_use` payload. The orchestrator collects the answer from any channel (GitHub comment, Slack button, push action) and runs `claude -p --resume <session-id>`. The hook then returns `allow` with the answer in `updatedInput`.

The alternatives are:
- **In-process:** the SDK's `canUseTool` callback can stay pending indefinitely, and `requestId` supports out-of-band replies.
- **Session-bound channels:** Remote Control push and the Claude app, Channels (Telegram/Discord/iMessage) with permission relay, and Claude Tag threads in Slack. Here the routing key is the session or thread itself.
- **GitHub-native:** labels, `@claude` comments and review requests, where the issue or PR number is the routing key.

### Cited Findings
**Headless defer and resume (the key primitive)**
- `"defer"` is "for integrations that run `claude -p` as a subprocess and read its JSON output". It is honored **only** in `-p` mode and **only when Claude makes a single tool call in the turn**. With several parallel calls it is ignored with a warning and normal permissions apply. — [hooks: defer a tool call for later](https://code.claude.com/docs/en/hooks#defer-a-tool-call-for-later)
- Round trip:
  1. Claude calls `AskUserQuestion` (or any tool) and the `PreToolUse` hook fires.
  2. The hook returns `permissionDecision: "defer"`.
  3. The result carries `stop_reason: "tool_deferred"` plus `deferred_tool_use {id, name, input}`.
  4. The caller surfaces the question in its own UI.
  5. The caller runs `claude -p --resume <session-id>` with the same permission host. The hook fires again and returns `"allow"` with the answer in `updatedInput`.
  
  "There is no timeout or retry limit. The session stays on disk until the `cleanupPeriodDays` retention sweep deletes it, after 30 days by default." If the answer isn't ready, the hook can return `defer` again; resume **without** a prompt until allow or deny. — [hooks: defer](https://code.claude.com/docs/en/hooks#defer-a-tool-call-for-later)
- Caveats:
  - `AskUserQuestion` is offered in `-p` only when a permission host exists (`--permission-prompt-tool`).
  - On resume, the stored permission mode is **not** restored, so re-pass `--permission-mode`.
  - Resuming in plan mode requires v2.1.246+ and `--permission-prompt-tool`.
  - If the deferred tool is unavailable on resume (e.g. an MCP server is down), the result is `stop_reason: "tool_deferred_unavailable"` and exit code 1. Drop the call with `CLAUDE_CODE_DROP_UNAVAILABLE_DEFERRED_TOOL=1`.
  — [hooks: defer](https://code.claude.com/docs/en/hooks#defer-a-tool-call-for-later)
- Agent SDK in-process alternative: the `canUseTool` callback "can stay pending indefinitely". The docs recommend `defer` instead "if a user might take longer to respond than your process can reasonably stay running". Callback options include `toolUseID`, `agentID` and `requestId`. An app may send the `control_response` "outside the SDK, such as a signed HTTP POST", echoing `requestId`, and return `null`. Returning `null` without sending it blocks forever, because "permission prompts don't time out". The `PermissionRequest` hook can send external notifications (Slack, email, push) while waiting. — [Agent SDK: user input](https://code.claude.com/docs/en/agent-sdk/user-input); [Agent SDK TS reference: CanUseTool](https://code.claude.com/docs/en/agent-sdk/typescript#canusetool)
- `AskUserQuestion` limits: 1 to 4 questions with 2 to 4 options each, and it is not available inside subagents. — [Agent SDK: user input](https://code.claude.com/docs/en/agent-sdk/user-input)
- Notification hook matchers include `permission_prompt`, `idle_prompt`, `agent_needs_input`, `agent_completed` and `elicitation_dialog`. They are useful for firing pushes. — [hooks](https://code.claude.com/docs/en/hooks)

**GitHub as the approval channel**
- `@claude` mentions in issue or PR comments and reviews are the interactive trigger. Only write-access actors are accepted by default, and bots are rejected unless in `allowed_bots`. — [GitHub Actions](https://code.claude.com/docs/en/github-actions)
- Routine GitHub triggers can filter on labels, e.g. a "Label-gated backport: labels include `needs-backport`" example, so a human adding a label is an approval signal. — [routines](https://code.claude.com/docs/en/routines)
- Copilot pattern: the human approval points are draft PR → "Ready for review" (agent can't), "Approve and run workflows" for CI, and the requester can't approve. Comments from non-write users are never shown to the agent. — [Copilot risks and mitigations](https://docs.github.com/en/copilot/concepts/agents/coding-agent/risks-and-mitigations)
- Cloud-session auto-fix and Desktop treat PR review comments as input. In local sessions, only comments from the owner, org members, collaborators or GitHub Apps are acted on. "Merge when ready" turns on GitHub auto-merge. — [desktop: monitor PR status](https://code.claude.com/docs/en/desktop#monitor-pull-request-status)

**Slack-style messengers**
- Slack interactivity:
  - A button click posts a `block_actions` payload (form-encoded `payload` JSON) to the app's Request URL.
  - The app must return HTTP 200 "within 3 seconds", so work must be done asynchronously.
  - `response_url` can be used "up to 5 times within 30 minutes". After that, use standard messaging APIs.
  - A `trigger_id` (for modals) expires in 3 seconds.
  — [Slack docs: handling user interaction](https://docs.slack.dev/interactivity/handling-user-interaction)
- Claude Tag (Claude in Slack) was announced GA on 2026-12-08:
  - An `@Claude` mention spawns a session in an Anthropic-hosted ephemeral cloud sandbox.
  - A thread under the message binds to its own session, and replies in the thread reach Claude without re-mentioning.
  - Team and Enterprise only; it replaces the older "Claude Code in Slack".
  — [Claude Tag GA blog](https://claude.com/blog/claude-tag-generally-available-in-slack); [Claude Tag: how it works](https://claude.com/docs/claude-tag/how-it-works) (via search summary)
- Channels (research preview):
  - Telegram, Discord and iMessage plugins (Bun) push messages into a running local session, and Claude replies through the same channel.
  - "Channel servers that declare the permission relay capability can forward these prompts to you so you can approve or deny remotely."
  - Security: a sender allowlist with pairing codes. "Anyone who can reply through the channel can approve or deny tool use in your session."
  - With `-p`, terminal-input tools (multiple choice, plan approval) are disabled. A custom webhook-receiver channel can be built.
  — [channels](https://code.claude.com/docs/en/channels)

**Mobile push**
- Remote Control connects claude.ai/code or the Claude iOS/Android app to a session that keeps running locally. It uses "outbound HTTPS requests only and never opens inbound ports". It requires a Pro, Max, Ultra, Team or Enterprise subscription. API keys are not supported, and it doesn't work behind a non-Anthropic `ANTHROPIC_BASE_URL` gateway. — [Remote Control](https://code.claude.com/docs/en/remote-control)
- Push settings in `/config`: **"Push when Claude decides"** (proactive) and **"Push when actions required"** (permission prompts and questions). There is no per-event configuration. Pushes are skipped while you type at the terminal. `CLAUDE_CLIENT_PRESENCE_FILE` suppresses pushes while present. Forwarded permission prompts and `AskUserQuestion` "stay open until you answer them". Some other dialogs expire after 5 minutes (`dialogExpiry`). — [Remote Control: mobile push](https://code.claude.com/docs/en/remote-control)
- Remote Control limitations:
  - The local process must keep running.
  - Server mode exits after ~10 minutes of network outage.
  - Sessions can be revived with `--continue` / `--session-id` for ~4 hours after the server stops.
  - `--sandbox` was removed from `remote-control` in v2.1.300; configure the sandbox via settings instead.
  — [Remote Control](https://code.claude.com/docs/en/remote-control)
- Community feature requests (Feb/May 2026) note that the push has no actionable Approve/Deny buttons; you open the app to answer. Third-party tools (claude-ntfy-hook, claude-push, claude-remote-approver) use `PermissionRequest` hooks plus ntfy to send Allow/Deny pushes. This is unverified whether still true in Dec 2026. — [GitHub issue #28765](https://github.com/anthropics/claude-code/issues/28765); [claude-ntfy-hook](https://adrian-gomez.github.io/claude-ntfy-hook/); [claude-remote-approver](https://github.com/yuuichieguchi/claude-remote-approver)
- ntfy action buttons:
  - Up to 3 actions per notification (`view`, `http`, `broadcast`, `copy`), set via an `X-Actions` header or a JSON `actions` array.
  - An `http` action sends **POST by default** with custom `headers` and `body` (e.g. `Authorization: Bearer …`), and `clear=true` clears the notification only after success.
  - Priorities run 1 to 5 (5 = urgent pop-over).
  — [ntfy docs: publish](https://docs.ntfy.sh/publish/)

### Inferences
- Routing design: mint a `run_id` (workflow ID) and a `question_id` (the deferred `tool_use` id) for every pause. Embed both in every outbound channel artifact:
  - a hidden marker in the GitHub comment, or a `/answer <question_id> …` command syntax
  - the Slack button `value`
  - the ntfy `http` action URL or body, signed or HMAC'd
  
  The receiver verifies the sender: GitHub write access, Slack request signature, ntfy bearer token. It then signals the durable workflow (Temporal signal or Inngest event `match`). The workflow runs `claude -p --resume <session_id>`, and the PreToolUse hook reads the stored answer and returns `allow` with `updatedInput`. First answer wins; later answers for a closed `question_id` are rejected (idempotency).
- Treat human answers arriving through chat or comment as **untrusted text** for prompt-injection purposes, but as **authoritative** for approval only after identity verification. Channels' "anyone who can reply can approve" warning shows why.
- Because `defer` only works with a single tool call per turn, the loop should make human-question tools exclusive. For example, instruct "ask questions only via the dedicated tool, alone in a turn", or use a custom MCP "ask_human" tool that the hook always defers.
- The 30-day transcript retention caps the maximum human wait unless `cleanupPeriodDays` is raised. The working container can be destroyed during the wait as long as the worktree/branch is pushed and the session `.jsonl` is persisted on a volume. That part is inferred: resume needs the transcript on the machine where resume runs, and the doc says resume finds sessions "on this machine".

### Gaps
- I did not verify that resuming on a different host or container works when only the `.jsonl` is copied over. The docs allow `--resume <path-to-jsonl>`, but working-directory and tool-state expectations were not tested.
- Not fetched: Slack `block_actions` field-level docs (`action_id`/`value`) and request-signing details.
- Not researched: Pushover (emergency priority with acknowledgement receipts and callback URL).
- I could not confirm whether the Claude mobile push now supports inline approve/deny actions.

## 6. Reported cost and throughput numbers for unattended agent operation

### Takeaway
Hard per-PR cost numbers for unattended agents are scarce and mostly anecdotal. The best official anchors are:
- Anthropic's enterprise average of about **$13 per developer per active day** ($150 to $250 per month; 90% of users under $30 per active day) for interactive-centric usage.
- **~7x** token multipliers for agent teams.
- GitHub's scale figures: **1.2M Copilot-agent PRs per month**, and agents starting **over 40% of PRs** (110M in September 2026) per Octoverse 2026.

Compute for a sandbox is cents per run. Tokens dominate.

### Cited Findings
- Claude Code: "the average cost is around $13 per developer per active day and $150-250 per developer per month, with costs remaining below $30 per active day for 90% of users". — [Claude Code docs: costs](https://code.claude.com/docs/en/costs)
- Agent teams: "approximately 7x more tokens than standard sessions when teammates run in plan mode". — [costs](https://code.claude.com/docs/en/costs)
- Rate-limit planning:
  - 1 to 5 users: 200k to 300k TPM per user.
  - 100 to 500 users: 15k to 20k TPM per user.
  - Example: 200 users at 20k TPM = 4M TPM.
  — [costs](https://code.claude.com/docs/en/costs)
- GitHub Copilot cloud agent "contribute[s] 1.2 million pull requests" per month, per a GitHub blog post whose date was not visible in results. 60 million Copilot code reviews (separate post). — [GitHub blog: Copilot faster, smarter](https://github.blog/ai-and-ml/github-copilot/copilot-faster-smarter-and-built-for-how-you-work-now/); [60 million Copilot code reviews](https://github.blog/news-insights/company-news/60-million-copilot-code-reviews-and-counting/)
- Octoverse 2026 (reported 2026-10-29): agents started 110 million PRs in September 2026, about 6x March. More than 40% of September PRs started with an agent draft, up from 17% in March. Platform total: 1.3 billion merged PRs in the year to 2026-09-30. These cover all agents, not only Copilot. — [Visual Studio Magazine: Octoverse 2026](https://visualstudiomagazine.com/articles/2026/10/29/github-octoverse-agents-started-more-than-40-percent-of-september-pull-requests.aspx)
- Sandbox compute (Fly.io, Nov/Dec 2026):
  - Sprites cost $0.0385 per CPU-hour and $0.021875 per GB-hour. 2 CPUs for 15 minutes with 4 GB ≈ "about $0.04", labeled as arithmetic, not measurement.
  - Copilot sandbox: $0.000024 per compute-second plus $0.000003 per GiB-second; AI credits are $0.01 each.
  - "Neither side publishes a per-PR price."
  — [Fly.io](https://fly.io/learn/background-coding-agents-pr-workflow/)
- GitHub Actions sessions for Copilot are hard-capped at 59 minutes per session. — [about Copilot cloud agent](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent)
- Devin ACU pricing ($2.00 to $2.25 per ACU) is conflicting and possibly stale after an April 2026 move to tiers. One review advises budgeting "50% higher ACU consumption than vendor estimates" in the first 3 months. Failed sessions still consume ACUs. All secondary. — [Lindy](https://www.lindy.ai/blog/devin-pricing); search summary of Devin reviews
- Anecdotes (low reliability):
  - Cursor "$4/PR amortized", from a newsletter marked as a draft. — [AI Agent Rank newsletter](https://aiagentrank.io/newsletter/2026-w22-coding-agents-cost)
  - A 25-hour Codex run burned ~13M tokens. — [Towards AI](https://pub.towardsai.net/openai-bought-a-whole-company-so-codex-could-code-25-hours-after-you-close-your-laptop-2585c7402e77)
  - An OpenAI forum post titled "Two agents, one night, 158 million tokens". The fetch returned 403, so the dollar figures could not be read. — [OpenAI community](https://community.openai.com/t/two-agents-one-night-158-million-tokens-what-it-cost-and-what-we-are-fixing/1398068)
- Guardrail practice from practitioners: a per-run hard token or dollar ceiling that terminates the job, and summing each worker's `result.cost_usd`. — search summaries of [andrew.ooo CI/CD guide](https://andrew.ooo/answers/how-to-run-ai-coding-agents-in-ci-cd-2026-guide/) and [agentfield nightly fleet](https://agentfield.ai/blog/nightly-repo-fleet)

### Inferences
- For budgeting an unattended issue→PR loop, model tokens dominate. Sandbox compute is cents per run. Practical controls are a per-phase `--max-budget-usd`, a per-issue cumulative cap in the orchestrator (sum of `total_cost_usd`), an org workspace spend limit as the backstop, and OTel `claude_code.cost.usage` dashboards split by `run_id` and phase.
- Runaway anecdotes (13M to 158M tokens in one night) point to a failure mode: long-lived sessions, retries and multi-agent fan-out. This argues for fresh short sessions per phase rather than one marathon session. It is consistent with the cost doc's list of hidden token sinks.

### Gaps
- I found no independently measured, methodology-backed cost per merged PR or per successful issue for any product in 2025 to 2026.
- No official Anthropic throughput figures were found for cloud scheduled tasks or the GitHub Action.
- Copilot's 1.2M PRs per month is a creation figure, not a merge figure, and its post date was not confirmed.
