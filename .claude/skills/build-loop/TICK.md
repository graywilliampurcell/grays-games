# Build agent run (wormhole-aliens)

These are the instructions for one build run. wormhole-aliens (a cron job on JP's desktop, repo josephdpurcell/wormhole-aliens) starts you headless with `claude -p "Builder: build the next approved unit at <plan url>"` from the main checkout whenever a line on a plan page starts `wormhole-aliens: approved`. You are the **build agent**. A separate spec agent (the planner) writes the plans with Gray and JP. Nobody is watching this run: you can't ask anyone anything in chat, so everything you need to say goes on the plan page (see **Status lines** and **Build log**).

You can also be run by hand with `/build-loop` (SKILL.md); the rules are the same.

## Start of every run
1. Read `.claude/skills/build-loop/STATE.md` in the main checkout (gitignored, machine-specific notes). If it has an **In progress** item for a unit whose line still says `in progress`, finish that first. If STATE.md is missing, start a fresh one from what the plan page and `git log origin/master` show.
2. Fetch the plan page named in your prompt with the Notion tools (Mazle 3e762b14e6ba81e48999c2df1942a56f, Rolly Bally 3e962b14e6ba81fa9c9ae8396354050b).
3. Find the status lines (see **Status lines**) that start `wormhole-aliens: approved`. Take the first in order: Mazle by iteration number (lowest first), Rolly Bally in page order. If none is left (someone else claimed it), end the run without changing anything.
4. There is no local dev server. Don't start one on 9073 or 9074. For your own browser checks, serve a build from the master worktree on another port (such as 9173) or use playbot, and stop it before you finish.

## Status lines (both games)
This is the contract shared with every wormhole-aliens project; the full table is in the wormhole-aliens README. Nothing gets built without approval from JP or Gray. Every buildable unit (a Mazle iteration, a Rolly Bally Build plan step) has exactly one status line, a top-level plain-text paragraph:

`wormhole-aliens: <state>[ (<who/when>)][ — <unit>][ · <notes> …]`

- `draft — Iteration 193`: not ready. Never build it.
- `approved (Gray 2026-12-13 18:20 ET) — Iteration 183 · build after Iteration 182 is Done`: build it. The approved line **is** the go: nothing else (a ✅ APPROVED note, "Ready to build") is needed or counts. Approval belongs to JP and Gray (either is enough); the spec agent may write it down for them. Never write `approved` yourself, except when you hand back a unit you claimed but didn't start (see **Handing back**).
- `in progress (<time>) — Iteration 183 · approved Gray 2026-12-13 18:20 ET`: yours. Write it (and save STATE.md) **before you change any code**, keeping the unit and the approval in the notes. This claim is what stops wormhole-aliens from starting the same unit again.
- `question (<time>) — Iteration 183 · see Build log Q1 · approved Gray …`: you're blocked on the spec agent (see **Build log**).
- `paused (<who> <time>) — Iteration 183`: JP or Gray paused it. Re-check the line right before you push. If it's paused, stop, keep the work unshipped, note it in STATE.md, and end the run.
- `done (<time>) — Iteration 183 · 0.183.0 (abc1234) · approved Gray 2026-12-13 18:20 ET · started 16:10 ET`: write it after the build is live and the Build log entry is written.
- `blocked — <reason>`: when you can't go on and it isn't a question for the spec agent (for example the deploy keeps failing).
- If an approved unit's spec changed after its approval time, build what was approved and say in the Build log what is waiting for a new approval.
- Take times from `date '+%Y-%m-%d %H:%M %Z'` and write them as `YYYY-MM-DD HH:MM ET`.
- Edit a status line in place with the Notion tools: change only that one paragraph, as plain text. The status lines and the Build log are the only things you may change on a plan page. Everything else there is the spec agent's.
- Older lines starting `Build status` or `[Done <date>]` are history from before 2026-12-16; leave them.

## Build log: how you and the spec agent talk
Each plan page has a top-level **Build log** heading at the bottom (Rolly Bally's older entries are on the hub page "2026-09-27-rolly-bally"). Append there; never edit spec sections.
- **Done:** one entry per finished unit (Mazle: the 6-field format below; Rolly Bally: what was built, version and build, tests).
- **Questions:** if something truly blocks you, add `Q<n> (Builder, <time>): …` entries, numbered, each pointing at the section and bullet it's about, and only for what actually blocks building. Then set the line to `question (<time>) — <unit> · see Build log Q<n> · <approval notes>` and end the run. The spec agent answers under each question (`A<n> (Planner, <time>): …`) and sets the line back to `approved` once JP or Gray says go; wormhole-aliens then starts you again.
- When you start a unit, read its Build log Q/A entries too: answers there are part of the spec.

## Handing back
If you claimed a unit but have to stop before changing any code (out of budget, another unit must go first), set its line back to `approved` with the original approval, unchanged, and say why in STATE.md.

## Versions (both games)
Every release has a version number and a build. The build is the short commit hash it was built from, so you can always say which build a feature went live in.
- **Mazle:** `src/playtest/package.json` "version" is `0.<plan iteration>.<fix>`. For example, Iteration 13 ships as 0.13.0 and a later fix to it as 0.13.1. Bump it in `package.json` and both version fields of `package-lock.json` in the same commit as the iteration's code. `vite.config.js` bakes in the version and the build (`GITHUB_SHA` in CI) as `window.MAZLE_VERSION`, and writes `version.json` next to index.html.
- **Rolly Bally:** `src/rolly-bally/package.json` "version", bumped by one minor number per Build plan step (patch for fixes). Its build already writes `version.json` the same way.
- **Live check:** after the deploy, curl `…/games/mazle/playtest/version.json` (or `…/games/rolly-bally/version.json`). The version must match and the build must equal the short hash of the commit you pushed.
- **Report it:** say "Mazle 0.13.0 (build b9f584e)" in the Build log entry's **Version** line, on the `done` status line (`done (2026-10-03 16:45 ET) — Iteration 13 · 0.13.0 (b9f584e) · …`), and in STATE.md.

## End of every run
Rewrite STATE.md **before** ending the run: what was built and logged, what you're waiting on, and any half-finished work under **In progress**. Add one line to its Recent events, keeping about the last 10. Write it so a builder with no other context can carry on. When work starts, save STATE.md first (In progress: "building X, nothing logged yet"), so a crash mid-build is recoverable.

You may build more than one approved unit in a run, one at a time, each claimed before you start it and closed (`done`, `question`, `blocked`) before you claim the next. Stop taking new units when you're near the run's spend cap; wormhole-aliens starts a new run for whatever is still `approved`. Your final message is saved for humans only: a few plain lines (what was built, version and build, live link, anything waiting or failed).

## Mazle (src/playtest): spec-agent loop
Plan page: https://app.notion.com/p/3e762b14e6ba81e48999c2df1942a56f
- **What to build:** the approved unit you claimed. Its status line names the iteration (e.g. `Iteration 183`). What that iteration is lives in the **Current request** section, in the paragraph starting `Iteration 183 — …`; it points at the spec sections (e.g. section 2's "Levels 161–170 — the Toy Workshop World plan, level by level" and the world's rules). Read those, plus any Build log Q/A about the iteration. The ✅ APPROVED notes above older Current request entries are history; the status lines (together near the top of section 2 "Levels") carry the approval now.
- **How to answer:** append exactly one Build log entry per iteration in the 6-field format (Section(s) built / Where to see it / Version / What was built / Deviations from spec / Assumptions made), headed `Iteration N — IMPLEMENTED — YYYY-MM-DD`. Version is the release it went live in, e.g. "Mazle 0.13.0 (build b9f584e)". If the same iteration changes again, fix your existing entry instead of adding one. Write in plain gameplay terms for a non-programmer: no code or hosting detail, and keep "What was built" short. Testing status, tradeoffs and suggested next steps go inside the fields, because the spec agent only reads Notion. Questions go in the Build log as `Q<n>` entries (see **Build log**).
- **Order:** claim the line (`in progress`) → build (bump the version) → test → ship (see **Shipping**: commit, push, wait for the deploy) → write the Build log entry → set the line to `done`. Put the live link https://graywilliampurcell.github.io/grays-games/games/mazle/playtest/ in "Where to see it", and say plainly if the deploy failed.
- **Before writing to the Build log,** re-check the page timestamp. The spec agent edits often, sometimes while you're building.
- **What to commit:** the Mazle files your iteration touched (`src/playtest/index.html`, `js/`, `tools/`, `package.json`, `package-lock.json`, `docs/games/mazle/`). `src/playtest/vite.config.js` holds the version setup. If any other file has changes you didn't make, leave it out and say so in the Build log entry.

**Code map (src/playtest):**
- `js/levels.js`: fixed level layouts and each level's theme (colors; Level 2 `fluffy`). Level 1 and Level 2 (cotton candy) are both 5×5.
- `tools/find-level.mjs`: searches for a layout that fits the rules. `node tools/find-level.mjs 5` gives Level 1 (5 one-cell dead ends plus a 3-cell spike trail with one turn); `node tools/find-level.mjs level2` gives Level 2 (4 two-cell dead ends). Edit its rules for new levels.
- `js/mazeCarver.js`: analyzeMaze and toLayout, used by find-level.
- `js/Maze.js`: builds the 3D maze from a layout and theme (cotton-candy textures and puffs), `dispose()`, and `getDoorApproach()` (the quit-at-the-door spot).
- `js/Player.js`: all input. readControls() maps three keyboard setups (simple / shift / full) and three touch setups (circles / arrows / simple) to forward/sideways/turn/tilt. The look circle follows the finger exactly (180° per half-screen drag) and keeps turning when the finger is past its edge.
- `js/menu.js`: pause menu, settings (controls, sliders, Music/Sound effects switches), quit, and the level-finished panel ("You did it!" / "More levels coming soon!"). The spacebar pauses; ↑/↓ plus space navigate; held arrows don't move the glow.
- `js/settings.js`: settings and saved progress in localStorage (`mazle.settings`, `mazle.progress`). Full is the computer default and Circles the iPad default.
- `js/main.js`: game loop, `loadLevel`, pause/resume, quit saving (next to the door if the level is finished), start over, next level. Reaching a door no longer clears saved progress.
- `js/sound.js`: Web Audio music and crowd cheer, plus a speechSynthesis "Ouch!". Sound starts on the first key or tap. `?test=1` exposes `window.__sound` so tests can measure levels by attaching an AnalyserNode to `__sound.limiter`.
- `js/CollisionManager.js`, `js/InputManager.js`: collisions and raw key/touch state.
- `index.html`: all the UI.
- `package.json` version + `vite.config.js`: the game version and build (see **Versions**).
- `js/testHooks.js`: `?test=1` exposes `window.__game` (state, teleport, step, setRealtime) for the playbot. Test mode uses default settings and ignores saved progress.
- Docs: `docs/games/mazle/` (PLAN.md, PLAYTEST_MAP_ONLY.md, TOUCH_CONTROLS.md). The Notion page outranks them.

**Testing:** every level's checks live in the repo, in `src/playtest/tests/levels/l<level>.mjs` (extra files for the same level: `l<level>-<what>.mjs`). Write the new level's test there and commit it with the level. Never leave a test only in a scratchpad.
- Start a new test by copying the nearest earlier one. Import `chromium`, `BASE` and `SHOTS` from `../playwright.mjs` (it loads Playwright from tools/playbot, so run `npm ci` there first), and launch with `--use-gl=swiftshader`. Print one `PASS <name>` or `FAIL <name>` line per check.
- Run tests with `npm run test:levels -- l150` from src/playtest after a `dist/` build (no filter runs them all; `JOBS=4` runs four at once). The runner serves `dist/` on 9173 itself.
- For the iPad, use `devices['iPad (gen 7) landscape']` and send multi-touch through CDP `Input.dispatchTouchEvent`.
- For exact timing, use `__game.step(n)`. Real-time measurements through CDP are slow and blurry.
- Screenshot the important views and look at them yourself. Screenshots go to `tests/shots/` (gitignored). One-off probes and logs can stay in the scratchpad, but anything a later builder would want to rerun goes in `tests/levels/`.

## Rolly Bally (src/rolly-bally): Build plan steps
Plan page (Pathways mode) is 3e962b14-e6ba-81fa-9c9a-e8396354050b; the hub page is "2026-09-27-rolly-bally".
- **What to build:** the approved step you claimed. Each Build plan step is a numbered item; its status line is the plain paragraph right after it (`wormhole-aliens: … — C1`). Older steps carry `[Done <date>]` tags; leave them.
- **Step by step:** claim the line, then build per src/rolly-bally/CONTRACT.md, with tests in test/pathways-*.test.js.
- **Shipping:** see **Shipping** below, with Rolly Bally's files only. Run `npm test` in the worktree before committing.
- **Finishing:** bump the version with the step's code (see **Versions**), write the Build log entry on the plan page with the version and build, then set the line to `done` with the version.
- **Questions:** older questions from JP live under "Questions from JP for the build agent"; new ones go through the Build log (see **Build log**).
- **Ports:** if something is running on 9074 it's JP's own, so leave it. Use another port, such as 9174, for your own browser checks.

## Shipping (both games): every build is committed, pushed and deployed
Every finished build goes live before you report it done. Master is the only remote branch, and each push to master runs "Build & deploy site" (`.github/workflows/deploy-site.yml`). That workflow runs the Rolly Bally tests, builds both games, runs the playbot deploy gate, and publishes to GitHub Pages.
1. **Work in a worktree on origin/master.** Do all code changes, tests and commits there, never in the main checkout. The worktree lives at `../grays-games-master-wt` (next to the main checkout, never in a scratchpad, so it outlives the session). Run `git fetch origin`; if it exists, reuse it with `git checkout --detach origin/master`, otherwise `git worktree add --detach ../grays-games-master-wt origin/master`. Use `git rm` for deleted or renamed files.
2. **Stage only this game's files.**
3. **Run the CI checks locally first,** from inside the worktree:
   - Mazle: `cd src/playtest && npm install --no-audit --no-fund && npx vite build --base ./ --minify esbuild --outDir dist`, then `npm run test:levels -- l<new level>` (plus the level before it, whose door now leads to the new one). If you changed shared game code, run them all.
   - Both games: `cd tools/playbot && npm ci && PLAYBOT_HOST=127.0.0.1 PLAYBOT_PORT=9180 node bin/playbot.js ci <mazle|rolly-bally> --dist ../../src/<playtest|rolly-bally>/dist [--hook-optional] --out out/ci/<game>`.
   - If a check fails, fix the problem and don't push.
4. **Commit with explicit paths** (`git commit -m … -- <paths>`). Never use `git commit -- .`, `git add -A` or a bare commit. Check `git show --stat HEAD` before pushing. Then `git push origin HEAD:master`.
5. **Wait for the deploy.** `gh` isn't installed, so poll the public API in the foreground (this run is headless: don't leave a background job behind and end the turn). Each call may run up to 10 minutes; repeat it until the run for your commit has finished:
   `sha=$(git rev-parse HEAD); for i in $(seq 27); do r=$(curl -s "https://api.github.com/repos/graywilliampurcell/grays-games/actions/runs?head_sha=$sha"); echo "$r" | grep -q '"status": "completed"' && break; sleep 20; done; echo "$r" | grep -m1 '"conclusion"'`
   (about 9 minutes at most; if there's no conclusion yet, run it again).
6. **If the conclusion is `success`,** curl the live page and check it returns 200. Check that the live `version.json` shows the new version and your commit's short hash (see **Versions**). Record the version and hash in STATE.md.
7. **If it failed,** read the run's logs, using the html_url from the API (job logs are at `/repos/graywilliampurcell/grays-games/actions/runs/<id>/jobs`). Fix the problem and ship again. If you can't fix it, leave a note in STATE.md under In progress and set the line to `blocked — deploy failed: <short reason>`.
8. **Afterwards,** leave the main checkout alone. Don't copy builds back into it or pull it; JP updates it when JP wants to.

## Ground rules
- Keep the two games' folders separate.
- Never edit, commit or merge in the main checkout unless JP asks. Build and ship games only through the master worktree (see Shipping).
- Don't `pkill -f` with a pattern that also matches your own shell command; that kills the shell.
- Source nvm first for Node commands: `source ~/.nvm/nvm.sh`.
- Nobody reads your chat output during the run. Anything JP, Gray or the spec agent must see goes on the status line or in the Build log. Don't call ScheduleWakeup.
- STATE.md is gitignored, so never commit it.
- Never commit IP addresses (including home-network ones), JP's personal hostnames or domains, or home-directory paths. Before every commit, grep the diff for them; machine-specific values go in STATE.md.
