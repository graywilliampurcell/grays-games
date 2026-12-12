// Level 153 checks (served on 9173): the grumpy goat (Farm World)
import { chromium, BASE, SHOTS } from '../playwright.mjs';
import fs from 'fs';
const SP = SHOTS;
fs.mkdirSync(SP, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1024, height: 640 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(BASE + '/?test=1&level=152', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l153-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

// Only the goat: no other traps or new things
const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && k !== 'goats' && Array.isArray(v) && v.length).map(([k]) => k);
check('Level 153 loads with nothing but one goat', st.level.name === 'Level 153' && !st.spike && !st.spike2 && busy.length === 0 && st.goats.length === 1, { busy, level: st.level, goats: st.goats.length });
r = await page.evaluate(() => {
    const m = window.__game.maze();
    return { width: m.width, depth: m.depth, farm: !!m.theme.farm, mud: m.caramelBlocks.size };
});
check('15 x 15 corridor cells (61 x 61 blocks), Farm World theme, no mud', r.width === 61 && r.depth === 61 && r.farm && r.mud === 0, r);
r = await page.evaluate(() => window.__sound?.tuneName);
check('its own tune: farmgoat', r === 'farmgoat', { r });
const goat = st.goats[0];
check('the goat hallway: 5 corridor cells long (19 blocks), one corridor wide (3), running east-west', goat.alongX && goat.maxX - goat.minX === 19 && goat.maxZ - goat.minZ === 3, goat);
const cz = (goat.minZ + goat.maxZ) / 2; // the hallway's middle line
const cx = (goat.minX + goat.maxX) / 2; // the crossing cell's middle

// The layout itself: one way through, start west and door east, every wrong way 3 deep, the goat hallway across the path
if (!ONLY || ONLY === 'layout') {
    const { LEVELS } = await import('../../js/levels.js');
    const level = LEVELS[152];
    const rows = level.layout;
    const N = 15;
    const at = (ch) => { for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return { x, y }; } return null; };
    const S = at('S');
    const D = at('D');
    const cellOf = (p) => ({ i: Math.min(N - 1, Math.floor(p.x / 4)), j: Math.min(N - 1, Math.floor(p.y / 4)) });
    const s = cellOf(S);
    const d = cellOf(D);
    const open = (i, j, di, dj) => rows[4 * j + 2 + 2 * dj][4 * i + 2 + 2 * di] !== '#';
    const nb = (c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => c.i + di >= 0 && c.i + di < N && c.j + dj >= 0 && c.j + dj < N && open(c.i, c.j, di, dj)).map(([di, dj]) => ({ i: c.i + di, j: c.j + dj }));
    const key = (c) => c.i + ',' + c.j;
    let edges = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) edges += nb({ i, j }).length;
    edges /= 2;
    const prev = new Map([[key(s), null]]);
    const queue = [s];
    while (queue.length) { const c = queue.shift(); for (const n of nb(c)) if (!prev.has(key(n))) { prev.set(key(n), c); queue.push(n); } }
    const order = [];
    for (let c = d; c; c = prev.get(key(c))) order.unshift(key(c));
    const path = new Set(order);
    const goatCells = new Set();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (rows[4 * j + 2][4 * i + 2] === 'q') goatCells.add(key({ i, j }));
    // Every branch off the path that isn't the goat's hallway: how deep, and does it fork?
    const depths = [];
    for (const k of path) {
        const [i, j] = k.split(',').map(Number);
        for (const n of nb({ i, j })) {
            if (path.has(key(n)) || goatCells.has(key(n))) continue;
            let depth = 0;
            let fork = false;
            let from = { i, j };
            let c = n;
            for (;;) {
                depth++;
                const next = nb(c).filter((x) => key(x) !== key(from));
                if (next.length === 0) break;
                if (next.length > 1) { fork = true; break; }
                from = c;
                c = next[0];
            }
            depths.push(fork ? 'fork' : depth);
        }
    }
    check('one way through (a perfect maze), every cell reachable', edges === N * N - 1 && prev.size === N * N, { edges, reached: prev.size });
    check('start on the west edge, door on the east edge', S.x <= 3 && D.x === rows[0].length - 1, { S, D });
    check('every wrong way 3 cells deep, no forks', depths.length > 0 && depths.every((x) => x === 3), { n: depths.length, depths: depths.filter((x) => x !== 3) });
    check('path 104 cells, 39 wrong ways', path.size === 104 && depths.length === 39, { path: path.size, wrong: depths.length });
    // The goat's hallway: 5 cells in a row; the path crosses its middle cell
    // straight (in through one side wall, out through the opposite), and its
    // arms have no other openings
    const cells = [...goatCells].map((k) => k.split(',').map(Number)).sort((a, b) => a[0] - b[0]);
    const mid = cells[2];
    const n = order.indexOf(key({ i: mid[0], j: mid[1] }));
    const [a, b] = [order[n - 1], order[n + 1]].map((k) => k.split(',').map(Number));
    const straight = a[0] === mid[0] && b[0] === mid[0] && Math.abs(a[1] - b[1]) === 2;
    const armsClosed = cells.filter((c, k) => k !== 2).every(([i, j]) => nb({ i, j }).every((x) => goatCells.has(key(x))));
    const onPath = cells.filter(([i, j]) => path.has(key({ i, j }))).length;
    check('goat hallway: 5 cells in one row, only its middle one on the path, crossed straight north-south, arms closed', cells.length === 5 && cells.every((c) => c[1] === mid[1]) && cells[4][0] - cells[0][0] === 4 && onPath === 1 && straight && armsClosed, { cells, n, a, b, straight, armsClosed, onPath });
    check('goat in the middle part of the path (not near the start or the door)', n > 20 && n < 90, { n });
}

// The goat's walk: half walking speed, 1 s waits at each end, a fixed cycle
if (!ONLY || ONLY === 'walk') {
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        // Somewhere far away from him, so he can't bump you
        const s0 = g.state();
        const trace = [];
        for (let k = 0; k < 1500; k++) {
            const s = g.step(1).goats[0];
            trace.push([s.time, s.s, s.walking, s.facing]);
        }
        return { trace, start: s0.start };
    });
    const { trace } = r;
    const g0 = st.goats[0];
    const speeds = [];
    for (let k = 1; k < trace.length; k++) if (trace[k][2] && trace[k - 1][2] && trace[k][3] === trace[k - 1][3]) speeds.push(Math.abs(trace[k][1] - trace[k - 1][1]) / (trace[k][0] - trace[k - 1][0]));
    const speed = speeds.reduce((x, y) => x + y, 0) / speeds.length;
    // Runs of waiting: how long each lasts
    const waits = [];
    let from = null;
    for (const [t, , walking] of trace) {
        if (!walking && from === null) from = t;
        if (walking && from !== null) { waits.push(+(t - from).toFixed(2)); from = null; }
    }
    const ends = [Math.min(...trace.map((x) => x[1])), Math.max(...trace.map((x) => x[1]))];
    // Walking speed, for comparison: walk down the long corridor from the start
    const walk = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        const s0 = g.state();
        g.teleport({ x: s0.start.x, z: s0.start.z, yaw: -Math.PI / 2 });
        g.setInput({ forward: true });
        let last = g.state().pos.x;
        let top = 0;
        for (let i = 0; i < 60; i++) { const s = g.step(1); top = Math.max(top, (s.pos.x - last) / g.dt); last = s.pos.x; }
        g.clearInput();
        return top;
    });
    check('the goat walks at about half walking speed', Math.abs(speed / walk - 0.5) < 0.06, { speed: +speed.toFixed(2), walk: +walk.toFixed(2), ratio: +(speed / walk).toFixed(3) });
    check('he walks end to end of the hallway (his front/back reach its end walls)', Math.abs(ends[0] - 0.95 - g0.minX) < 0.05 && Math.abs(ends[1] + 0.95 - g0.maxX) < 0.05, { ends, minX: g0.minX, maxX: g0.maxX });
    check('he waits about 1 s at each end', waits.length >= 2 && waits.every((w) => Math.abs(w - 1) < 0.06), { waits });
    check('one trip end to end takes about 4.6 s, the whole cycle about 11.2 s', Math.abs(g0.walkTime - 4.59) < 0.05 && Math.abs(g0.cycle - 11.17) < 0.1, { walkTime: g0.walkTime, cycle: g0.cycle });
}

// Bumped: standing in the crossing cell as he comes
if (!ONLY || ONLY === 'bump') {
    r = await page.evaluate(([cx, cz]) => {
        const g = window.__game;
        g.restore();
        // Wait until he's walking toward the crossing from the west end, then stand in the middle of it
        for (let k = 0; k < 1200; k++) { const s = g.step(1).goats[0]; if (s.walking && s.facing === 1 && s.s < cx - 6) break; }
        g.teleport({ x: cx, z: cz, yaw: 0 });
        g.clearEvents();
        const before = g.state().goats[0];
        let s, hitAt = null;
        for (let k = 0; k < 300; k++) {
            s = g.step(1);
            if (g.events.some((e) => e.type === 'spike' && e.what === 'goat')) { hitAt = s.goats[0].s; break; }
        }
        const after = g.step(1);
        return { hitAt, before: before.s, pos: after.pos, start: after.start, msg: g.text(), sounds: g.events.filter((e) => e.type === 'sound').map((e) => e.name), time: [before.time, after.goats[0].time] };
    }, [cx, cz]);
    check('he bumps you: Ouch, back to the start', r.hitAt !== null && Math.hypot(r.pos.x - r.start.x, r.pos.z - r.start.z) < 0.1, r);
    check('message: Ouch! The grumpy goat bumped you. Back to the start.; ouch sound', JSON.stringify(r.msg).includes('Ouch! The grumpy goat bumped you. Back to the start.') && r.sounds.includes('ouch'), r);
    check('it happens as his front touches you (his front 0.95 ahead of his middle)', r.hitAt !== null && Math.abs(r.hitAt + 0.95 + 0.3 - cx) < 0.6, r);
    check('the reset does not change his cycle (his clock keeps going)', r.time[1] > r.time[0], r.time);
    // Touching him with any part of you: standing in the crossing cell's corner, by the side opening
    r = await page.evaluate(([cx, cz]) => {
        const g = window.__game;
        g.restore();
        for (let k = 0; k < 1200; k++) { const s = g.step(1).goats[0]; if (s.walking && s.facing === 1 && s.s < cx - 6) break; }
        g.teleport({ x: cx, z: cz + 1.7, yaw: 0 });
        g.clearEvents();
        let hit = false;
        for (let k = 0; k < 300 && !hit; k++) { g.step(1); hit = g.events.some((e) => e.type === 'spike' && e.what === 'goat'); }
        return { hit, z: cz + 1.7 };
    }, [cx, cz]);
    check('he fills the hallway: standing at its edge (in the opening) still gets bumped', r.hit, r);
}

// Waiting in the path cell before the crossing is safe; crossing right after he passes is safe
if (!ONLY || ONLY === 'cross') {
    r = await page.evaluate(([cx, cz]) => {
        const g = window.__game;
        g.restore();
        g.teleport({ x: cx, z: cz + 4.5, yaw: 0 });
        g.clearEvents();
        for (let k = 0; k < 800; k++) g.step(1);
        return { ouch: g.events.some((e) => e.type === 'spike'), pos: g.state().pos };
    }, [cx, cz]);
    check('waiting in the path cell south of the hallway for a whole cycle: safe', !r.ouch && Math.abs(r.pos.z - (cz + 4.5)) < 0.1, r);
    r = await page.evaluate(([cx, cz]) => {
        const g = window.__game;
        g.restore();
        g.teleport({ x: cx, z: cz + 2.6, yaw: 0 });
        // He walks east past the crossing: go once his back is clear of it
        for (let k = 0; k < 1500; k++) { const s = g.step(1).goats[0]; if (s.walking && s.facing === 1 && s.s - 0.95 > cx + 1.5 + 0.4) break; }
        g.clearEvents();
        g.setInput({ forward: true });
        let s;
        for (let k = 0; k < 200; k++) { s = g.step(1); if (s.pos.z < cz - 3) break; }
        g.clearInput();
        return { ouch: g.events.some((e) => e.type === 'spike'), pos: s.pos, goat: s.goats[0].s };
    }, [cx, cz]);
    check('crossing right after he has passed: safe, out the other side', !r.ouch && r.pos.z < cz - 3, r);
    await page.evaluate(([cx, cz]) => {
        const g = window.__game;
        g.restore();
        for (let k = 0; k < 1500; k++) { const s = g.step(1).goats[0]; if (s.walking && s.facing === 1 && Math.abs(s.s - cx) < 0.2) break; }
        g.teleport({ x: cx, z: cz + 5.5, yaw: 0 });
        g.step(1);
    }, [cx, cz]);
    await shot('crossing');
    await page.evaluate(([cx, cz]) => {
        const g = window.__game;
        g.restore();
        for (let k = 0; k < 1500; k++) { const s = g.step(1).goats[0]; if (s.walking && s.facing === -1 && Math.abs(s.s - cx) < 0.3) break; }
        g.teleport({ x: cx, z: cz - 5.5, yaw: Math.PI });
        g.step(1);
    }, [cx, cz]);
    await shot('crossing-north');
    // In the crossing cell, looking down the hallway as he comes (and then gets you)
    await page.evaluate(([cx, cz]) => {
        const g = window.__game;
        g.restore();
        for (let k = 0; k < 1500; k++) { const s = g.step(1).goats[0]; if (s.walking && s.facing === 1 && s.s > cx - 6.5) break; }
        g.teleport({ x: cx + 1, z: cz, yaw: Math.PI / 2 });
        g.render();
    }, [cx, cz]);
    await shot('coming');
    await page.evaluate(([cx, cz]) => {
        const g = window.__game;
        g.restore();
        for (let k = 0; k < 1500; k++) { const s = g.step(1).goats[0]; if (!s.walking && s.facing === 1) break; }
        g.step(25);
        g.teleport({ x: cx, z: cz, yaw: -Math.PI / 2 });
        g.render();
    }, [cx, cz]);
    await shot('turning');
}

// He bleats as he stops at each end (a sound effect: off with Sound effects)
if (!ONLY || ONLY === 'bleat') {
    r = await page.evaluate(([cx, cz]) => {
        const g = window.__game;
        g.restore();
        g.teleport({ x: cx, z: cz + 4.5, yaw: 0 });
        g.clearEvents();
        g.step(Math.floor(g.state().goats[0].cycle / g.dt) - 2);
        return { goat: g.events.filter((e) => e.type === 'goat').length, sounds: g.events.filter((e) => e.type === 'sound' && e.name === 'bleat').length };
    }, [cx, cz]);
    check('he bleats at each end (2 in a cycle), and you hear it', r.goat === 2 && r.sounds === 2, r);
    r = await page.evaluate(([cx, cz]) => {
        const g = window.__game;
        window.__sound.settings.sfx = false;
        g.restore();
        g.teleport({ x: cx, z: cz + 4.5, yaw: 0 });
        g.clearEvents();
        g.step(Math.floor(g.state().goats[0].cycle / g.dt) - 2);
        window.__sound.settings.sfx = true;
        return { goat: g.events.filter((e) => e.type === 'goat').length, sounds: g.events.filter((e) => e.type === 'sound' && e.name === 'bleat').length };
    }, [cx, cz]);
    check('Sound effects off: no bleat', r.goat === 2 && r.sounds === 0, r);
}

if (!ONLY || ONLY === 'pause') {
    r = await page.evaluate(([cx, cz]) => { const g = window.__game; g.restore(); g.teleport({ x: cx, z: cz + 4.5, yaw: 0 }); g.step(1); return g.state().goats[0]; }, [cx, cz]);
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    const a = await page.evaluate(() => ({ g: window.__game.state().goats[0], paused: document.body.classList.contains('paused') }));
    await page.evaluate(() => window.__game.setRealtime(true));
    await page.waitForTimeout(2000);
    const b = await page.evaluate(() => window.__game.state().goats[0]);
    await page.evaluate(() => window.__game.setRealtime(false));
    check('paused: the goat stays frozen', a.paused && Math.abs(a.g.time - b.time) < 0.02 && Math.abs(a.g.s - b.s) < 0.01, { a, b });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    let paused = await page.evaluate(() => document.body.classList.contains('paused'));
    if (paused) { await page.keyboard.press('Space'); await page.waitForTimeout(150); paused = await page.evaluate(() => document.body.classList.contains('paused')); }
    console.log('unpaused:', !paused);
}

if (!ONLY || ONLY === 'shots') {
    await page.evaluate(() => { const g = window.__game; g.restore(); g.teleport({ yaw: -Math.PI / 2 }); g.step(10); });
    await shot('start');
}

if (!ONLY || ONLY === 'door') {
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        const d = g.maze().doorPosition;
        g.teleport({ x: d.x - 1.8, z: d.z, yaw: -Math.PI / 2 });
        g.setInput({ forward: true });
        let s;
        for (let i = 0; i < 40; i++) { s = g.step(2); if (s.escaped) break; }
        g.clearInput();
        g.step(30);
        return { escaped: s.escaped, text: g.text(), golden: !!g.maze().golden };
    });
    check('brown door: escape, More levels coming soon! with Quit', r.escaped && JSON.stringify(r.text).includes('More levels coming soon!') && !r.golden, r);
    await shot('door-end');
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=151', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page2.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
    r = await page2.evaluate(() => {
        const g = window.__game;
        const d = g.maze().doorPosition;
        g.teleport({ x: d.x - 1.8, z: d.z, yaw: -Math.PI / 2 });
        g.setInput({ forward: true });
        let s;
        for (let i = 0; i < 40; i++) { s = g.step(2); if (s.escaped) break; }
        g.clearInput();
        g.step(30);
        const items = [...document.querySelectorAll('#menu-finish .item')].filter((e) => !e.hidden).map((e) => e.textContent);
        return { escaped: s.escaped, items, title: document.getElementById('finish-title').textContent };
    });
    check('Level 152 door: You did it! Start Level 153 / Quit', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 153' && r.items.includes('Quit'), r);
    r = await page2.evaluate(() => {
        [...document.querySelectorAll('#menu-finish .item')].find((i) => i.dataset.act === 'next-level').click();
        return window.__game.state().level.name;
    });
    check('Start Level 153 starts Level 153', r === 'Level 153', { r });
    check('no page errors (prev)', errors.length === 0, errors);
}
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
