// Level 154 checks (served on 9173): the hay bale bounce (Farm World)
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
await page.goto(BASE + '/?test=1&level=153', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l154-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

// Only the hay bale: no other traps or new things
const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && k !== 'trampolines' && Array.isArray(v) && v.length).map(([k]) => k);
const T = st.trampoline;
check('Level 154 loads with nothing but one hay bale (heading east)', st.level.name === 'Level 154' && !st.spike && !st.spike2 && busy.length === 0 && st.trampolines.length === 1 && T.dir.x === 1 && T.dir.z === 0, { busy, level: st.level, T });
r = await page.evaluate(() => {
    const m = window.__game.maze();
    const t = m.trampoline;
    const fx = t.x + 2;
    const fence = [-2, -1, 0, 1, 2].map((dz) => ({ wall: m.grid[fx][t.z + dz] === 1, barn: m.isBarnWall(fx, t.z + dz) }));
    return { width: m.width, depth: m.depth, farm: !!m.theme.farm, mud: m.caramelBlocks.size, goats: m.goats.length, fence };
});
check('15 x 15 corridor cells (61 x 61 blocks), Farm World theme, no mud or goats', r.width === 61 && r.depth === 61 && r.farm && r.mud === 0 && r.goats === 0, r);
check('the wall it bounces you over is a wooden fence (not a barn wall)', r.fence.every((f) => f.wall && !f.barn), r.fence);
r = await page.evaluate(() => window.__sound?.tuneName);
check('its own tune: farmhay', r === 'farmhay', { r });

// The layout: one way through (counting the bounce), start west, door east, every wrong way 3 deep
if (!ONLY || ONLY === 'layout') {
    const { LEVELS } = await import('../../js/levels.js');
    const level = LEVELS[153];
    const rows = level.layout;
    const N = 15;
    const at = (ch) => { for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return { x, y }; } return null; };
    const S = at('S');
    const D = at('D');
    const K = at('k');
    const cellOf = (p) => ({ i: Math.min(N - 1, Math.floor(p.x / 4)), j: Math.min(N - 1, Math.floor(p.y / 4)) });
    const s = cellOf(S);
    const d = cellOf(D);
    const k = cellOf(K);
    const key = (c) => c.i + ',' + c.j;
    const open = (i, j, di, dj) => rows[4 * j + 2 + 2 * dj][4 * i + 2 + 2 * di] !== '#';
    const bounceTo = { i: k.i + 1, j: k.j };
    const nb = (c) => {
        const out = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => c.i + di >= 0 && c.i + di < N && c.j + dj >= 0 && c.j + dj < N && open(c.i, c.j, di, dj)).map(([di, dj]) => ({ i: c.i + di, j: c.j + dj }));
        if (key(c) === key(k)) out.push(bounceTo);
        if (key(c) === key(bounceTo)) out.push(k);
        return out;
    };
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
    const kn = order.indexOf(key(k));
    check('one way through (a perfect maze, the bounce as its one link), every cell reachable', edges === N * N - 1 && prev.size === N * N, { edges, reached: prev.size });
    check('the bounce is the only way on along the path: hay bale cell then the cell past the fence', kn > 0 && order[kn + 1] === key(bounceTo), { kn, next: order[kn + 1] });
    check('hay bale cell: open only on the side you come from (a corridor that seems to end at the fence)', nb(k).filter((x) => key(x) !== key(bounceTo)).length === 1 && !open(k.i, k.j, 1, 0), {});
    check('start on the west edge, door on the east edge', S.x <= 3 && D.x === rows[0].length - 1, { S, D });
    check('every wrong way 3 cells deep, no forks', depths.length > 0 && depths.every((x) => x === 3), { n: depths.length, depths: depths.filter((x) => x !== 3) });
    check('path 105 cells, 40 wrong ways, hay bale mid-path', path.size === 105 && depths.length === 40 && kn > 20 && kn < 90, { path: path.size, wrong: depths.length, kn });
}

// Walk east into the hay bale from the cell before it, looking `yaw`, pressing `input`
const bounce = (yaw, input) => page.evaluate(([T, yaw, input]) => {
    const g = window.__game;
    g.restore();
    g.teleport({ x: T.center.x - 4, z: T.center.z, yaw });
    g.clearEvents();
    g.setInput(input);
    let s, t0 = null, t1 = null, maxEye = 0, eyeAtWall = null, viewMid = null, hidden = null;
    const wallX = T.center.x + 2;
    for (let k = 0; k < 400; k++) {
        s = g.step(1);
        const ev = g.events.map((e) => e.type + ':' + (e.what ?? ''));
        if (t0 === null && ev.includes('trampoline:bounce')) { t0 = s.t; g.clearInput(); }
        if (t0 !== null && t1 === null) {
            maxEye = Math.max(maxEye, s.eyeY);
            if (eyeAtWall === null && s.pos.x >= wallX - 0.5) eyeAtWall = { eye: s.eyeY, x: s.pos.x };
            if (s.t - t0 > 0.7 && viewMid === null) {
                viewMid = s.trampoline.view;
                const m = g.maze();
                hidden = m.root.children.filter((o) => o.visible).length + '/' + m.root.children.length;
            }
        }
        if (t0 !== null && t1 === null && ev.includes('trampoline:land')) { t1 = s.t; break; }
    }
    g.clearInput();
    const after = g.step(10);
    return { t0, t1, time: t1 - t0, maxEye, eyeAtWall, viewMid, hidden, end: s.pos, yaw: s.yaw, after: { view: after.trampoline.view, pos: after.pos, ouch: g.events.some((e) => e.type === 'spike' || e.type === 'ouch') }, sounds: g.events.filter((e) => e.type === 'sound').map((e) => e.name) };
}, [T, yaw, input]);
if (!ONLY || ONLY === 'bounce') {
    r = await bounce(-Math.PI / 2, { forward: true });
    console.log('bounce', JSON.stringify(r));
    check('walk on: it bounces you, about 1.5 s', r.t0 !== null && r.t1 !== null && Math.abs(r.time - 1.5) < 0.05, r);
    check('over the fence: eyes well above the 4-high fence', r.eyeAtWall && r.eyeAtWall.eye > 4.6 && r.maxEye > 5.4, r);
    check('lands in the middle of the cell past the fence, facing east', Math.abs(r.end.x - T.landing.x) < 0.05 && Math.abs(r.end.z - T.landing.z) < 0.05 && Math.abs(r.yaw + Math.PI / 2) < 0.02, r);
    check('in the air only the hay bale, the fence and the landing cell show; normal again after', r.viewMid === true && r.hidden === '2/' + r.hidden.split('/')[1] && r.after.view === false, r);
    check('no Ouch on landing', !r.after.ouch, r.after);
    check('boing sound (Sound effects)', r.sounds.includes('boing'), r.sounds);
    r = await bounce(0, { joystick: { x: 1, y: 0 } });
    check('walking on sideways while looking north: still lands facing east', r.t1 !== null && Math.abs(r.yaw + Math.PI / 2) < 0.02, r);
    r = await page.evaluate((T) => {
        const g = window.__game;
        g.restore();
        g.teleport({ x: T.center.x - 2, z: T.center.z, yaw: -Math.PI / 2 });
        g.setInput({ forward: true });
        let s;
        for (let k = 0; k < 20; k++) { s = g.step(1); if (s.trampoline.bouncing) break; }
        g.setInput({ back: true, joystick: { x: 0, y: 1 } });
        for (let k = 0; k < 120; k++) { s = g.step(1); if (!s.trampoline.bouncing) break; }
        g.clearInput();
        return s.pos;
    }, T);
    check('cannot steer in the air: still lands at the landing spot', Math.abs(r.x - T.landing.x) < 0.6 && Math.abs(r.z - T.landing.z) < 0.3, r);
    r = await page.evaluate((T) => {
        const g = window.__game;
        g.restore();
        g.teleport({ x: T.landing.x, z: T.landing.z, yaw: Math.PI / 2 });
        g.clearEvents();
        g.setInput({ forward: true });
        let s;
        for (let k = 0; k < 120; k++) s = g.step(1);
        g.clearInput();
        return { pos: s.pos, bounced: g.events.some((e) => e.type === 'trampoline') };
    }, T);
    check('one way only: from the landing side the fence is a plain wall', !r.bounced && r.pos.x > T.center.x + 2.4, r);
    // Shots: approach, mid-air, landed
    await page.evaluate((T) => { const g = window.__game; g.restore(); g.teleport({ x: T.center.x - 5.5, z: T.center.z, yaw: -Math.PI / 2 }); g.step(2); }, T);
    await shot('approach');
    await page.evaluate((T) => { const g = window.__game; g.restore(); g.teleport({ x: T.center.x - 2, z: T.center.z, yaw: -Math.PI / 2 }); g.setInput({ forward: true }); for (let k = 0; k < 120; k++) { const s = g.step(1); if (s.trampoline.bouncing) break; } g.clearInput(); g.step(40); }, T);
    await shot('air');
    await page.evaluate(() => { const g = window.__game; g.step(60); });
    await shot('landed');
    await page.evaluate((T) => { const g = window.__game; g.restore(); g.teleport({ x: T.landing.x, z: T.landing.z, yaw: Math.PI / 2 }); g.step(2); }, T);
    await shot('fence-back');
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
    await page.evaluate(() => { const g = window.__game; g.restore(); g.teleport({ yaw: -Math.PI / 2 }); g.step(1); });
    await shot('start');
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=152', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
        return { escaped: s.escaped, items, title: document.getElementById('finish-title').textContent, tramp: g.state().trampoline };
    });
    check('Level 153 door: You did it! Start Level 154 / Quit (no hay bale in 153)', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 154' && r.items.includes('Quit') && r.tramp === null, r);
    r = await page2.evaluate(() => {
        [...document.querySelectorAll('#menu-finish .item')].find((i) => i.dataset.act === 'next-level').click();
        return window.__game.state().level.name;
    });
    check('Start Level 154 starts Level 154', r === 'Level 154', { r });
    check('no page errors (prev)', errors.length === 0, errors);
}
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
