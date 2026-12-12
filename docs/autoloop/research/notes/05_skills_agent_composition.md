# Composing skills and agents for an autonomous development loop on Claude Code (state as of 2026-12-12)

Legend used below: **[OFFICIAL]** = Anthropic docs and Anthropic-authored posts; **[MEASURED]** = a reported experiment with numbers (who ran it and how big it was are noted); **[OPINION]** = practitioner or community judgment. Claude Code docs pages carry no publication date. They were read on 2026-12-12 and reflect Claude Code around v2.1.2xx–2.1.3xx (the version numbers cited on those pages).

---

## 1. Agent Skills: official authoring practice, and how reliably skills trigger

### Takeaway
Anthropic's guidance has four parts: keep SKILL.md small (under 500 lines); push detail into reference files one level deep and bundle scripts; write third-person "what + when" descriptions with the key use case first; and develop each skill against evals (at least 3, run on every model you plan to use). In practice, triggering by description match alone is unreliable. Measured activation rates run from about 15% to 50% without help. The measured fixes are explicit invocation, a session-start or forced-evaluation hook, preloading skills into subagents, deterministic `paths` activation, or moving critical knowledge into always-on context.

### Cited Findings

**Dates and standardization**
- Agent Skills launched as a developer feature in October 2025. Anthropic published them as an open standard (spec plus reference SDK at agentskills.io) on **December 18, 2025**. One Japanese outlet gives Dec 19 (a time-zone difference). — [SiliconANGLE, 2025-12-18](https://siliconangle.com/2025/12/18/anthropic-makes-agent-skills-open-standard/); [VentureBeat, Dec 2025](https://venturebeat.com/ai/anthropic-launches-enterprise-agent-skills-and-opens-the-standard); [Simon Willison, 2025-12-19](https://simonwillison.net/2025/Dec/19/agent-skills/)
- Anthropic later donated the standard (name, logo, GitHub org, agentskills.io domain) to the Agentic AI Foundation (AAIF). It says "more than 70 agent platforms, including ChatGPT, Cursor, GitHub Copilot, and VS Code" have integrated Agent Skills since December 2025. Exact date of the donation post not verified; it is from 2026. — [Anthropic, "Donating Agent Skills to the AAIF"](https://www.anthropic.com/news/donating-agent-skills-to-the-agentic-ai-foundation)
- Portability caveat: outside Claude Code (claude.ai uploads, Skills API, `package_skill.py`), only the spec fields `name`, `description`, `license`, `compatibility`, `metadata` and `allowed-tools` are allowed. Claude Code-only keys (e.g., `argument-hint`) cause a hard error there. **[OFFICIAL]** — [Claude Code docs: Skills](https://code.claude.com/docs/en/skills)

**Official authoring rules [OFFICIAL]** — all from [Skill authoring best practices (platform.claude.com, read 2026-12-12)](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) unless noted
- "The context window is a public good." Default assumption: "Claude is already very smart". Only add context Claude lacks.
- `name`: max 64 chars, lowercase/numbers/hyphens, no reserved words ("anthropic", "claude"). Gerund names are recommended (`processing-pdfs`). Avoid `helper`, `utils`.
- `description`: max 1,024 chars in the spec. "**Always write in third person**" because it is injected into the system prompt. It must say what the skill does *and* when to use it, with key terms. Claude "uses it to choose the right Skill from potentially 100+ available Skills."
- In Claude Code, `description` plus the new `when_to_use` field are truncated at **1,536 characters** in the listing. Docs advise putting "the key use case first" because truncation cuts from the end. — [Claude Code docs: Skills](https://code.claude.com/docs/en/skills)
- Progressive disclosure: metadata is preloaded; SKILL.md is read when relevant; reference files are read as needed; scripts are *executed*, so "only the script's output consumes tokens." Keep the SKILL.md body "under 500 lines." Keep references "one level deep from SKILL.md", because nested references get partially read (`head -100`). Put a table of contents in reference files longer than 100 lines.
- Degrees of freedom: high freedom (prose heuristics) for context-dependent work like code review. Low freedom ("Run exactly this script… Do not modify the command") for fragile sequences like migrations. Analogy: "narrow bridge with cliffs" vs "open field".
- Workflows: give a copyable checklist. Use validator → fix → repeat feedback loops, and "plan-validate-execute" with a machine-checkable intermediate file (e.g., `changes.json`) for batch, destructive or high-stakes operations.
- Scripts should "solve, don't defer": handle errors in the script and avoid "voodoo constants." State clearly whether Claude should *run* or *read* a script.
- Anti-patterns: offering too many options ("provide a default with escape hatch"), time-sensitive text, inconsistent terminology, Windows paths.
- **Evaluation-driven development**: "Create evaluations BEFORE writing extensive documentation." Steps: identify gaps without the skill → build 3 scenarios → baseline → minimal instructions → iterate. The page says "There is not currently a built-in way to run these evaluations" (but see skill-creator below). Checklist: "At least three evaluations created", "Tested with Haiku, Sonnet, and Opus".
- Iterate with "Claude A" (author/refiner) and "Claude B" (fresh instance that uses the skill on real tasks). Watch for unexpected exploration paths, missed connections, over-reliance on one file, and bundled files that are never read.

**Claude Code-specific skill mechanics [OFFICIAL]** — [Claude Code docs: Skills](https://code.claude.com/docs/en/skills); [Extend Claude Code](https://code.claude.com/docs/en/features-overview)
- Custom slash commands "have been **merged into skills**". `.claude/commands/*.md` still works, and a skill wins over a command with the same name.
- Frontmatter beyond the spec:
  - `disable-model-invocation` (user-only; this also keeps the description out of context)
  - `user-invocable: false` (background knowledge hidden from the `/` menu)
  - `allowed-tools` / `disallowed-tools`, `model`, `effort`
  - `context: fork` + `agent` (run the skill in a forked subagent) and `background`
  - `hooks` (hooks scoped to the skill)
  - **`paths` ("Glob patterns that activate the skill")**
  - `shell`
- Context costs:
  - Descriptions are in every request. Once invoked, skill content "stays in context across turns."
  - After auto-compaction, the most recent invocation of each skill is re-attached: the first 5,000 tokens of each, within a combined 25,000-token budget, filled from the most recent skill backwards. **Older skills can be dropped.**
- Visibility and auditing: `skillOverrides` (`on` / `name-only` / `user-invocable-only` / `off`) hides skills without editing them. `/skill-doctor` (v2.1.252+) "reports per-skill context cost and usage, and flags skills that have never been invoked."
- Monorepo discovery: skills in subdirectories load the first time Claude reads or edits a file there. In a linked git worktree, discovery stops at the worktree root. From v2.1.277 it falls back to the main checkout's skills if the worktree has no `.claude/skills`.
- Measuring reliability: docs advise comparing fresh sessions with the skill on and off.
- From the features page: "Claude matches your task against skill descriptions… If descriptions are vague or overlap, Claude may load the wrong skill or miss one." Too much loaded context means "skills may not trigger correctly."
- Subagents: "The full content of skills listed in a subagent's `skills` field loads into its context at launch, rather than on demand."

**Skill evals tooling [OFFICIAL]**
- The updated **skill-creator**:
  - writes evals and runs them with parallel agents in clean contexts
  - uses blind comparator agents for A/B tests (version vs version, or skill vs no skill)
  - has a benchmark mode that tracks pass rate, elapsed time and tokens
  - has a description optimizer that "analyzes your current description against sample prompts and suggests edits that cut both false positives and false negatives"
  
  Post date not verified; it is 2026. — [Claude blog: Improving skill-creator](https://claude.com/blog/improving-skill-creator-test-measure-and-refine-agent-skills)
- Third-party accounts (unverified) describe the optimizer as generating about 20 synthetic prompts, half should-trigger and half should-not, and choosing the description with the best held-out score. — [dev.to "Skills without evals are just markdown and hope"](https://dev.to/danielsogl/skills-without-evals-are-just-markdown-and-hope-3a71)

**How well skills trigger in practice [MEASURED]**
- **Vercel (Jude Gao, 2026-01-27)**, Next.js 16 APIs absent from training data:

  | Setup | Pass rate |
  |---|---|
  | Baseline | 53% |
  | Skill, default | 53% (+0pp) |
  | Skill with explicit "use the skill" instructions | 79% |
  | AGENTS.md compressed docs index (always on) | 100% |

  - "In 56% of eval cases, the skill was never invoked." Explicit instructions raised triggering to 95%+.
  - Wording mattered: "you must invoke the skill" made the agent anchor on docs and miss project context. "Explore the project first, then invoke the skill" worked better.
  - The index was compressed from about 40KB to 8KB with no loss.
  - Vercel still says skills suit "vertical, user-triggered workflows" such as migrations.
  
  — [Vercel blog](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals). Caveats: task count and model are not stated in the post; secondary sources say 15 tasks. Community commenters stress the result is setup-specific.
- **Session-start bootstrap hook**: six skills across Haiku, Sonnet and Opus.
  - Superpowers' session-start hook raised the pooled firing rate from **15% to 62%**.
  - "Pushier" descriptions added only about 5.2pp.
  - **0 of 972** near-miss requests triggered the target skill.
  
  Small self-run study; date not verified. — [Towards Data Science, "A session-start hook raised Claude Code skill firing from 15% to 62%"](https://towardsdatascience.com/a-session-start-hook-raised-claude-code-skill-firing-from-15-to-62/)
- **Scott Spence (SvelteKit skills, Haiku 4.5, 50 tests per configuration)**:
  - forced-evaluation `UserPromptSubmit` hook: 84% (42/50)
  - LLM pre-evaluation hook: 80%
  - passive "suggestion" hook: about 20%
  
  Reported baselines disagree across his posts (about 20% vs 50%). — [Scott Spence: How to make Claude Code skills activate reliably](https://scottspence.com/posts/how-to-make-claude-code-skills-activate-reliably); [Measuring skill activation with sandboxed evals](https://scottspence.com/posts/measuring-claude-code-skill-activation-with-sandboxed-evals)
- Telemetry anecdote: one developer's OpenTelemetry tracker found **3 of 16 installed skills accounted for all activations**. — [dev.to SkillPulse](https://dev.to/t3chn/skillpulse-your-ai-skills-are-flying-blind-without-telemetry-3b76)
- No Anthropic-published activation rate was found.

### Inferences
- For an unattended loop, don't let a load-bearing skill depend on the model noticing its description. Make loading deterministic with one of these, in rough order of determinism:
  - `paths` globs, or `.claude/rules/` with `paths` frontmatter, for per-stack rules loaded when matching files are touched. This matches the user's existing "auto-load per stack" design and is now a first-class field.
  - The `skills:` preload on subagent definitions.
  - Explicit `/skill` invocation by the orchestrator, or a skill named in a hook's injected context.
  - A SessionStart/UserPromptSubmit bootstrap hook.
- Leave description matching for optional, nice-to-have knowledge.
- Vercel's result suggests a hybrid. Keep a compressed always-on index (CLAUDE.md/AGENTS.md: "for X read docs/Y.md") of what knowledge exists. Use skills for procedures (task-loop, release, migration) that are invoked explicitly.
- The compaction re-attach budget (5k tokens per skill, 25k total, newest first) means a long autonomous run that invoked many skills can silently lose older skill bodies. Keep invariants in CLAUDE.md/rules or hooks, and keep skill bodies short.
- Treat skill descriptions as an eval target. Use skill-creator's description optimizer plus should-trigger / should-not-trigger prompt sets in CI.

### Gaps
- Activation numbers are small, self-run, and on older models (Haiku 4.5 / Sonnet 4.5 era). No independent measurement on late-2026 models was found.
- Exact publication dates of the skill-creator post, the TDS article and the AAIF donation post were not verified.
- The rest of the Claude Code Skills docs page (troubleshooting sections "Skill not triggering" and "Claude stops following a skill") was cut off in retrieval and not read.

---

## 2. Decision guide: skill vs subagent vs hook vs MCP vs slash command vs plugin vs CLAUDE.md/AGENTS.md

### Takeaway
Anthropic's current docs give a clear split:
- **CLAUDE.md / rules**: facts and conventions that must always (or path-conditionally) be known. Keep CLAUDE.md under 200 lines.
- **Skills**: on-demand procedures and reference material. Slash commands are now just user-invoked skills.
- **Subagents**: context isolation and parallel or specialist workers.
- **Hooks**: anything that must happen or must never happen. This is the only deterministic enforcement.
- **MCP**: external systems and actions.
- **Plugins**: the packaging and distribution layer across repos.

New in 2026: **dynamic workflows**, where a script runs many subagents and cross-checks them, and **cross-session messaging**.

### Cited Findings

**[OFFICIAL] Feature table and "build over time" triggers** — [Claude Code docs: Extend Claude Code](https://code.claude.com/docs/en/features-overview)

| Feature | Docs say use it for |
|---|---|
| CLAUDE.md | "Project conventions, 'always do X' rules" |
| Skill | "Reusable content, reference docs, repeatable tasks" |
| Subagent | "Context isolation, parallel tasks, specialized workers" |
| Dynamic workflow | "Work that outgrows a handful of subagents, or findings you want cross-checked" |
| MCP | "External data or actions" |
| Hook | "Automation that must run on every matching event" |
| Plugin | The packaging layer, "when you want to reuse the same setup across multiple repositories or distribute" |

- Plugin skills are namespaced (`/my-plugin:review`).
- Triggers for adding each feature:
  - Claude gets a convention wrong twice → CLAUDE.md
  - the same playbook pasted a third time → skill
  - you keep copying data from a browser tab → MCP
  - a side task floods the context → subagent
  - "You want something to happen every time without asking" → hook
  - a second repository needs the same setup → plugin
- Hook vs skill: "Put guardrails in hooks. An instruction like 'never edit `.env`' in CLAUDE.md or a skill is a request, not a guarantee. A `PreToolUse` hook that blocks the edit is enforcement."
  - Pair them: a PostToolUse hook runs the linter and feeds errors back, and a `/fix-lint` skill holds the fixing rules.
  - Hooks can now run a shell command, HTTP request, MCP tool call, LLM prompt, **or subagent**.
- Context cost:

  | Feature | Cost |
  |---|---|
  | CLAUDE.md | every request |
  | Skills | descriptions every request |
  | MCP | tool names only; schemas deferred via tool search, "on by default" |
  | Subagents | isolated |
  | Hooks | zero unless they return output |

  `disable-model-invocation: true` removes a skill's description cost.
- Subagent context at launch:
  - its own system prompt (not the Claude Code system prompt)
  - preloaded skills
  - CLAUDE.md and git status (the built-in Explore and Plan agents start with neither; `omitClaudeMd` drops them)
  - the lead's prompt
  
  A **fork** inherits the parent conversation instead.
- Precedence:
  - CLAUDE.md files and hooks all apply. "When CLAUDE.md instructions conflict, Claude may follow either one."
  - For skills with the same name, personal beats project. For subagents, project beats personal.
- CLAUDE.md vs output style: "Claude follows both as instructions, so neither is enforced. For anything that has to happen every time, use a hook."

**[OFFICIAL] Anthropic blog "Steering Claude Code" (Michael Segner, 2026-06-18)** — [claude.com blog](https://claude.com/blog/steering-claude-code-skills-hooks-rules-subagents-and-more)
- On CLAUDE.md: "Every line loads into every session for every engineer… whether it's relevant to their task or not." "Keep CLAUDE.md under 200 lines, give it an owner, and review changes to it like code."
- "A real guardrail needs to be deterministic". "The model choosing to run a formatter is different from the formatter running automatically."
  - Instructions fail "when under pressure, in a long session or an ambiguous situation", and via prompt injection.
  - Only hooks (PreToolUse exit 2) and permissions or managed settings enforce.
- Adherence to CLAUDE.md drops as it grows. Appended system-prompt instructions show diminishing adherence, made worse by contradictions.
- Heuristics:
  - must-happen → hook
  - must-never → hook or permission
  - multi-step procedure → skill
  - always-true fact → CLAUDE.md
  - path-specific → path-scoped rule or nested CLAUDE.md
  - side task with throwaway output → subagent; a procedure you want to watch → skill
  - role change → output style
- Anti-patterns:
  - "every time X do Y" written in CLAUDE.md
  - "never" rules whose only guardrail is CLAUDE.md
  - 30-line runbooks in CLAUDE.md
  - unscoped rules that apply to one path
  - an ownerless, growing CLAUDE.md

**[OFFICIAL] Parallelism options** — [Claude Code docs: Run agents in parallel](https://code.claude.com/docs/en/agents)
- Five approaches:
  - subagents
  - agent view (`claude agents`, research preview)
  - agent teams (experimental, off by default)
  - Projects (cloud threads, public beta)
  - dynamic workflows ("A script holds the plan instead of Claude's turn-by-turn judgment")
- Supporting tools: worktrees, cross-session messaging, and `/batch` (a bundled skill that splits one change into 5–30 worktree-isolated subagents).
- "Running several sessions or subagents at once multiplies token usage."

**[MEASURED] AGENTS.md vs skills** (see §1): always-on compressed index 100% vs skill 53–79%. — [Vercel, 2026-01-27](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals)

**[OPINION]** Secondary commentary converges on "persistent context beats on-demand skills for knowledge; skills for workflows." — [CircleCI blog, 2026-08-11 "AGENTS.md vs skills"](https://circleci.com/blog/agents-md-vs-skills/) (title and date from the search listing; content not read); [The Decoder](https://the-decoder.com/a-simple-text-file-beats-complex-skill-systems-for-ai-coding-agents/)

### Inferences
Mapping to an autonomous issue→PR→merge loop:
- **CLAUDE.md / AGENTS.md**, under 200 lines:
  - invariant rules
  - build/test commands
  - a compressed index pointing to stack docs and skills
- **`.claude/rules/` with `paths`, or skills with `paths`**: per-stack structure, code rules and test strategy.
- **Skills**, explicitly invoked by the orchestrator with `disable-model-invocation: true` on side-effectful ones:
  - procedural phases (intake/triage, plan, TDD loop, review rubric, PR/release, escalation, tech-debt logging, retrospective)
- **Subagents** with tool allowlists:
  - implementers per area
  - read-only reviewer, diagnosis and research agents
- **Hooks**:
  - the checker (PostToolUse / Stop / SubagentStop / TaskCompleted)
  - secret and path blocking (PreToolUse)
  - bootstrap context (SessionStart)
- **MCP**: issue tracker, CI and deploy, chat escalation.
- **Plugin**: package all of the above for project-agnostic reuse, versioned through a marketplace.
- AGENTS.md (cross-vendor) vs CLAUDE.md: if the loop must be agent-agnostic, keep the canonical content in AGENTS.md and import or symlink it into CLAUDE.md. I did not retrieve docs confirming Claude Code's native AGENTS.md handling in Dec 2026, so this is listed as a gap.
- Dynamic workflows are a newer, Anthropic-endorsed option for "script holds the plan" orchestration. That is close to what a deterministic outer loop for an unattended pipeline needs.

### Gaps
- Not verified: whether Claude Code reads AGENTS.md natively as of Dec 2026.
- Not verified: the full hook event list, including any SubagentStop/TaskCompleted behavior outside agent teams. The hooks reference page was not fetched.
- The workflows docs page (dynamic workflows: limits, headless availability) was not fetched.

---

## 3. Multi-agent orchestration for coding, 2025–2026, and where the Cognition vs Anthropic debate landed

### Takeaway
By late 2026 the debate has converged rather than been won.
- **Writes stay single-threaded**: one writer per piece of state, and one integrator/committer.
- Extra agents pay off for **reading, searching, reviewing, evaluating and independent hypothesis testing**, ideally in **clean context**.
- Map-reduce manager→worker splitting works when tasks are decomposable and have verifiable success criteria (Cursor planner/worker/judge; Devin manager/child; Anthropic planner/generator/evaluator).
- Parallel-writer swarms on real software remain weak.
- Cost is the main counter-evidence. Multi-agent runs cost about 1.8–15× the tokens, and controlled comparisons often show no significant quality gain once compute is matched.

### Cited Findings

**The original positions (June 2025)**
- **Cognition, "Don't Build Multi-Agents" (Walden Yan, 2025-06-12)**. Two principles: "Share context, and share full agent traces, not just individual messages" and "Actions carry implicit decisions, and conflicting decisions carry bad results."
  - The Flappy Bird example: two subagents produce a Mario-style background and a mismatched bird.
  - Recommends a "single-threaded linear agent", plus a compression model for long histories.
  - Noted that Claude Code's subagent was "usually only tasked with answering a question, not writing any code."
  
  — [Cognition](https://cognition.com/blog/dont-build-multi-agents)
- **Anthropic, "How we built our multi-agent research system" (June 2025)** **[OFFICIAL][MEASURED]**:
  - An Opus 4 lead with Sonnet 4 subagents "outperformed single-agent Claude Opus 4 by 90.2% on our internal research eval."
  - Multi-agent systems use about 15× the tokens of chat; single agents about 4×.
  - Secondary summaries report token usage explained about 80% of performance variance (BrowseComp).
  - The same post cautions that domains needing shared context or with many inter-agent dependencies, including most coding, are a poor fit "today."
  
  — [Anthropic Engineering](https://www.anthropic.com/engineering/multi-agent-research-system); [Simon Willison, 2025-06-14](https://simonwillison.net/2025/Jun/14/multi-agent-research-system/)

**Where it landed (2026)**
- **Cognition, "Multi-Agents: What's Actually Working" (Walden Yan, 2026-04-22)**. Multi-agent works when "writes stay single-threaded" and extra agents contribute intelligence, not actions.
  - What works:
    1. **Clean-context reviewer loop.** Devin Review sees only the diff, with no shared context. This "works better than sharing context beforehand" because it avoids context rot. A "communication bridge" filters findings so the coder doesn't loop or go out of scope. Devin Review catches "an average of 2 bugs per PR," about 58% of them severe.
    2. **"Smart Friend".** A primary model escalates to a stronger model by forking its full context. It fails if the primary is too weak to know when to ask.
    3. **Read-only subagents**, which "mostly resemble tool calls."
    4. **Manager/child "map-reduce-and-manage"**, live in Devin.
  - Still failing:
    - parallel-writer swarms (conflicting implicit decisions)
    - managers that over-prescribe
    - children that assume shared state or don't report to siblings
    - unstructured swarms, "mostly a distraction"
  - Core open problem: communication between agents.
  
  — [Cognition](https://cognition.com/blog/multi-agents-working)
- **Cursor, "Scaling long-running autonomous coding" (Wilson Lin, Jan 2026)**.
  - Flat self-coordination with locks failed (bottlenecks, brittleness).
  - It was replaced by **planners** (explore, create tasks, recursive sub-planners), **workers** (do one task, no communication with peers) and a **judge** (decides whether to continue each cycle, then a fresh restart to fight drift and tunnel vision).
  - Reported: hundreds of concurrent workers pushing to one branch with minimal conflicts, building a browser of over 1M LoC in about a week.
  - Different models suited different roles; GPT-5.2 was better at long autonomous work.
  
  — [Cursor blog](https://cursor.com/blog/scaling-agents); [Simon Willison, 2026-01-19](https://simonwillison.net/2026/jan/19/scaling-long-running-autonomous-coding); [Gigazine, 2026-01-20](https://gigazine.net/gsc_news/en/20260120-cursor-scaling-agents). Cognition (2026) notes that such demos have "simple, verifiable success criteria," and real software does not.
- **Anthropic, "Harness design for long-running application development" (Prithvi Rajasekaran, 2026-03-24)** **[OFFICIAL][MEASURED]**:
  - Roles: a **planner** expands a short prompt into a spec; a **generator** builds; an **evaluator** clicks through the running app with Playwright MCP and files bugs against spec criteria.
  - Rationale: "agents reliably skew positive when grading their own work". A separate evaluator is easier to tune to be skeptical than a generator is to make self-critical.
  - **Sprint contracts**: generator and evaluator agree on deliverables and verification before each sprint. Sprint 3 had 27 criteria. Agents communicated via files.
  - Results:

    | Run | Model | Time | Cost | Outcome |
    |---|---|---|---|---|
    | Solo | Opus 4.5 | 20 min | $9 | core feature broken |
    | Full harness | Opus 4.5 | 6 h | $200 | working game |
    | V2 harness | Opus 4.6 | 3 h 50 min | $124.70 | — |

  - As models improved, sprints, per-sprint evaluation and context resets were dropped (Opus 4.5 removed "context anxiety"). The planner was kept, because without it the generator under-scoped.
  - Principle: "find the simplest solution possible, and only increase complexity when needed". The evaluator "is worth the cost when the task sits beyond what the current model does reliably solo."
  
  — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- **Anthropic, "Effective harnesses for long-running agents" (2025)**. An **initializer agent** sets up `init.sh`, a progress log (`claude-progress.txt`), a feature list and an initial commit. Later **coding agents** make incremental progress and leave structured updates for the next fresh session. Secondary sources say the feature list is JSON and agents may only flip pass/fail fields; unverified. — [Anthropic Engineering](https://anthropic.com/engineering/effective-harnesses-for-long-running-agents)

**Counter-evidence: cost vs quality [MEASURED]**
- **Vals AI Vibe Code Bench** (Oct 2026 coverage; Vals' own post not retrieved):
  - Setup: GPT-6 Sol and Claude Opus 5.5, solo vs teams, at two reasoning levels, building web apps from specs.
  - Teams cost **1.8–5.1×** a single agent, mostly in cached input tokens.
  - Only 1 of 4 team configurations was statistically significantly better (+7.3 pts). Simply raising the solo agent's reasoning effort gave +11.4.
  - Team total dev time was 174.1 min vs 74.7 min solo.
  
  — [The Decoder](https://the-decoder.com/ai-agent-teams-waste-massive-tokens-for-barely-measurable-quality-gains-research-finds/); [AlphaSignal](https://alphasignal.ai/news/vals-ai-finds-multi-agent-coding-teams-cost-5x-more-but-rarely-score-better)
- "The Illusion of Multi-Agent Advantage" (arXiv, mid-2026) reports many multi-agent gains disappear when compute is matched. Only search snippets were seen. — [arXiv 2606.13003](https://arxiv.org/html/2606.13003)
- Google research (Dec 2025): gains depend on task type. On sequential tasks, once a single agent reaches about a 45% success threshold, extra agents add little or hurt. — [Fortune, 2025-12-16](https://fortune.com/2025/12/16/google-researchers-ai-agents-multi-agent-getting-them-to-work/)

**[OFFICIAL] Claude Code mechanisms and constraints relevant to orchestration** — [Agent teams docs](https://code.claude.com/docs/en/agent-teams); [Run agents in parallel](https://code.claude.com/docs/en/agents)
- **Agent teams** (lead, teammates, a shared task list with dependencies and file-locked claiming, mailboxes) are "experimental and disabled by default" (`CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`).
  - Anthropic's own scoping: "For sequential tasks, same-file edits, or work with many dependencies, a single session or subagents are more effective". "Start with research and review."
  - Sizing: 3–5 teammates, 5–6 tasks per teammate, "Three focused teammates often outperform five scattered ones".
  - Token cost "scales linearly".
- **Critical for unattended runs:** "In non-interactive mode with the `-p` flag, including Agent SDK sessions, Claude doesn't spawn teammates". Named subagents run as ordinary subagents there.
- Other agent-team limitations:
  - no resumption of in-process teammates
  - task status can lag and block dependants
  - the lead may stop early or start implementing itself
  - no nested teams
  - **teammates are not worktree-isolated** ("partition the work so each teammate owns a different set of files")
  - no per-teammate permission mode at spawn (they inherit the lead's, including `bypassPermissions`)
  - a subagent definition's `skills:` field is **not** applied to teammates
- Quality-gate hooks for teams: `TeammateIdle`, `TaskCreated`, `TaskCompleted`. Exit code 2 blocks and sends feedback.
- Subagent definitions support `tools` / `disallowedTools` allowlists, `model`, `effort`, `mcpServers`, `skills` and persistent memory. Subagents can each get a worktree, and `/batch` packages worktree-isolated fan-out. Agent-teams docs suggest using adversarial "competing hypotheses" teammates for debugging, and three-lens parallel review (security, performance, tests).

### Inferences
- The user's current architecture already matches the consensus: a single orchestrator that alone commits and opens PRs, read-only reviewer and diagnosis subagents, and hooks as gates. It is Cognition's "single-threaded writes" plus Anthropic's "separate evaluator."
- The main residual risk is **parallel implementation subagents writing concurrently**, which hits Cognition's "conflicting implicit decisions" failure. Mitigations:
  - worktree per implementer
  - strict file or area ownership
  - a shared written spec/plan/contract file, so the artifacts are shared rather than the traces
  - the orchestrator integrates sequentially and runs the checker after each merge
  - serialize when areas interact
- Reviewer design: give reviewers **clean context (no implementer reasoning trace) but the spec or acceptance criteria plus the diff**. Superpowers 6 (§4) found diff-only reviewers "quietly redefined 'spec'." Cognition found clean context beats pre-shared context. Both fit "share artifacts, not traces" for reviewers.
- Use a sprint- or task-contract file with explicit verifiable criteria. This is common to the Anthropic harness, Cursor's judge, and Superpowers plans. It is what makes autonomous "done" checkable and gives escalation a concrete trigger.
- For a headless, SDK-driven loop, agent teams are unavailable. Build orchestration from subagents, dynamic workflows or an external script (Cursor-style planner/worker/judge with fresh restarts) instead.
- Budget explicitly: multi-agent spend multipliers of 1.8–15× are well documented. Raising reasoning effort on a single agent can beat adding agents (Vals). Treat each extra agent as a hypothesis to test against evals, and remove scaffolding as models improve (Anthropic, March 2026).

### Gaps
- Vals AI's primary write-up and the arXiv "Illusion" paper were not read in full; figures come from secondary coverage.
- Cursor's later "self-driving codebases" post (seen in search results) was not read.
- No controlled study was found that compares specialist-role subagents (e.g., per-area implementers) against a single agent on real multi-PR repository work.

---

## 4. Public skill and agent sets covering a full dev loop

### Takeaway
**obra/superpowers** is the dominant public full-loop methodology. As shown on GitHub on 2026-12-12 it has about 336k stars and 15 skills, and runs on many harnesses. Its loop is brainstorm → plan → worktree → subagent-driven TDD implementation with per-task review → finish branch. It is praised for discipline and criticized for token cost and slowness, which v6 (June 2026) tries to address. **Every's compound-engineering plugin** adds an explicit "compound" (learning capture) step. Anthropic's skill-creator is the reference for skill evals. None of these sets ships an unattended issue→merge loop with asynchronous escalation out of the box; they assume a human at decision points.

### Cited Findings
- **obra/superpowers (Jesse Vincent)**. 336.4k stars and 30.0k forks as shown on 2026-12-12, MIT license, 688 commits. — [GitHub](https://github.com/obra/superpowers)
  - Skills by group:
    - Testing: `test-driven-development`
    - Debugging: `systematic-debugging`, `verification-before-completion`, `diagnosing-superpowers`
    - Collaboration: `brainstorming`, `writing-plans`, `executing-plans`, `dispatching-parallel-agents`, `requesting-code-review`, `receiving-code-review`, `using-git-worktrees`, `finishing-a-development-branch`, `subagent-driven-development`
    - Meta: `writing-skills`, `using-superpowers`
  - Loop:
    1. brainstorming → design doc
    2. writing-plans → small tasks with exact paths and verification steps
    3. using-git-worktrees → isolated branch with a clean test baseline
    4. subagent-driven-development ("fresh subagent per task with review after each") or executing-plans (inline, one final review)
    5. TDD with red-green-refactor ("watching tests fail")
    6. requesting-code-review (by severity; critical issues block)
    7. finishing-a-development-branch (verify tests, then merge, PR or keep; clean up)
  - Triggering: the `using-superpowers` bootstrap is injected by a **SessionStart hook** on hook-capable harnesses. Harnesses without post-compaction hooks "can lose the bootstrap."
  - Philosophy: "Write tests first, always", "Systematic over ad-hoc", "Evidence over claims", YAGNI, DRY.
  - Supports Claude Code, Codex, Cursor, Gemini CLI, Copilot CLI, OpenCode, Devin CLI, Factory Droid and others.
- **Superpowers criticism and its responses [OPINION/MEASURED, self-reported]**:
  - Maintainer: "tokens are expensive and Superpowers uses a ton of them"; "Slow isn't fun. And expensive isn't fun either."
  - v6 (2026-06-15) changes:
    - pre-generated review package (diff plus metadata) instead of reviewers running git: about 10% saving
    - spec-compliance and code-quality reviewers merged: about 15% more
    - "terse reviewer contract": 41% less reviewer output (a first claim of 74% was retracted)
    - headline: about 50% faster and 60% cheaper on Anthropic-style eval fixtures, found via an overnight unattended `/goal` autoresearch loop of 25 pre-registered experiments
  - Lessons from the same post:
    - capping controller thinking *raised* turns from 92 to 138 and doubled output
    - plan word budgets cut test content by 62%
    - diff-only reviewers "quietly redefined 'spec'" (0 of 5 runs flagged a missing brief)
    - Haiku reviewers were rejected
    - harness bugs were only caught by manually reading outputs
  
  — [blog.fsck.com, Superpowers 6](https://blog.fsck.com/2026/06/15/Superpowers-6/)
  - v5.0.4 (2026-03-16) admitted that chunked plans were "over-engineered." — [release note](https://blog.fsck.com/releases/2026/03/16/superpowers-v5-0-4)
  - GitHub issue #832 proposes trimming skills from 3,150 to 977 lines (−69%), since skills load in full on invocation, and a "lean mode" (a proposal only). — [GitHub issue #832](https://github.com/obra/superpowers/issues/832)
  - The top community criticism is "bloated, not wrong." — [mcp.directory, "Superpowers in 2026: Still Worth It After Fable 5?"](https://mcp.directory/blog/superpowers-skill-worth-it-2026) (secondary blog)
- **Every, compound-engineering plugin**:
  - Commands: `/ce-brainstorm`, `/ce-plan`, `/ce-work`, `/ce-code-review` (a report-only multi-agent review), and a "compound" step that captures learnings so future work gets easier. Older naming was `/ce:plan`, `/ce:work`, `/ce:review`, `/ce:compound`.
  - Described loop: brainstorm → plan → work → simplify → review → compound.
  - Every's guide says plan and review should be about 80% of engineer time.
  
  — [GitHub EveryInc/compound-engineering-plugin](https://github.com/EveryInc/compound-engineering-plugin); [Every guide](https://every.to/guides/compound-engineering)
- **Anthropic first-party pieces**:
  - skill-creator (evals, benchmark, description optimizer). — [Claude blog](https://claude.com/blog/improving-skill-creator-test-measure-and-refine-agent-skills)
  - Bundled Claude Code skills `/code-review`, `/batch`, `/debug`. — [Extend Claude Code](https://code.claude.com/docs/en/features-overview)
  - The anthropics/skills repo is referenced as a skill-creator source. — [tessl registry entry](https://tessl.io/registry/skills/github/anthropics/skills/skill-creator)
- **Vercel's `npx @next/codemod@canary agents-md`** generates a framework AGENTS.md docs index. This is the "always-on index" counter-pattern to skills. — [Vercel](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals)

Roles across these sets, mapped to the requested phases:

| Phase | Covered by |
|---|---|
| Intake / spec | superpowers `brainstorming`; CE `/ce-brainstorm`; Anthropic planner agent |
| Plan | `writing-plans`; `/ce-plan`; Anthropic planner; Cursor planners |
| Isolation | `using-git-worktrees`; Claude Code `/batch` and worktrees |
| TDD / implement | `test-driven-development`, `subagent-driven-development`; `/ce-work`; Anthropic generator; Cursor workers |
| Review / evaluation | `requesting-code-review` / `receiving-code-review`; `/ce-code-review`; Anthropic evaluator; Devin Review; Cursor judge |
| PR / finish | `finishing-a-development-branch` |
| Retrospective / learning | CE "compound"; superpowers `writing-skills` (meta) |
| Verification gate | `verification-before-completion` |

Release/deploy and asynchronous escalation roles were not found as first-class skills in these sets.

### Inferences
- Patterns worth borrowing:
  - Superpowers' fresh subagent per task with review after each task, worktree baseline verification, and verification-before-completion.
  - CE's "compound" (retro → update rules/skills) as the loop's learning step. It maps to the user's tech-debt logging and could feed CLAUDE.md/skill edits through PRs.
  - Anthropic's evaluator with contracts.
- Patterns to avoid copying wholesale: the human-in-the-loop brainstorming and approval gates. In an unattended loop, replace them with machine-checkable contracts plus escalation triggers.
- Superpowers' own measurements show that review packaging and terse output contracts for subagents are cheap, large wins. They apply directly to read-only reviewer subagents.

### Gaps
- Star counts and activity for other collections (anthropics/skills, wshobson/agents, the official claude-plugins marketplace, humanlayer's research/plan/implement prompts, GitHub spec-kit) were not verified in this session.
- No independent (non-maintainer) benchmark of Superpowers or compound-engineering vs vanilla Claude Code was found.
- No public set was found that implements full unattended issue→merge/deploy with asynchronous human escalation as reusable skills.

---

## 5. Pitfalls and mitigations

### Takeaway
The recurring failure modes are well documented:
1. Skills that never trigger, or trigger wrongly.
2. Instruction dilution and conflicts as CLAUDE.md and skills grow.
3. Token overhead from always-loaded descriptions, full-skill loads and multi-agent fan-out.
4. Subagent context loss: a missing brief, conflicting implicit decisions, or a reviewer redefining scope.
5. Skill content silently dropped after compaction.
6. Self-grading bias.
7. Over-engineered scaffolding that newer models no longer need.

The mitigations are deterministic loading or enforcement, small artifacts, explicit contracts, clean-context evaluators, telemetry (`/skill-doctor`, OTel) and evals.

### Cited Findings

| Pitfall | Evidence | Mitigation (with source) |
|---|---|---|
| **Triggering failures** | Skill uncalled in 56% of cases ([Vercel](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals)); 15% pooled firing without bootstrap, 0/972 near-misses ([TDS](https://towardsdatascience.com/a-session-start-hook-raised-claude-code-skill-firing-from-15-to-62/)) | SessionStart bootstrap (to 62%), forced-eval hook (84%) ([Spence](https://scottspence.com/posts/how-to-make-claude-code-skills-activate-reliably)); explicit "explore project first, then invoke skill" (79%, 95%+ trigger); always-on compressed index (100%); `paths` globs, `when_to_use`, key use case first ([Skills docs](https://code.claude.com/docs/en/skills)); description optimizer ([skill-creator](https://claude.com/blog/improving-skill-creator-test-measure-and-refine-agent-skills)) |
| **Skill sprawl** | 3 of 16 skills got all activations ([dev.to](https://dev.to/t3chn/skillpulse-your-ai-skills-are-flying-blind-without-telemetry-3b76)); overlapping or vague descriptions make Claude "load the wrong skill or miss one" ([features overview](https://code.claude.com/docs/en/features-overview)) | `/skill-doctor` flags never-invoked skills and per-skill cost; `skillOverrides` (`name-only`/`off`); `disable-model-invocation` for user-only skills ([Skills docs](https://code.claude.com/docs/en/skills)); plugin namespacing |
| **Conflicting instructions** | "When CLAUDE.md instructions conflict, Claude may follow either one" ([features overview](https://code.claude.com/docs/en/features-overview)); adherence falls as instructions grow, worse with contradictions ([Steering blog, 2026-06-18](https://claude.com/blog/steering-claude-code-skills-hooks-rules-subagents-and-more)) | CLAUDE.md under 200 lines with an owner, reviewed like code; path-scoped rules; one canonical location per rule; hooks for must/never |
| **Token overhead** | Superpowers "uses a ton of" tokens ([Superpowers 6](https://blog.fsck.com/2026/06/15/Superpowers-6/)); multi-agent about 15× chat ([Anthropic](https://www.anthropic.com/engineering/multi-agent-research-system)); teams 1.8–5.1× ([The Decoder](https://the-decoder.com/ai-agent-teams-waste-massive-tokens-for-barely-measurable-quality-gains-research-finds/)); harness over 20× solo cost ([Anthropic, 2026-03-24](https://www.anthropic.com/engineering/harness-design-long-running-apps)) | SKILL.md under 500 lines; scripts executed, not loaded ([best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)); pre-built review packages and terse output contracts (−10% to −41%, self-reported); `subagentPromptCacheTtl: 1h` for teammates ([agent teams docs](https://code.claude.com/docs/en/agent-teams)); prefer more reasoning effort over more agents ([Vals coverage](https://alphasignal.ai/news/vals-ai-finds-multi-agent-coding-teams-cost-5x-more-but-rarely-score-better)) |
| **Subagent context loss** | Flappy Bird mismatch; "conflicting decisions carry bad results" ([Cognition 2025](https://cognition.com/blog/dont-build-multi-agents)); children assume shared state that doesn't exist ([Cognition 2026](https://cognition.com/blog/multi-agents-working)); teammates "don't inherit the lead's conversation history" ([agent teams docs](https://code.claude.com/docs/en/agent-teams)); diff-only reviewers redefine spec ([Superpowers 6](https://blog.fsck.com/2026/06/15/Superpowers-6/)) | Put task-specific details in spawn prompts; shared spec/plan/contract files; `skills:` preload; forks (`/subtask`) when full context is needed; single writer; reviewers get spec plus diff in clean context |
| **Compaction drops skills** | Re-attach keeps the first 5k tokens per skill, 25k total, newest first ([Skills docs](https://code.claude.com/docs/en/skills)); superpowers bootstrap lost on harnesses without post-compaction hooks ([GitHub](https://github.com/obra/superpowers)) | Short skills; invariants in CLAUDE.md/rules; re-inject via hooks; fresh-session resets with progress files ([Anthropic harnesses](https://anthropic.com/engineering/effective-harnesses-for-long-running-agents); [Cursor judge restarts](https://cursor.com/blog/scaling-agents)) |
| **Self-grading bias** | "agents reliably skew positive when grading their own work" ([Anthropic, 2026-03-24](https://www.anthropic.com/engineering/harness-design-long-running-apps)) | Separate skeptical evaluator with test tooling (Playwright); tune by reading evaluator logs; clean-context reviewer ([Cognition 2026](https://cognition.com/blog/multi-agents-working)) |
| **Instructions as guardrails** | Instructions fail "under pressure, in a long session or an ambiguous situation" and via prompt injection ([Steering blog](https://claude.com/blog/steering-claude-code-skills-hooks-rules-subagents-and-more)) | PreToolUse exit-2 hooks, permissions, managed settings; teammates inherit the lead's `bypassPermissions`, so restrict tools per subagent definition ([agent teams docs](https://code.claude.com/docs/en/agent-teams)) |
| **Over-engineering** | Superpowers v5.0.4 "over-engineered" plan chunking ([release note](https://blog.fsck.com/releases/2026/03/16/superpowers-v5-0-4)); Anthropic dropped sprints and resets as models improved ([harness design](https://www.anthropic.com/engineering/harness-design-long-running-apps)) | "Find the simplest solution possible, and only increase complexity when needed"; re-test each scaffold component per model release |
| **Agent-teams fragility** | Experimental; no resume, lagging task status, lead stops early, not available headless/SDK ([agent teams docs](https://code.claude.com/docs/en/agent-teams)) | Use subagents or dynamic workflows for unattended runs; TaskCompleted/TeammateIdle gate hooks if teams are used interactively |
| **Bad measurement** | Harness bugs (template echoes counted as catches, diff never inlined) found only by reading outputs ([Superpowers 6](https://blog.fsck.com/2026/06/15/Superpowers-6/)); Vercel warns results are setup-specific | Eval in isolated sandboxes, compare on/off in fresh sessions ([Skills docs](https://code.claude.com/docs/en/skills)), inspect transcripts manually |

### Inferences
- Applied to the user's harness:
  - Running "the same checker at 4 hook points" is the officially endorsed pattern for must-happen enforcement.
  - Make sure the checker returns concise output (exit 2 with feedback) so it doesn't add token load.
  - Consider gating subagent completion (SubagentStop/TaskCompleted) on the checker as well as the orchestrator's Stop.
- Per-stack skills should move to `paths`-scoped rules or skills, not description matching. Tech-debt logging and test-strategy procedures can remain skills, but should be explicitly invoked by the task-loop skill or preloaded into implementer subagents via `skills:`.
- Add telemetry: `/skill-doctor` plus OTel skill events. Add a CI eval suite with should-trigger / should-not-trigger prompts and on/off comparisons, so skill sprawl and silent non-use are caught as the set grows.
- For asynchronous escalation, encode explicit triggers in the contract or plan file and route escalations through an MCP connector (issue comment or chat): for example, contract criteria unmet after N evaluator rounds, a checker failing K times, or scope ambiguity detected by the reviewer's "communication bridge." No public reference implementation was found (see §4 gaps).

### Gaps
- No quantitative study of instruction-conflict rates or of how the CLAUDE.md size → adherence curve behaves was found; Anthropic states it qualitatively.
- No measurement was found of how often Claude Code's compaction re-attach budget actually drops skill content in long autonomous runs.
- Hook event semantics for SubagentStop in headless/SDK mode were not verified in this session.
