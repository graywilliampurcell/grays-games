// Level 157 checks (served on 9173): the tractor ride (Farm World)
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
await page.goto(BASE + '/?test=1&level=156', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l157-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

// Only the tractor ride: no other traps or new things
const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && Array.isArray(v) && v.length).map(([k]) => k);
const p = st.platforms[0];
check('Level 157 loads with nothing but one tractor ride', st.level.name === 'Level 157' && !st.spike && !st.spike2 && busy.join() === 'platforms' && st.platforms.length === 1 && !!p.tractor, { busy, level: st.level, p });
r = await page.evaluate(() => { const m = window.__game.maze(); return { width: m.width, depth: m.depth, farm: !!m.theme.farm, caramel: m.caramelBlocks.size }; });
check('15 x 15 corridor cells (61 x 61 blocks), Farm World theme, no mud puddles', r.width === 61 && r.depth === 61 && r.farm && r.caramel === 0, r);
check('the field: 3 corridor cells long (span 11) across the path heading east, full corridor width (3)', p.span === 11 && p.alongX && p.gap.maxZ - p.gap.minZ === 3, p.gap);
check('the tractor waits at the start side of the field', p.at === 0 && p.target === 0 && p.startAt === 0 && !p.riding, p);
r = await page.evaluate(() => window.__sound?.tuneName);
check('its own tune: farmtractor', r === 'farmtractor', { r });

// The layout itself: one way through, start west and door east, every wrong way 3 deep
if (!ONLY || ONLY === 'layout') {
    const { LEVELS } = await import('../../js/levels.js');
    const level = LEVELS[156];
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
    // A tree (perfect maze)? edges = cells - 1
    let edges = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) edges += nb({ i, j }).length;
    edges /= 2;
    const prev = new Map([[key(s), null]]);
    const queue = [s];
    while (queue.length) { const c = queue.shift(); for (const n of nb(c)) if (!prev.has(key(n))) { prev.set(key(n), c); queue.push(n); } }
    const path = new Set();
    for (let c = d; c; c = prev.get(key(c))) path.add(key(c));
    // Every branch off the path: how deep, and does it fork?
    const depths = [];
    for (const k of path) {
        const [i, j] = k.split(',').map(Number);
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
    check('start on the west edge, door on the east edge', S.x <= 3 && D.x === rows[0].length - 1, { S, D });
    check('every wrong way 3 cells deep, no forks', depths.length > 0 && depths.every((x) => x === 3), { n: depths.length, depths: depths.filter((x) => x !== 3) });
    check('path 105 cells, 40 wrong ways', path.size === 105 && depths.length === 40, { path: path.size, wrong: depths.length });
    // The field: 3 path cells in a straight line, with straight path either side
    const order = [];
    for (let c = d; c; c = prev.get(key(c))) order.unshift(key(c));
    const fieldCells = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (rows[4 * j + 2][4 * i + 2] === 'O') fieldCells.push(key({ i, j }));
    const onPath = fieldCells.map((k) => order.indexOf(k)).sort((a, b) => a - b);
    check('field: 3 path cells in a row (61-63), straight through', onPath.length === 3 && onPath.every((n, k) => k === 0 || n === onPath[k - 1] + 1) && onPath[0] === 60 && new Set(order.slice(onPath[0] - 1, onPath[2] + 2).map((k) => k.split(',')[1])).size === 1, { onPath: onPath.map((n) => n + 1) });
}

const Z = 58.5; // the path's middle along the field's corridor
const gap = p.gap;
const SPEED = 6;
// Walk east from x0 (until x1 or n steps), logging platform events, sounds and messages
const walk = (a) => page.evaluate(([gap, a]) => {
    const g = window.__game;
    if (!a.keep) g.restore();
    if (a.x0 !== undefined) g.teleport({ x: a.x0, z: a.z ?? 58.5, yaw: a.yaw ?? -Math.PI / 2 });
    g.clearEvents();
    g.setInput(a.input ?? { forward: true });
    let s, departAt = null, arriveAt = null, t0 = g.time(), maxZ = -1e9, minAt = 1e9;
    for (let k = 0; k < (a.steps ?? 600); k++) {
        if (a.stopAt !== undefined && s && s.pos.x >= a.stopAt) g.clearInput();
        if (a.sideAt !== undefined && s && s.pos.x >= a.sideAt) g.setInput({ joystick: { x: 1, y: -0.6 } });
        s = g.step(1);
        maxZ = Math.max(maxZ, s.pos.z);
        if (departAt === null && g.events.some((e) => e.type === 'platform' && e.what === 'depart')) departAt = +(g.time() - t0).toFixed(2);
        if (arriveAt === null && g.events.some((e) => e.type === 'platform' && e.what === 'arrive')) arriveAt = +(g.time() - t0).toFixed(2);
        if (a.until === 'arrive' && arriveAt !== null) break;
        if (a.until === 'splat' && g.events.some((e) => e.type === 'splat')) break;
        if (a.x1 !== undefined && s.pos.x >= a.x1) break;
    }
    g.clearInput();
    s = g.state();
    return { pos: s.pos, yaw: s.yaw, p: s.platforms[0], departAt, arriveAt, maxZ, ev: g.events.filter((e) => e.type !== 'sound').map((e) => e.type + (e.what ? ':' + e.what : '')), sounds: g.events.filter((e) => e.type === 'sound').map((e) => e.name), msg: g.text() };
}, [gap, a]);

if (!ONLY || ONLY === 'ride') {
    // Walk up and onto the wagon, then stop: it waits a moment, then carries you across
    r = await walk({ x0: 14.5, stopAt: gap.minX + 1.2, until: 'arrive', steps: 600 });
    check('step onto the wagon and stop: it carries you across the field and stops at the far edge', r.departAt !== null && r.arriveAt !== null && r.p.at === 8.6 && !r.ev.some((e) => ['fall', 'splat', 'spike', 'reset'].includes(e)), r);
    const ride = +(r.arriveAt - r.departAt).toFixed(2);
    check('ride about (11 - 2.4) / 6 = 1.43 s (Level 17 platform speed 6)', r.p.speed === SPEED && ride > 1.3 && ride < 1.6, { ride, speed: r.p.speed });
    check('the engine putt-putts as it sets off', r.sounds.includes('puttPutt'), r.sounds);
    // step off onto the far floor
    r = await walk({ keep: true, x1: 31, steps: 200 });
    check('walk off onto the far floor: no Splat', r.pos.x >= 31 && !r.ev.includes('splat') && !r.ev.includes('fall'), r);
    // Keep walking forward the whole way: on board, can't leave while it moves, lands you safe
    r = await walk({ x0: 14.5, x1: 31, steps: 900 });
    check('keep pushing forward the whole ride: carried across, no Splat, out the far side', r.pos.x >= 31 && r.departAt !== null && !r.ev.includes('splat'), r);
    // Push sideways while it drives: kept on the wagon (the tractor is beside it)
    r = await walk({ x0: 14.5, sideAt: gap.minX + 1.5, until: 'arrive', steps: 900 });
    check('walking sideways while it moves: kept on the wagon beside the tractor (z <= 58.6), no Splat', r.maxZ <= 58.61 && r.arriveAt !== null && !r.ev.includes('splat'), r);
    // Never moves during step-on: half on the wagon it waits
    r = await walk({ x0: gap.minX + 0.1, input: {}, steps: 180 });
    check('half on the wagon (stepping on): it doesn\'t move', r.p.at === 0 && !r.p.riding && r.departAt === null && !r.ev.includes('splat'), r);
}

if (!ONLY || ONLY === 'splat') {
    // Ride over, walk away, come back from the start side: it's on the far side,
    // so step straight into the mud: Splat, back to the edge you came from
    r = await page.evaluate(([gap]) => {
        const g = window.__game;
        g.restore();
        g.teleport({ x: 14.5, z: 58.5, yaw: -Math.PI / 2 });
        g.setInput({ forward: true });
        for (let k = 0; k < 900; k++) { const s = g.step(1); if (s.pos.x >= 31) break; }
        g.clearInput();
        // the tractor's at the far edge; jump back to the start side, just at the edge, and walk in
        g.teleport({ x: gap.minX - 0.3, z: 58.5, yaw: -Math.PI / 2 });
        g.clearEvents();
        g.setInput({ forward: true });
        let s;
        for (let k = 0; k < 30; k++) { s = g.step(1); if (g.events.some((e) => e.type === 'splat')) break; }
        g.clearInput();
        s = g.state();
        return { pos: s.pos, yaw: s.yaw, p: s.platforms[0], ev: g.events.filter((e) => e.type !== 'sound').map((e) => e.type + (e.what ? ':' + e.what : '')), sounds: g.events.filter((e) => e.type === 'sound').map((e) => e.name), msg: g.text(), splashes: g.maze().splashes?.length ?? 0 };
    }, [gap]);
    check('step into the field while the tractor is away: Splat!', r.ev.includes('splat') && JSON.stringify(r.msg).includes('Splat!'), r);
    check('put back just outside the edge you stepped in from (not the start), facing across', Math.abs(r.pos.x - (gap.minX - 0.7)) < 0.2 && Math.abs(r.pos.z - 58) < 0.2 && !r.ev.includes('reset') && !r.ev.includes('spike'), r);
    check('a mud splash, the splat sound, and no Ouch', r.splashes >= 1 && r.sounds.includes('mudSplat') && !r.sounds.includes('ouch'), r);
    // It drives back to fetch you
    r = await page.evaluate(() => {
        const g = window.__game;
        g.clearEvents();
        let s;
        for (let k = 0; k < 240; k++) s = g.step(1);
        return { p: s.platforms[0], ev: g.events.filter((e) => e.type !== 'sound').map((e) => e.type + (e.what ? ':' + e.what : '')), sounds: g.events.filter((e) => e.type === 'sound').map((e) => e.name), pos: s.pos };
    });
    check('the tractor drives over to your edge (putt-putt) and waits', r.p.at === 0 && r.p.target === 0 && !r.p.riding && r.p.tractor.turn === 1, r);
    // From the far side, the same Splat puts you back on the far side
    r = await page.evaluate(([gap]) => {
        const g = window.__game;
        g.restore();
        g.teleport({ x: gap.maxX + 0.3, z: 58.5, yaw: Math.PI / 2 });
        g.clearEvents();
        g.setInput({ forward: true });
        for (let k = 0; k < 30; k++) { g.step(1); if (g.events.some((e) => e.type === 'splat')) break; }
        g.clearInput();
        const s = g.state();
        return { pos: s.pos, p: s.platforms[0], ev: g.events.filter((e) => e.type !== 'sound').map((e) => e.type + (e.what ? ':' + e.what : '')) };
    }, [gap]);
    check('from the far side: Splat, back to the far edge', r.ev.includes('splat') && Math.abs(r.pos.x - (gap.maxX + 0.7)) < 0.2, r);
    // The far-side caller: the tractor comes over (from the start side) and carries you back
    r = await page.evaluate(([gap]) => {
        const g = window.__game;
        g.clearEvents();
        let s;
        for (let k = 0; k < 240; k++) s = g.step(1);
        const came = s.platforms[0];
        g.setInput({ forward: true });
        let departed = false;
        for (let k = 0; k < 600; k++) { s = g.step(1); if (g.events.some((e) => e.type === 'platform' && e.what === 'arrive') && departed) break; if (g.events.some((e) => e.type === 'platform' && e.what === 'depart')) departed = true; }
        g.clearInput();
        return { came, after: s.platforms[0], pos: s.pos, ev: g.events.filter((e) => e.type !== 'sound').map((e) => e.type + (e.what ? ':' + e.what : '')) };
    }, [gap]);
    check('called from the far side it drives over, turns to face the field, and carries you back', r.came.at === 8.6 && r.came.tractor.turn === -1 && r.after.at === 0 && r.ev.includes('platform:depart') && !r.ev.includes('splat'), r);
    // Any reset to the start: back to its start side
    r = await page.evaluate(() => {
        const g = window.__game;
        const st = g.state();
        g.maze().resetPlatform();
        return { before: st.platforms[0].at, after: g.state().platforms[0] };
    });
    check('a reset sends it back to its start side', r.after.at === 0 && r.after.tractor.turn === 1, r);
    // Sound effects off: no putt-putt or splat sound
    r = await page.evaluate(([gap]) => {
        const g = window.__game;
        window.__sound.settings.sfx = false;
        g.restore(); g.clearEvents();
        g.teleport({ x: 14.5, z: 58.5, yaw: -Math.PI / 2 });
        g.setInput({ forward: true });
        for (let k = 0; k < 600; k++) { const s = g.step(1); if (s.pos.x >= 31) break; }
        g.teleport({ x: gap.minX - 0.3, z: 58.5, yaw: -Math.PI / 2 });
        for (let k = 0; k < 30; k++) g.step(1);
        g.clearInput();
        window.__sound.settings.sfx = true;
        return g.events.map((e) => e.type + (e.name ? ':' + e.name : ''));
    }, [gap]);
    check('Sound effects off: no putt-putt, no splat sound', r.includes('splat') && r.includes('platform') && !r.includes('sound:puttPutt') && !r.includes('sound:mudSplat'), r.filter((e) => e !== 'reset').slice(0, 20));
}

if (!ONLY || ONLY === 'shots') {
    const pose = async (name, p, n = 30) => { await page.evaluate(([p, n]) => { const g = window.__game; g.restore(); g.teleport(p); g.step(n); }, [p, n]); await shot(name); };
    await pose('field-near', { x: 11.5, z: 58.5, yaw: -Math.PI / 2 });
    await pose('field-edge', { x: 15.8, z: 58.5, yaw: -Math.PI / 2 });
    await pose('field-side', { x: 15.8, z: 57.6, yaw: -Math.PI / 2 - 0.6 });
    await pose('field-down', { x: 15.8, z: 58.5, yaw: -Math.PI / 2, pitch: -0.5 });
    // mid-ride
    await page.evaluate(() => {
        const g = window.__game; g.restore(); g.teleport({ x: 14.5, z: 58.5, yaw: -Math.PI / 2 }); g.setInput({ forward: true });
        for (let k = 0; k < 600; k++) { const s = g.step(1); if (s.platforms[0].at > 4) break; }
        g.clearInput();
    });
    await shot('riding');
    await page.evaluate(() => { const g = window.__game; g.teleport({ yaw: -Math.PI }); g.render(); });
    await shot('riding-tractor');
    await pose('far-side', { x: 33.5, z: 58.5, yaw: Math.PI / 2 });
    // splat
    await page.evaluate(() => {
        const g = window.__game; g.restore(); g.teleport({ x: 14.5, z: 58.5, yaw: -Math.PI / 2 }); g.setInput({ forward: true });
        for (let k = 0; k < 900; k++) { const s = g.step(1); if (s.pos.x >= 31) break; }
        g.teleport({ x: 16.7, z: 58.5, yaw: -Math.PI / 2 });
        g.clearEvents();
        for (let k = 0; k < 120; k++) { g.step(1); if (g.events.some((e) => e.type === 'splat')) break; }
        g.clearInput(); g.step(6);
    });
    await shot('splat');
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
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=155', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
        return { escaped: s.escaped, items, title: document.getElementById('finish-title').textContent, platforms: g.state().platforms.length };
    });
    check('Level 156 door: You did it! Start Level 157 / Quit (no tractor in 156)', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 157' && r.items.includes('Quit') && r.platforms === 0, r);
    r = await page2.evaluate(() => {
        [...document.querySelectorAll('#menu-finish .item')].find((i) => i.dataset.act === 'next-level').click();
        return window.__game.state().level.name;
    });
    check('Start Level 157 starts Level 157', r === 'Level 157', { r });
    check('no page errors (prev)', errors.length === 0, errors);
}
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
