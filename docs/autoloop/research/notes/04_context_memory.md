# Context Engineering & Memory Design for Long-Running, Unattended Coding Agent Loops (as of 2026-12-12)

Evidence labels used throughout:
- **[M]** = measured in an independent/academic study (still check the setup and whether the result is statistically significant)
- **[VM]** = measured by the vendor in its own evaluation, not independently replicated
- **[VG]** = vendor guidance or a design claim with no published numbers
- **[P]** = practitioner experience report or anecdote
- **[R]** = recalled from prior knowledge of the source; not re-fetched in this session. Verify before quoting exact numbers.

---

## Q1. Context-engineering principles: context rot, the "dumb zone", utilization thresholds, frequent intentional compaction. Which are backed by data?

### Takeaway
That performance gets worse as input gets longer is **measured** (Chroma tested 18 models in July 2025), but only on synthetic retrieval and QA tasks, not coding agents. The specific thresholds ("dumb zone" beyond roughly 40% of the window or about 75k–100k tokens; "keep utilization at 40–60%") are **practitioner heuristics** with no controlled coding-agent data behind them. Anthropic's principles are design guidance, partly supported by its own evals: the smallest high-signal context, just-in-time retrieval, compaction, notes outside the context, and subagents that return short summaries.

### Cited Findings
**Anthropic principles (Sep 29, 2025) [VG]**
- Defines context engineering as finding the "smallest possible set of high-signal tokens" that maximizes the chance of the desired outcome. It covers everything in the window, not just the instructions. — [Anthropic, Effective context engineering for AI agents (2025-09-29)](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- Treats context as a finite "attention budget": recall declines as context grows ("context rot"), and every token attends to every other token (n² pairwise relationships). — [Anthropic (2025-09-29)](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- System prompts should sit at the "right altitude", neither brittle hard-coded logic nor vague. **Start minimal, then add instructions based on observed failure modes.** Keep tool sets minimal and unambiguous; overlapping tools are a common failure. Use a few diverse canonical examples rather than long lists of edge-case rules. — [Anthropic (2025-09-29)](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- Hybrid retrieval: Claude Code loads CLAUDE.md up front and fetches files just in time with glob/grep. Runtime exploration is slower and wastes context without good tools. "Do the simplest thing that works." — [Anthropic (2025-09-29)](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- Three long-horizon techniques:
  1. **Compaction:** summarize a near-full window and restart from the summary. Tune for recall first, then precision. "Tool result clearing" is the lightest-touch form.
  2. **Structured note-taking:** e.g., a NOTES.md the agent re-reads. In the Pokémon example, the agent tracked progress across thousands of game steps.
  3. **Sub-agents:** they work in clean contexts and return condensed summaries, "often 1,000–2,000 tokens".
  — [Anthropic (2025-09-29)](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)

**Context rot: measured evidence [M]**
- Chroma Technical Report "Context Rot" (Hong, Troynikov, Huber; 2025-07-14) tested 18 models: Claude Opus 4, Sonnet 4, Sonnet 3.7, Sonnet 3.5, Haiku 3.5; o3, GPT-4.1 / mini / nano, GPT-4o, GPT-4 Turbo, GPT-3.5 Turbo; Gemini 2.5 Pro / Flash, 2.0 Flash; Qwen3-235B / 32B / 8B. Every experiment showed performance "grows increasingly unreliable as input length grows". — [Chroma Research (2025-07-14)](https://www.trychroma.com/research/context-rot)
  - Degradation is faster when the needle and the question are less semantically similar.
  - One distractor already hurts, and four compound the effect.
  - Surprisingly, "structural coherence consistently hurts model performance": shuffled haystacks beat coherent ones.
  - On LongMemEval, **all models scored significantly higher with focused ~300-token prompts than with full ~113k-token prompts**. — [Chroma (2025-07-14)](https://www.trychroma.com/research/context-rot)
  - Model families fail differently. Claude models abstain most and hallucinate least; Opus 4 and Sonnet 4 are especially conservative. GPT models hallucinate most when distractors are present. Conclusion: "what matters more is how that information is presented". — [Chroma (2025-07-14)](https://www.trychroma.com/research/context-rot)
  - Caveat: these are synthetic retrieval, QA and replication tasks, not multi-step coding loops.
- **[R]** "Context Length Alone Hurts LLM Performance Despite Perfect Retrieval" (arXiv 2510.05381, Oct 2025) reports a substantial drop (about 13.9%–85% across tasks/models) as input length grows, even when the relevant evidence is perfectly retrieved. — [arXiv 2510.05381](https://arxiv.org/abs/2510.05381) (not re-fetched this session)

**Instruction capacity [M via secondary]**
- HumanLayer cites IFScale (arXiv 2507.11538, Jul 2025):
  - Frontier thinking models follow about 150–200 instructions with reasonable consistency.
  - Smaller models degrade exponentially as instruction count rises; large thinking models degrade linearly.
  - As instruction count grows, models ignore instructions **uniformly**, not only the newest ones.
  - HumanLayer estimates Claude Code's own system prompt at about 50 instructions, "nearly a third" of that budget. It admits the topic "hasn't been investigated in an incredibly rigorous manner".
  — [HumanLayer, Writing a good CLAUDE.md (2025-11-25)](https://www.humanlayer.dev/blog/writing-a-good-claude-md)

**"Dumb zone" and frequent intentional compaction [P]**
- Dex Horthy (HumanLayer) coined "dumb zone" for the region where output quality drops as the window fills. It comes from his AI Engineer Code Summit 2025 talk "No Vibes Allowed". — [AI Engineer Code 2025 talk page](https://ai.engineer/talks/rmvDxxNubIg-context-engineering-for-complex-codebases)
- Secondary write-ups disagree on where the zone starts: about 40% of the window, about 100k tokens "at the time", or about 75k tokens for Claude. — [dev.to "Escaping the Dumbzone" pt 1](https://dev.to/diggidydale/escaping-the-dumbzone-part-1-why-your-ai-gets-stupider-the-more-you-talk-to-it-4d8k); [Code With Andrea](https://codewithandrea.com/articles/keep-coding-agent-smart-zone/); [dev.to summary](https://dev.to/ashwani_arya_291e758bf74d/agentic-development-in-a-nutshell-context-engineering-the-dumb-zone-and-why-your-ai-agents-are-2516). No primary dataset accompanies these numbers.
- HumanLayer defines "frequent intentional compaction" as "designing your ENTIRE WORKFLOW around context management", keeping utilization at **40%–60%** depending on problem complexity. — [HumanLayer ace-fca.md (Aug 2025; references a YC talk on Aug 20)](https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md)
  - What fills context: file searches, understanding code flow, applying edits, test/build logs, and large JSON tool outputs.
  - Research → Plan → Implement: each phase writes an artifact (research doc, plan file). After each verified implementation phase, status is compacted back into the plan file.
  - "Subagents are about context control."
- HumanLayer argues review effort belongs upstream: "a bad line of a plan could lead to hundreds of bad lines of code", and a research error can produce thousands. — [HumanLayer ace-fca.md](https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md)
- "Context-efficient backpressure": swallow test/build/lint output when a stage passes and show only failures, to keep the window small. — [HumanLayer blog, Context-Efficient Backpressure](https://humanlayer.dev/blog/context-efficient-backpressure) (seen in search snippet only)
- HumanLayer later evolved RPI into a multi-stage workflow ("CRISPY"). Details not verified. — [ZenML LLMOps DB entry](https://zenml.io/llmops-database/evolution-from-rpi-to-crispy-multi-stage-workflow-for-production-coding-agents)

**"Context anxiety", a model behavior tied to window fill [VG/P]**
- Anthropic (Mar 24, 2026): models may "begin wrapping up work prematurely as they approach what they believe is their context limit".
  - Sonnet 4.5 showed this strongly enough that compaction alone was insufficient.
  - "Opus 4.5 largely removed that behavior on its own." — [Anthropic, Harness design for long-running application development (2026-03-24)](https://www.anthropic.com/engineering/harness-design-long-running-apps)

**Other practitioner principles [R]**
- Manus (Jul 2025):
  - KV-cache hit rate is the single most important production metric, so keep the prompt prefix stable and append-only.
  - Use the file system as unlimited, restorable external context.
  - "Recite" goals by rewriting a todo.md so they stay in recent attention.
  - Leave failed actions and errors in context so the model can adapt.
  — [Manus, Context Engineering for AI Agents: Lessons from Building Manus](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus) (not re-fetched)

### Inferences
- The direction is supported by data (longer, noisier context means worse and less predictable output). The thresholds (40%, 60%, 75k, 100k) are rules of thumb that depend on the model. An unattended loop should make the threshold a tunable parameter and, where possible, calibrate it with its own evals rather than hard-code 40%.
- Chroma's distractor and coherence results suggest that *similar-but-irrelevant* content does the most damage: stale plans, old logs, near-duplicate files. That argues for pruning stale artifacts, not just limiting raw token count.
- Upstream errors compound. In an unattended loop the plan/research artifact should pass machine-checkable gates (acceptance criteria, contract) before implementation, because no human will catch a bad plan.
- Filtering output (show only failures) is a cheap, deterministic budget control that hooks can enforce. It does not depend on model judgment.
- Claude's abstention bias (Chroma) and context anxiety (Anthropic) both mean degradation can look like *premature stopping or "done" claims* rather than wrong code. Completion claims need external verification.

### Gaps
- I found no controlled study measuring coding-agent task success as a function of context utilization % for current Claude models (Opus 4.5/4.6+, 1M-token windows). The "dumb zone" thresholds are unvalidated.
- I did not fetch the original "No Vibes Allowed" talk transcript, so the exact numbers Horthy stated are unconfirmed.
- I found no public data on whether newer models (2026) have moved the degradation curve. Chroma tested Claude 4-era models.

---

## Q2. External state and memory patterns for multi-session loops: what works, what decays or bloats?

### Takeaway
The best-documented pattern (Anthropic, Nov 2025) is **structured, machine-checkable state**, read in a fixed session-start routine:
- a JSON feature list with pass/fail flags the agent may only flip,
- an append-only progress log,
- descriptive git commits.

Repository context files (AGENTS.md/CLAUDE.md) have a **small or negative measured effect and +20% cost when LLM-generated**. Minimal human-written files are marginally better. Free-form markdown plans sprawl and decay (Yegge counted 605 plan files), which motivated graph/issue-tracker memory (Beads). Always-loaded memory files are hard-capped (MEMORY.md: 200 lines / 25 KB), so they need active curation.

### Cited Findings
**Anthropic long-running harness (Nov 26, 2025) [VG/P]**
- Observed failure modes: "one-shotting" the app and running out of context mid-feature; leaving half-built, undocumented state; a later session seeing progress and declaring the project done; marking features done without end-to-end testing. — [Anthropic, Effective harnesses for long-running agents (2025-11-26, Justin Young)](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- An initializer agent runs once to create:
  - `init.sh` to start the dev server,
  - a `claude-progress.txt` activity log,
  - an initial git commit,
  - a feature list of **200+ features, all initially failing** (claude.ai-clone example). — [Anthropic (2025-11-26)](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- The feature list is **JSON, not Markdown**, because the model is "less likely to inappropriately change or overwrite JSON files compared to Markdown files". Coding agents may only change the `passes` field, and it is "unacceptable to remove or edit tests". — [Anthropic (2025-11-26)](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- Git plus the progress log serve as memory: descriptive commits let the agent revert bad changes and recover working states. Each session works on **one feature at a time**. — [Anthropic (2025-11-26)](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- Session-start routine:
  1. `pwd`
  2. read the git log and the progress file
  3. read the feature list and pick the highest-priority failing feature
  4. run `init.sh` and a basic end-to-end test **to catch bugs left by earlier sessions** before starting new work. — [Anthropic (2025-11-26)](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- Telling the agent to test "as a human user would" via browser automation (Puppeteer MCP) "significantly improved" results. It could not see browser-native alert modals, so features that relied on them were buggier. — [Anthropic (2025-11-26)](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- Later harness (Mar 2026): agents communicated **through files**, where one agent writes and another reads and replies in the same or a new file. Git handled versioning. "Sprint contracts" were negotiated in files; sprint 3 alone had 27 criteria. — [Anthropic, Harness design (2026-03-24)](https://www.anthropic.com/engineering/harness-design-long-running-apps)

**Repository context files: measured [M]**
- "Evaluating AGENTS.md: Are Repository-Level Context Files Helpful for Coding Agents?" (Gloaguen, Mündler, Müller, Raychev, Vechev; arXiv 2602.11988, submitted 2026-02-12; ICLR 2026). — [arXiv 2602.11988](https://arxiv.org/abs/2602.11988); [ICLR 2026 page](https://iclr.cc/virtual/2026/10018749)
  - Benchmarks: SWE-bench Lite (300 tasks, 11 repos, no developer context files) and a new benchmark of 138 instances from 12 repos that already have developer-committed context files. v3 calls it "CTXbench"; search summaries of v1 call it "AGENTbench", a naming conflict between versions.
  - LLM-generated vs. no file: about −0.5 pts (SWE-bench) and −2 pts (CTXbench). Neither is significant (p=0.87, p=0.37).
  - Developer-written vs. none: +2.4 pts (p=0.21, n.s.).
  - Developer-written vs. LLM-generated: about +7 pts (p=0.038, significant).
  — [arXiv 2602.11988 v3 HTML](https://arxiv.org/html/2602.11988)
  - **Claude Code + Sonnet 4.5 on CTXbench: 73.2% (no file) vs. 65.2% (LLM-generated) vs. 70.3% (developer-written).** Claude Code was the only agent where developer files did not beat no file. — [arXiv 2602.11988 v3](https://arxiv.org/html/2602.11988)
  - Cost: LLM-generated files add about +2.45 / +3.92 steps and **+20% / +23% cost** (SWE-bench / CTXbench, significant). Developer files add about +3.34 steps and up to +19% cost. Reasoning tokens rose 2–22% depending on model. — [arXiv 2602.11988 v3](https://arxiv.org/html/2602.11988)
  - Agents **do follow** context-file instructions. `uv` was used about 1.6× per instance when mentioned vs. <0.01 when not; repo-specific tools about 2.5× vs. <0.05. Files led to more testing, searching and quality checks, but **did not help agents reach the relevant files faster**. — [arXiv 2602.11988 v3](https://arxiv.org/html/2602.11988)
  - Repository overviews did not help when documentation existed. With all docs removed, LLM-generated files improved results by about +2.7 pts and beat developer files.
  - Removing the testing section cut cost significantly with no accuracy change. Removing the tooling section cut cost on SWE-bench.
  - File length had no clear effect, and stronger generator models did not produce better files.
  - Recommendation: omit LLM-generated files for now; human files should hold only what is not already in the README (conventions, non-functional requirements). — [arXiv 2602.11988 v3](https://arxiv.org/html/2602.11988)
  - Version note: the v1 abstract said context files "tend to reduce" success; later versions soften this to "no measurable improvement" with the same cost increase. — [arXiv 2602.11988 abs](https://arxiv.org/abs/2602.11988); [ICLR page](https://iclr.cc/virtual/2026/10018749)

**CLAUDE.md size and content [VG/P]**
- Official Claude Code docs:
  - Two memory systems are loaded every session: CLAUDE.md files and **auto memory**. Auto memory's MEMORY.md loads only the **first 200 lines or 25 KB**.
  - Docs recommend keeping each CLAUDE.md **under 200 lines**.
  - Claude treats memory as context, "not enforced configuration".
  - Auto memory can be disabled via `autoMemoryEnabled` or `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`. — [Claude Code docs: memory](https://code.claude.com/docs/en/memory); [Claude Code docs: claude-md](https://code.claude.com/docs/en/claude-md)
- A GitHub issue complains that the 200-line truncation was undocumented and silent. Third-party guides disagree on whether a warning is shown. — [anthropics/claude-code#25006](https://github.com/anthropics/claude-code/issues/25006)
- HumanLayer (Nov 25, 2025) [P]:
  - "Consensus" is that < 300 lines is best; HumanLayer's own root file is under 60 lines.
  - Claude Code wraps CLAUDE.md in a system reminder saying the context "may or may not be relevant to your tasks" (observed via a logging proxy). So Claude may ignore content it judges irrelevant. — [HumanLayer (2025-11-25)](https://www.humanlayer.dev/blog/writing-a-good-claude-md)
  - Use progressive disclosure: an `agent_docs/` folder with self-describing files (`running_tests.md`, `database_schema.md`) listed by one-line descriptions in CLAUDE.md.
  - Prefer `file:line` pointers over pasted snippets, which go stale.
  - "Don't use /init or auto-generate your CLAUDE.md."
  - "Never send an LLM to do a linter's job": run formatters and linters in a Stop hook and feed the errors back. — [HumanLayer (2025-11-25)](https://www.humanlayer.dev/blog/writing-a-good-claude-md)

**Issue tracker / graph as memory: Beads [P]**
- Steve Yegge (Oct 2025) found "six hundred and five markdown plan files in varying stages of decay" in his plans/ folder. He argues agents cannot track the implicit work stack across sibling markdown files. — [Yegge, Introducing Beads (Medium, Oct 2025)](https://steve-yegge.medium.com/introducing-beads-a-coding-agent-memory-system-637d7d92514a)
- Beads is now described as a distributed, dependency-aware graph issue tracker for agents, powered by Dolt; earlier write-ups describe git-backed storage. It includes "semantic memory decay" that summarizes old closed tasks to save context window. — [Beads README](https://raw.githubusercontent.com/steveyegge/beads/main/README.md); [GitHub steveyegge/beads](https://github.com/steveyegge/beads)
- Third-party reports: markdown status files get half-deleted by agents or cause git conflicts with parallel agents, and the next session "starts blind" after compaction. — [Better Stack guide](https://betterstack.com/community/guides/ai/beads-issue-tracker-ai-agents/); [VirtusLab](https://virtuslab.com/blog/ai/beads-give-ai-memory/)

**Claude memory tool + context editing (API) [VM]**
- The memory tool is file-based and client-side: the developer owns the storage backend, and it persists across conversations. Context editing automatically clears stale tool calls and results as limits approach. — [Anthropic, Managing context on the Claude Developer Platform (2025-09-29)](https://www.anthropic.com/news/context-management)
- On an internal agentic-search eval, memory tool + context editing gave **+39%** over baseline, and context editing alone **+29%**. In a separate 100-turn web-search eval, context editing let agents finish workflows that otherwise failed from context exhaustion while **cutting tokens by 84%**. All vendor-reported, with no independent replication found. — [Anthropic (2025-09-29)](https://www.anthropic.com/news/context-management); [Towards AI critique](https://pub.towardsai.net/what-context-editing-actually-clears-and-what-it-costs-53f580a7e62e)
- In Managed Agents, compaction saves a summary of the window and the memory tool writes context to files. Compacted messages are recoverable only if they are stored. — [Anthropic, Scaling Managed Agents](https://anthropic.com/engineering/managed-agents) (search snippet only)

### Inferences
- **What works (best-supported):**
  - state the agent mutates in narrow, schema-constrained ways (JSON flags, tracker status),
  - append-only logs,
  - git commits as an audit trail,
  - a deterministic session-start routine that **re-verifies** the inherited state before new work.

  The user's issue records (cause, reasoning, commit) fit this pattern. Hooks can enforce "only the `passes`/status field may change".
- **What decays or bloats:**
  - free-form markdown plans: they sprawl and agents overwrite them;
  - auto-generated context files: they add cost and no accuracy;
  - always-loaded memory past its cap: it gets silently truncated.
- For a project-agnostic loop, CLAUDE.md should hold only non-inferable conventions and pointers. The AGENTS.md study suggests that tooling and testing sections drive cost, so the loop should verify cost/benefit with its own evals.
- The finding that Claude Code + Sonnet 4.5 scored *best with no file* suggests Claude Code's built-in exploration is already strong. Extra always-on context should be justified case by case.

### Gaps
- I found no controlled study comparing multi-session success **with vs. without** a progress file or feature list. Anthropic's harness evidence is qualitative.
- Beads has no published quantitative evaluation that I found.
- I found no measurements of Claude Code auto memory's effect on task success.
- The AGENTS.md study covers single-issue tasks, not multi-session loops where context files may matter more.

---

## Q3. Session handoff: compaction vs. restart with a written handoff; subagents as context firewalls; resuming after long human waits

### Takeaway
Anthropic's own position changed with each model:
- **Nov 2025:** "compaction isn't sufficient", so it used an initializer agent plus a progress file and git.
- **Sonnet 4.5:** context *resets* with structured handoffs were essential because of context anxiety.
- **Opus 4.5 (Mar 2026):** one continuous session with SDK auto-compaction was enough.

A robust loop should therefore support both paths and pick per model. Subagents as context firewalls are consistently recommended, returning roughly 1–2k-token summaries. No source directly covers resuming after hours-long human waits. The session-start re-verification routine is the closest guidance.

### Cited Findings
- Nov 2025: "compaction isn't sufficient" on its own, because it does not always pass clear instructions to the next agent. Remedy: initializer agent + progress file + git + feature list. — [Anthropic (2025-11-26)](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- Mar 2026 definitions:
  - a **reset** means "clearing the context window entirely and starting a fresh agent" with a structured handoff;
  - **compaction** summarizes in place, which preserves continuity but gives no clean slate, so context anxiety can persist.
  - Resets add orchestration complexity, token overhead and latency. — [Anthropic, Harness design (2026-03-24, Prithvi Rajasekaran)](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- Sonnet 4.5: compaction alone was insufficient and resets became essential. Opus 4.5 "largely removed that behavior", so the full-stack harness dropped resets and ran as **one continuous session with SDK automatic compaction**. The post does not say whether Opus 4.6 needs resets. — [Anthropic (2026-03-24)](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- With Opus 4.6 the harness was simplified: sprints were removed, the evaluator moved to a single pass at the end, and the planner was kept because the generator under-scoped without it. Principles:
  - "every component in a harness encodes an assumption about what the model can't do on its own";
  - an evaluator is worth its cost only "when the task sits beyond what the current model does reliably solo". — [Anthropic (2026-03-24)](https://www.anthropic.com/engineering/harness-design-long-running-apps); [InfoQ coverage (Apr 2026)](https://www.infoq.com/news/2026/04/anthropic-three-agent-harness-ai)
- Subagents as firewalls: specialized sub-agents explore in clean windows and return 1,000–2,000-token summaries. — [Anthropic (2025-09-29)](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents). "Subagents are about context control": find, search and summarize without cluttering the parent window. — [HumanLayer ace-fca.md](https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md)
- Intentional compaction as a handoff: after each verified phase, current status is written back into the plan file, so a fresh session starts from a reviewed artifact rather than an opaque auto-summary. — [HumanLayer ace-fca.md](https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md)
- **[R]** Anthropic multi-agent research system (Jun 2025): the multi-agent setup (Opus 4 lead + Sonnet 4 subagents) beat single-agent Opus 4 by 90.2% on an internal research eval. It used about 15× the tokens of chat, and token usage explained about 80% of performance variance on BrowseComp. — [Anthropic, How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) (not re-fetched)
- **[R]** Counterpoint, Cognition "Don't Build Multi-Agents" (Jun 2025): subagents lacking the full context make conflicting implicit decisions. Share full traces, or keep writes single-threaded. — [Cognition](https://cognition.ai/blog/dont-build-multi-agents) (not re-fetched)
- **[R]** Prompt-cache lifetime is 5 minutes by default, with a 1-hour option. After an hours-long wait the cache is cold, so resuming a long transcript re-bills its full input. — [Anthropic prompt caching docs](https://docs.claude.com/en/docs/build-with-claude/prompt-caching) (not re-fetched)

### Inferences
- **Resuming after long human waits:** when the answer arrives, starting a *fresh* session from a written handoff is likely better than resuming the old transcript. Reasons:
  - the cache has expired anyway, so continuity has no cost advantage;
  - it works regardless of whether the model suffers context anxiety;
  - the handoff is reviewable;
  - the human answer can be stored in the durable record (issue/tracker) rather than in chat.

  Keep the full transcript stored for forensic recovery; Managed Agents notes that compacted content is recoverable only if stored.
- On resume, always run Anthropic's re-verification routine first (git log, progress, baseline tests). The world may have changed during the wait (other merges, CI changes).
- Write handoffs to a fixed schema: goal, acceptance criteria, done/remaining, decisions with reasons, open questions, last verified commit. This is safer than free prose.
- Keep write operations single-threaded (orchestrator or one implementer) and use subagents mostly for read-heavy exploration and review. This reconciles Anthropic's subagent advice with Cognition's warning.

### Gaps
- I found no measured comparison of success rates for compaction vs. reset vs. a written-handoff restart on coding tasks.
- I found no public data on context anxiety in models after Opus 4.6.
- No source specifically addressed pausing for human input for hours or days and resuming. Recommendations above are inferences.

---

## Q4. Self-improving loops: ACE and "evolving playbooks", auto-generated rules, skills and lessons. Do they help or hurt, and how is bloat or drift prevented?

### Takeaway
Evidence is **split by how the learning is gated**. ACE (ICLR 2026) improves agent benchmarks (+10.6% AppWorld, +8.6% finance) by using *incremental, curated delta updates* fed by execution feedback, which avoids "brevity bias" and "context collapse". But *cold-start, self-authored* procedural knowledge does not help:
- SkillsBench: self-generated skills −1.3 pp on average vs. +16.2 pp for curated skills;
- the AGENTS.md study: LLM-generated context files bring no gain and +20% cost.

Learning helps when it is grounded in observed outcomes, curated and deduplicated; it hurts or wastes tokens when it is unverified prose loaded every session.

### Cited Findings
**ACE, Agentic Context Engineering [M, academic]**
- Zhang et al. (Stanford / SambaNova / UC Berkeley authors incl. James Zou, Kunle Olukotun); arXiv 2510.04618, v1 2025-10-06, v3 2026-03-29; ICLR 2026. — [arXiv 2510.04618](https://arxiv.org/abs/2510.04618)
- Contexts are "evolving playbooks" that accumulate, refine and organize strategies through generation → reflection → curation, with **structured, incremental updates** to preserve detail. Applied offline (system prompts) and online (agent memory). — [arXiv 2510.04618](https://arxiv.org/abs/2510.04618)
- Two named failure modes of earlier self-improving prompts:
  - **brevity bias**: dropping domain insights in favor of concise summaries;
  - **context collapse**: "iterative rewriting erodes details over time". — [arXiv 2510.04618](https://arxiv.org/abs/2510.04618)
- Results:
  - +10.6% on agent tasks (AppWorld) and +8.6% on finance;
  - matches the top production agent on the AppWorld leaderboard average and beats it on test-challenge, using a smaller open-source model;
  - works **without labeled supervision** by using natural execution feedback;
  - "significantly" lower adaptation latency and rollout cost. — [arXiv 2510.04618](https://arxiv.org/abs/2510.04618)
- **[R]** Full-paper details:
  - The Curator merges small "delta" bullets with helpful/harmful counters, not whole rewrites.
  - "Grow-and-refine" deduplicates with semantic embeddings.
  - Context-collapse example: a context of about 18k tokens (accuracy about 66.7%) collapsed to about 122 tokens in one rewrite step, dropping accuracy to about 57.1%, below the no-context baseline of about 63.7%.
  - Reported about 86.9% lower adaptation latency.
  - The paper notes performance can degrade when reliable feedback signals are absent. — [arXiv 2510.04618](https://arxiv.org/abs/2510.04618) (full text not fetched this session; verify figures)

**Self-generated vs. curated skills [M, single non-peer-reviewed benchmark]**
- SkillsBench (arXiv 2602.12670, Feb 2026): 86 tasks across 11 domains, 7 agent-model configurations, 7,308 trajectories. Each task runs with no skills, curated skills, and self-generated skills. — [arXiv 2602.12670](https://arxiv.org/abs/2602.12670); [HF papers](https://huggingface.co/papers/2602.12670)
  - Curated skills: **+16.2 pp** average pass rate, but only **+4.5 pp in Software Engineering** (vs. +51.9 pp in Healthcare), and **16 of 84 tasks got worse**.
  - Self-generated skills: **no benefit on average** (about −1.3 pp). "Models cannot reliably author the procedural knowledge they benefit from consuming." — [arXiv 2602.12670](https://arxiv.org/html/2602.12670v1)
  - A later survey notes these numbers come mainly from this single non-peer-reviewed benchmark. — [SoK: Agentic Skills (arXiv 2602.20867)](https://arxiv.org/pdf/2602.20867)
- SkillEvolBench (arXiv 2605.24117, May 2026) points out that SkillsBench's self-generation was *cold-start* (skills written before attempting the task or seeing verifier feedback). It finds agents often use **episodic traces more effectively than the distilled skills derived from them**. — [arXiv 2605.24117](https://arxiv.org/html/2605.24117) (search snippet; not fetched)
- AGENTS.md study: stronger models did not write better context files, and the generation prompt (Codex vs. Claude Code style) made no consistent difference. — [arXiv 2602.11988 v3](https://arxiv.org/html/2602.11988)

**Practitioner rule loops and bloat controls**
- Anthropic endorses adding instructions *in response to observed failure modes*, starting from a minimal prompt. — [Anthropic (2025-09-29)](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) [VG]
- Bloat mechanics:
  - instruction-following degrades past about 150–200 instructions, and models ignore rules *uniformly* as the count grows. — [HumanLayer citing IFScale](https://www.humanlayer.dev/blog/writing-a-good-claude-md)
  - Claude Code silently caps always-loaded auto memory at 200 lines / 25 KB. — [Claude Code docs](https://code.claude.com/docs/en/memory)
- Built-in decay: Beads' "semantic memory decay" summarizes closed tasks. — [Beads README](https://raw.githubusercontent.com/steveyegge/beads/main/README.md) [P]
- Harness pruning: Anthropic *removes* harness components as models improve (sprints, per-sprint QA dropped for Opus 4.6), because each one "encodes an assumption about what the model can't do". — [Anthropic (2026-03-24)](https://www.anthropic.com/engineering/harness-design-long-running-apps) [VG]
- **[R]** Boris Cherny (Claude Code lead, public thread Jan 2026): his team shares one CLAUDE.md checked into git and adds a rule whenever Claude does something wrong, often by tagging @claude on PRs to update it ("compounding engineering"). The rules are human-triggered and reviewed in PRs. — (X/Twitter thread; URL not re-verified this session) [P]

### Inferences
- **Design the learning loop like ACE, not like "append a rule":**
  - capture candidate lessons as small, atomic items with evidence links (issue, commit, failing test);
  - keep helpful/harmful counters;
  - run a separate curator step that deduplicates and merges and **never rewrites the whole file** (avoids context collapse);
  - promote a lesson to always-loaded rules only after it has demonstrably prevented a repeat failure;
  - enforce hard caps;
  - consolidate and expire on a schedule.
- Because self-authored distilled knowledge tests at about zero or negative while episodic traces may be used better (SkillEvolBench), the loop can store *episodic records* (cause / reasoning / commit per issue) and **retrieve them just in time** instead of distilling everything into always-loaded CLAUDE.md rules.
- Gate promotions into CLAUDE.md or skills with a human-approved PR or an eval regression check. Unsupervised promotion is the configuration the data says does not help.
- Prefer turning repeat failures into **deterministic checks** (lint rules, tests, hooks) rather than prose rules. Checks don't consume instruction budget and can't be ignored. This follows HumanLayer's "never send an LLM to do a linter's job".
- SkillsBench's +4.5 pp in software engineering (vs. large gains in niche domains) suggests skills add most for knowledge the model lacks, and least for general coding practice it already knows.

### Gaps
- I found no long-horizon (months) study of auto-accumulated rules in real coding repos measuring contradiction rates, drift or eventual harm.
- I did not verify ACE's full-text figures (context-collapse example, latency) this session.
- I found no public measured evaluation of Claude Code auto memory or of "lessons.md" practices.

---

## Q5. Concrete numbers: token budgets, success-rate changes, cost effects

### Takeaway
Hard numbers exist mainly from **vendor evals** (memory tool/context editing; harness cost runs) and **two to three academic studies** (Chroma, AGENTS.md, SkillsBench, ACE). Budget thresholds for coding agents (40–60% utilization, <60 / <200 / <300 lines) are **heuristics**.

### Cited Findings
**Budgets and sizes (heuristic / guidance)**
- Keep context utilization at 40–60%. — [HumanLayer ace-fca.md](https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md) [P]
- "Dumb zone" starts around 40%, ~75k or ~100k tokens; sources disagree. — [Code With Andrea](https://codewithandrea.com/articles/keep-coding-agent-smart-zone/); [dev.to](https://dev.to/diggidydale/escaping-the-dumbzone-part-1-why-your-ai-gets-stupider-the-more-you-talk-to-it-4d8k) [P, secondary]
- Subagent return summaries ≈1,000–2,000 tokens. — [Anthropic (2025-09-29)](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) [VG]
- CLAUDE.md line counts:
  - under 200 lines per file (official docs);
  - <300 lines "consensus", <60 lines at HumanLayer. — [Claude Code docs](https://code.claude.com/docs/en/memory); [HumanLayer](https://www.humanlayer.dev/blog/writing-a-good-claude-md)
- Auto memory MEMORY.md loads the first 200 lines / 25 KB. — [Claude Code docs](https://code.claude.com/docs/en/memory) [VG]
- About 150–200 instructions can be followed reliably; the Claude Code system prompt uses about 50. — [HumanLayer citing IFScale](https://www.humanlayer.dev/blog/writing-a-good-claude-md) [M via secondary / P]
- Feature list: 200+ features, all initially failing. — [Anthropic (2025-11-26)](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)

**Success-rate effects**
- Chroma: all 18 models scored significantly better on focused ~300-token prompts vs. full ~113k-token prompts on LongMemEval. — [Chroma (2025-07-14)](https://www.trychroma.com/research/context-rot) [M]
- AGENTS.md study:
  - LLM-generated files: −0.5 / −2 pts (n.s.);
  - developer-written files: +2.4 pts (n.s.);
  - developer vs. LLM-generated: +7 pts (p=0.038);
  - Claude Code / Sonnet 4.5: 73.2% none vs. 65.2% LLM-generated vs. 70.3% developer-written. — [arXiv 2602.11988](https://arxiv.org/html/2602.11988) [M]
- Memory tool + context editing: +39%; context editing alone: +29% (internal agentic-search eval). — [Anthropic (2025-09-29)](https://www.anthropic.com/news/context-management) [VM]
- ACE: +10.6% (AppWorld), +8.6% (finance). — [arXiv 2510.04618](https://arxiv.org/abs/2510.04618) [M]
- SkillsBench: curated +16.2 pp (SWE +4.5 pp; 16/84 tasks negative); self-generated about −1.3 pp. — [arXiv 2602.12670](https://arxiv.org/abs/2602.12670) [M, non-peer-reviewed]
- **[R]** Multi-agent research system: +90.2% vs. single-agent Opus 4. — [Anthropic (Jun 2025)](https://www.anthropic.com/engineering/multi-agent-research-system) [VM]

**Cost and token effects**
- Context editing: −84% tokens on a 100-turn web-search eval. — [Anthropic (2025-09-29)](https://www.anthropic.com/news/context-management) [VM]
- Context files: LLM-generated +20% / +23% cost and +2.45 / +3.92 steps; developer-written up to +19% cost and +3.34 steps. Removing the testing section cut cost with no accuracy change. — [arXiv 2602.11988](https://arxiv.org/html/2602.11988) [M]
- Anthropic's three-agent harness:
  - Retro game maker (Opus 4.5): solo 20 min / $9 vs. full harness 6 h / $200 (>20× cost; 16 features across 10 sprints).
  - DAW (Opus 4.6, simplified harness): 3 h 50 min / $124.70 total. Build round 1: 2 h 7 min / $71.08. QA rounds: about $3–4 each. Planner: $0.46. — [Anthropic (2026-03-24)](https://www.anthropic.com/engineering/harness-design-long-running-apps) [VM]. No success rates or token counts were reported.
- HumanLayer:
  - about 35k LOC in about 7 hours (cancellation + WASM on the 300k-LOC BAML Rust codebase), vs. an estimated 3–5 senior-engineer days per feature;
  - about $12k/month on Opus for 3 people;
  - a failed 7-hour attempt (parquet-java Hadoop removal) because the research was too shallow. — [HumanLayer ace-fca.md](https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md) [P]
- **[R]** Multi-agent systems use about 15× the tokens of chat; token usage explained about 80% of BrowseComp variance. — [Anthropic (Jun 2025)](https://www.anthropic.com/engineering/multi-agent-research-system) [VM]

### Inferences
- The largest documented cost lever in multi-session loops is **harness structure**: a full planner/generator/evaluator costs >20× a solo run. Anthropic's own data shows that cost falls as components are removed for stronger models. Budget per issue should be explicit and tied to task difficulty.
- Always-loaded context has a measurable recurring tax (+~20% cost per run in the AGENTS.md study) that compounds across every session of a long loop. Prune what agents can infer.
- Treat vendor percentages (39%, 84%) as upper-bound indications from favorable evals, not expected gains on coding loops.

### Gaps
- I found no independent measurements of tokens per session, compaction frequency, or success-vs-context-fill curves for Claude Code in headless (`claude -p` / Agent SDK) unattended loops.
- I found no public cost/benefit data on resets vs. compaction (token overhead of resets was stated qualitatively only).
- No 2026 independent replication of Anthropic's memory tool or context-editing gains was found.
