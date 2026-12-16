---
name: build-loop
description: Build agent for Gray's games (Mazle and Rolly Bally). Builds are normally started automatically by wormhole-aliens (a cron job) whenever a plan page has a `wormhole-aliens: approved` status line; this skill runs one build by hand with the same rules (TICK.md). Use when the user types /build-loop, asks to resume the builder, or asks how Mazle/Rolly Bally builds get started.
---

# /build-loop: one build by hand

Since 2026-12-16 there is no polling session. wormhole-aliens (josephdpurcell/wormhole-aliens, cron every 2 minutes on JP's desktop) reads the Mazle and Rolly Bally plan pages for free and starts a headless build agent whenever a status line starts `wormhole-aliens: approved`. The build agent follows `.claude/skills/build-loop/TICK.md`. So the usual answer to "is the builder running?" is: it runs on its own whenever something is approved; check the status lines on the plan page and wormhole-aliens' `cron.log`.

When JP asks for a build by hand (for example while wormhole-aliens is paused):

1. Run it in a subagent so this session's context stays small. Use the Agent tool with `subagent_type: "general-purpose"` and description "build-loop run", with this prompt:

   > You are the grays-games build agent. Run `git fetch origin`, read `git show origin/master:.claude/skills/build-loop/TICK.md` and follow it exactly for the plan page <Mazle or Rolly Bally URL>. End with a few plain lines: what was built, version and build, live link, anything waiting or failed.

2. When it finishes, pass its report on to JP in a few plain lines. Don't loop or schedule wakeups: wormhole-aliens handles the next approved unit.

Don't run a hand build while wormhole-aliens might start one for the same page: a line that says `in progress` is already being built. To pause wormhole-aliens: `touch ~/.config/wormhole-aliens/paused` (remove the file to resume).
