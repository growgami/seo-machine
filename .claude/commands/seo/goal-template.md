---
name: SEO Goal Template
description: Reusable /goal template for one-off SEO tasks. A goal is a finish-line, not a schedule — the agent works until a judge confirms the line is crossed, and "done" must be provable by evidence pasted into the chat. Copy this file, fill the blanks, run.
triggers:
  - "/goal-template"
  - "new seo goal"
  - "set an SEO goal"
  - "define a goal"
---

## What a goal is (and how it differs from a loop)

A **loop** runs on a schedule and does one small change per round, forever (until its cap). A **goal** is a **finish-line**: you describe what "done" looks like, and the agent works — escalating as needed — until a judge confirms the line is crossed. There is no cadence; there is an end state.

The single most important rule: **the judge only sees the conversation.** So every "done" condition must be **provable by evidence pasted into the chat**. Not "done when the page ranks" — the judge can't see rankings. Instead "done when the live URL is pasted AND a fresh WebFetch of it, pasted here, shows the target answer in the first 200 words." If you can't paste proof, you're not done.

Every goal ends the same way: **paste the proof; if you can't, paste the failures and stop.**

## Copy-and-fill template

```
GOAL: <one sentence — the finish line, e.g. "Ship the answer page that owns
       'best crypto growth agency' on growgami.com">

CONTEXT:
- Site: growgami.com (crypto/web3/fintech growth marketing agency)
- Why this matters: <one line>
- Relevant files/state: <paths, e.g. seo-loops/state/answer-engine-gap.md>

DONE WHEN (every condition PROVABLE by pasted evidence — no invisible criteria):
1. <e.g. The draft page content is pasted in the chat in full.>
2. <e.g. A `node --check`/lint/build command output is pasted showing PASS.>
3. <e.g. The published URL is pasted AND a fresh WebFetch of it, pasted here,
        shows the 2-sentence answer in the first 200 words.>
4. <e.g. The state file diff is pasted showing the gap marked closed.>

NOT DONE / STOP-AND-REPORT IF:
- A condition needs a human decision (positioning, a claim needing compliance
  sign-off, a deploy only a human can authorise).
- A required tool/credential is unreachable (paste the exact error).
- After <N> attempts the evidence still fails (paste the failing output).

COLOR: <green | yellow | red>
  - green: only reads + writes its own scratch/state files → may finish alone.
  - yellow: drafts something a human ships (page, PR, reply) → finish = draft +
            proof it's ready; a human does the actual ship.
  - red: money / production / outbound / customer-facing → NEVER finishes alone;
         stop at the boundary and hand to a human with the evidence.

BUDGET / ROUTING:
- Do routine work with the CHEAP model.
- Escalate to the FLAGSHIP model ONLY where the cheap model failed, and say so.
- HARD CAP: <N> escalations / <N> total attempts. On cap, stop and paste the
  latest failing evidence — do not keep grinding.

ENDING (mandatory, every run):
- If DONE: paste ALL the proof for every "done" condition, in one block.
- If NOT DONE: paste the specific failures + which condition is unmet, and STOP.
  Never claim done without pasted proof.
```

## Worked example (filled)

```
GOAL: Close the top answer-engine gap: growgami.com must directly answer
      "how do I get my project cited in AI answers?"

CONTEXT:
- Site: growgami.com
- Why: buyers ask this in ChatGPT; a competitor currently wins the citation.
- Relevant state: seo-loops/state/answer-engine-gap.md

DONE WHEN:
1. Full draft page content pasted here (title, slug, 2-sentence answer, sections).
2. WebSearch output pasted showing the exact question and the current winner.
3. State file diff pasted: the gap moved from "queued" to "draft ready for review".

NOT DONE / STOP IF:
- The answer needs a claim about client results that needs sign-off (hand to human).
- WebSearch is unreachable (paste the error).
- After 3 draft attempts review still fails (paste the reviewer notes).

COLOR: yellow — drafts a page; a human publishes.

BUDGET / ROUTING:
- Cheap model drafts + self-reviews. Flagship only if the cheap draft fails review.
- HARD CAP: 3 draft attempts. On cap, paste the failing draft + notes and stop.

ENDING:
- DONE → paste draft + WebSearch proof + state diff together.
- NOT DONE → paste which condition failed and stop.
```
