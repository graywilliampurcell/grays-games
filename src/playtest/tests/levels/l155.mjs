// Level 155 checks (served on 9173): the sprinkler (Farm World)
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
await page.goto(BASE + '/?test=1&level=154', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l155-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
await page.evaluate(() => { window.rewind = (g) => { for (const s of g.maze().snowmen ?? []) Object.assign(s, { time: 0, spraying: false, pushedU: null }); }; });
let st = await page.evaluate(() => (() => { const g = window.__game; const st = g.restore(); return st; })());
let r;

// Only the sprinkler: no other traps or new things
const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && k !== 'snowmen' && Array.isArray(v) && v.length).map(([k]) => k);
const S = st.snowmen[0];
check('Level 155 loads with nothing but one sprinkler', st.level.name === 'Level 155' && !st.spike && !st.spike2 && busy.length === 0 && st.snowmen.length === 1 && S.sprinkler, { busy, level: st.level, S });
r = await page.evaluate(() => {
    const m = window.__game.maze();
    return { width: m.width, depth: m.depth, farm: !!m.theme.farm, mud: m.caramelBlocks.size, goats: m.goats.length, tramps: m.trampolines.length };
});
check('15 x 15 corridor cells (61 x 61 blocks), Farm World theme, no mud, goats or hay bales', r.width === 61 && r.depth === 61 && r.farm && r.mud === 0 && r.goats === 0 && r.tramps === 0, r);
r = await page.evaluate(() => window.__sound?.tuneName);
check('its own tune: farmsprinkle', r === 'farmsprinkle', { r });
// The hallway runs south down the east column: entrance z 13, the sprinkler at its end (z 27)
check('sprinkler hallway: 4 cells (15 blocks) long, 3 wide, heading south, sprinkler at the far end', S.length === 15 && S.width === 3 && !S.alongX && S.sign === 1 && S.entrance === 13 && S.center.z > 27, S);
const HX = (S.minX + S.maxX) / 2;
// u (along the hallway from its entrance) to z
const Z = (u) => S.entrance + u;

if (!ONLY || ONLY === 'layout') {
    const { LEVELS } = await import('../../js/levels.js');
    const rows = LEVELS[154].layout;
    const N = 15;
    const at = (ch) => { for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return { x, y }; } return null; };
    const SS = at('S');
    const D = at('D');
    const cellOf = (p) => ({ i: Math.min(N - 1, Math.floor(p.x / 4)), j: Math.min(N - 1, Math.floor(p.y / 4)) });
    const s = cellOf(SS);
    const d = cellOf(D);
    const key = (c) => c.i + ',' + c.j;
    const open = (i, j, di, dj) => rows[4 * j + 2 + 2 * dj][4 * i + 2 + 2 * di] !== '#';
    const nb = (c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => c.i + di >= 0 && c.i + di < N && c.j + dj >= 0 && c.j + dj < N && open(c.i, c.j, di, dj)).map(([di, dj]) => ({ i: c.i + di, j: c.j + dj }));
    let edges = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) edges += nb({ i, j }).length;
    edges /= 2;
    const prev = new Map([[key(s), null]]);
    const queue = [s];
    while (queue.length) { const c = queue.shift(); for (const n of nb(c)) if (!prev.has(key(n))) { prev.set(key(n), c); queue.push(n); } }
    const order = [];
    for (let c = d; c; c = prev.get(key(c))) order.unshift(key(c));
    const path = new Set(order);
    const depths = [];
    for (const pk of path) {
        const [i, j] = pk.split(',').map(Number);
        for (const n of nb({ i, j })) {
            if (path.has(key(n))) continue;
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
    // Hallway cells (14,3)..(14,6): only the path through them, straight south, out west of the last
    const hall = [3, 4, 5, 6].map((j) => key({ i: 14, j }));
    const h0 = order.indexOf(hall[0]);
    const straight = hall.every((k, n) => order[h0 + n] === k);
    const onlyPath = hall.every((k) => { const [i, j] = k.split(',').map(Number); return nb({ i, j }).every((x) => path.has(key(x))); });
    check('hallway: 4 straight path cells, no wrong ways off it, path turns west out of its last cell', h0 > 0 && straight && onlyPath && order[h0 + 4] === '13,6', { h0, next: order[h0 + 4] });
    check('start on the west edge, door on the east edge', SS.x <= 3 && D.x === rows[0].length - 1, { SS, D });
    check('every wrong way 3 cells deep, no forks', depths.length > 0 && depths.every((x) => x === 3), { n: depths.length, depths: depths.filter((x) => x !== 3) });
    check('path 105 cells, 40 wrong ways, sprinkler mid-path', path.size === 105 && depths.length === 40 && h0 > 20 && h0 < 90, { path: path.size, wrong: depths.length, h0 });
}

if (!ONLY || ONLY === 'timing') {
    // From a fresh start, watch it for 14 s from far away: when it sprays down the hallway
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore(); rewind(g);
        g.clearEvents();
        const sprays = [];
        let on = null;
        for (let k = 0; k < 60 * 14; k++) {
            const s = g.step(1);
            const sm = s.snowmen[0];
            if (sm.spraying && on === null) on = s.t;
            if (!sm.spraying && on !== null) { sprays.push([on, s.t]); on = null; }
        }
        return { sprays, events: g.events.filter((e) => e.type === 'spray').length };
    });
    const [a, b] = r.sprays;
    check('turns a full circle every 6 s; sprays down the hallway 1.5 s of each turn (first at 2.25 s)', r.sprays.length === 2 && Math.abs(a[0] - 2.25) < 0.05 && Math.abs(a[1] - a[0] - 1.5) < 0.05 && Math.abs(b[0] - a[0] - 6) < 0.05, r);
}

// Stand still at hallway point u (in the middle across), wait for the spray, see where you end up
const standIn = (u, x = HX) => page.evaluate(([x, z]) => {
    const g = window.__game;
    g.restore(); rewind(g);
    g.teleport({ x, z, yaw: Math.PI });
    g.clearEvents();
    let s;
    let hitT = null;
    for (let k = 0; k < 60 * 5; k++) {
        s = g.step(1);
        if (hitT === null && g.events.some((e) => e.type === 'sprinkler')) hitT = s.t;
        if (hitT !== null && !s.shoved && s.t > hitT + 0.6) break;
    }
    const types = [...new Set(g.events.map((e) => e.type))];
    return { hitT, pos: s.pos, hits: g.events.filter((e) => e.type === 'sprinkler').length, types, msg: document.getElementById('message').hidden ? '' : document.getElementById('message').textContent, sounds: g.events.filter((e) => e.type === 'sound').map((e) => e.name) };
}, [x, Z(u)]);

if (!ONLY || ONLY === 'push') {
    for (const [u, expectZ, what] of [[9.5, Z(5.5), 'cell 3 -> middle of cell 2'], [13.2, Z(9.5), 'last cell (beside the sprinkler) -> cell 3'], [5.5, Z(1.5), 'cell 2 -> first cell'], [1.5, S.target.z, 'first cell -> the cell before the hallway']]) {
        r = await standIn(u);
        check(`spray pushes you back one cell: ${what}`, r.hitT !== null && Math.abs(r.hitT - 2.25) < 0.05 && Math.abs(r.pos.z - expectZ) < 0.05 && Math.abs(r.pos.x - HX) < 0.05 && r.hits === 1 && !r.types.includes('spike') && !r.msg.includes('Ouch'), r);
    }
    check('splash sound and spray sound (Sound effects)', r.sounds.includes('splash') && r.sounds.includes('sprinkle'), r.sounds);
    // Edges of the hallway width: the spray reaches the full width
    for (const dx of [-1.05, 1.05]) {
        r = await standIn(9.5, HX + dx);
        check(`full width: hit at the ${dx < 0 ? 'west' : 'east'} wall side too`, r.hitT !== null && Math.abs(r.pos.z - Z(5.5)) < 0.05, r);
    }
    // Round the corner (in the cell west of the last one): never hit
    r = await page.evaluate(([x, z]) => {
        const g = window.__game;
        g.restore(); rewind(g);
        g.teleport({ x, z, yaw: 0 });
        g.clearEvents();
        for (let k = 0; k < 60 * 13; k++) g.step(1);
        return { hits: g.events.filter((e) => e.type === 'sprinkler').length, sprays: g.events.filter((e) => e.type === 'spray').length };
    }, [S.minX - 2.5, Z(13)]);
    check('round the corner: no pushes through two sprays', r.hits === 0 && r.sprays === 2, r);
    // Walking forward into the spray after a push pushes you again
    r = await page.evaluate(([x, z]) => {
        const g = window.__game;
        g.restore(); rewind(g);
        g.teleport({ x, z, yaw: Math.PI });
        for (let k = 0; k < 170; k++) g.step(1); // 2.83 s: spraying, pushed once already
        g.clearEvents();
        let s;
                g.setInput({ forward: true });
        for (let k = 0; k < 40; k++) s = g.step(1);
        g.clearInput();
        return { hits: g.events.filter((e) => e.type === 'sprinkler').length, t: s.t, spraying: s.snowmen[0].spraying };
    }, [HX, Z(9.5)]);
    check('walking back into the spray after a push: pushed again', r.hits >= 1, r);
}

if (!ONLY || ONLY === 'run') {
    // Wait at the hallway's first cell until the spray turns away, then run down and round the corner
    r = await page.evaluate(([x, z, cornerX]) => {
        const g = window.__game;
        g.restore(); rewind(g);
        g.teleport({ x, z, yaw: Math.PI });
        let s;
        for (let k = 0; k < 60 * 5; k++) { s = g.step(1); if (s.t > 2.3 && !s.snowmen[0].spraying && !s.shoved) break; }
        // Pushed to the cell before; back to the first cell, then run
        g.teleport({ x, z, yaw: Math.PI });
        g.clearEvents();
        const start = s.t;
        g.setInput({ forward: true });
        let turned = false;
        let round = null;
        for (let k = 0; k < 60 * 6; k++) {
            s = g.step(1);
            if (!turned && s.pos.z > z + 11.3) { turned = true; g.teleport({ yaw: Math.PI / 2 }); }
            if (s.pos.x < cornerX) { round = s.t - start; break; }
        }
        g.clearInput();
        return { round, start, pos: s.pos, hits: g.events.filter((e) => e.type === 'sprinkler').length };
    }, [HX, Z(1.5), S.minX - 0.5]);
    check('when it faces away: run down the hallway and round the corner with no push', r.round !== null && r.hits === 0 && r.round < 4.4, r);
}

if (!ONLY || ONLY === 'sfx') {
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore(); rewind(g);
        window.__sound.settings.sfx = false;
        g.clearEvents();
        for (let k = 0; k < 60 * 4; k++) g.step(1);
        window.__sound.settings.sfx = true;
        return { spray: g.events.filter((e) => e.type === 'spray').length, sounds: g.events.filter((e) => e.type === 'sound' && e.name === 'sprinkle').length };
    });
    check('Sound effects off: no spray sound', r.spray === 1 && r.sounds === 0, r);
    // Far from the sprinkler (at the start): sprays but not heard
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore(); rewind(g);
        g.clearEvents();
        for (let k = 0; k < 60 * 4; k++) g.step(1);
        return { spray: g.events.filter((e) => e.type === 'spray').length, sounds: g.events.filter((e) => e.type === 'sound' && e.name === 'sprinkle').length };
    });
    check('far away at the start: spray not heard', r.spray === 1 && r.sounds === 0, r);
}

if (!ONLY || ONLY === 'pause') {
    await page.evaluate(([x, z]) => { const g = window.__game; g.restore(); rewind(g); g.teleport({ x, z, yaw: Math.PI }); g.step(30); }, [HX, Z(1.5)]);
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    const a = await page.evaluate(() => ({ s: window.__game.state().snowmen[0], paused: document.body.classList.contains('paused') }));
    await page.evaluate(() => window.__game.setRealtime(true));
    await page.waitForTimeout(2000);
    const b = await page.evaluate(() => window.__game.state().snowmen[0]);
    await page.evaluate(() => window.__game.setRealtime(false));
    check('paused: the sprinkler stops turning', a.paused && Math.abs(a.s.time - b.time) < 0.02, { a, b });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    let paused = await page.evaluate(() => document.body.classList.contains('paused'));
    if (paused) { await page.keyboard.press('Space'); await page.waitForTimeout(150); paused = await page.evaluate(() => document.body.classList.contains('paused')); }
    console.log('unpaused:', !paused);
}

if (!ONLY || ONLY === 'shots') {
    // From the hallway's first cell looking down it: spraying toward you, and turned away
    await page.evaluate(([x, z]) => { const g = window.__game; g.restore(); rewind(g); g.teleport({ x, z, yaw: Math.PI }); g.step(Math.round(60 * 2.0)); g.teleport({ x, z, yaw: Math.PI }); g.step(Math.round(60 * 0.9)); }, [HX, Z(-2.5)]);
    await shot('spray');
    await page.evaluate(([x, z]) => { const g = window.__game; g.teleport({ x, z, yaw: Math.PI }); g.step(Math.round(60 * 2.5)); }, [HX, Z(-2.5)]);
    await shot('away');
    await page.evaluate(([x, z]) => { const g = window.__game; g.restore(); rewind(g); g.teleport({ x, z, yaw: Math.PI }); g.step(Math.round(60 * 1.2)); }, [HX, Z(8)]);
    await shot('near');
}

if (!ONLY || ONLY === 'door') {
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore(); rewind(g);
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
    await page.evaluate(() => { const g = window.__game; g.restore(); rewind(g); g.teleport({ yaw: -Math.PI / 2 }); g.step(1); });
    await shot('start');
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=153', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
        return { escaped: s.escaped, items, title: document.getElementById('finish-title').textContent, snowmen: g.state().snowmen.length };
    });
    check('Level 154 door: You did it! Start Level 155 / Quit (no sprinkler in 154)', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 155' && r.items.includes('Quit') && r.snowmen === 0, r);
    r = await page2.evaluate(() => {
        [...document.querySelectorAll('#menu-finish .item')].find((i) => i.dataset.act === 'next-level').click();
        return window.__game.state().level.name;
    });
    check('Start Level 155 starts Level 155', r === 'Level 155', { r });
    check('no page errors (prev)', errors.length === 0, errors);
}
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
