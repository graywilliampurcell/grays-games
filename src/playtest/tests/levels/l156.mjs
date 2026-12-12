// Level 156 checks (served on 9173): the cornfield (Farm World)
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
await page.goto(BASE + '/?test=1&level=155', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l156-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

// Only the cornfield: no other traps or new things
const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && Array.isArray(v) && v.length).map(([k]) => k);
check('Level 156 loads with nothing but one cornfield', st.level.name === 'Level 156' && !st.spike && !st.spike2 && busy.join() === 'fogs' && st.fogs.length === 1 && st.fogs[0].corn, { busy, level: st.level, fogs: st.fogs });
r = await page.evaluate(() => {
    const m = window.__game.maze();
    const f = m.fogs[0];
    return { width: m.width, depth: m.depth, farm: !!m.theme.farm, blocks: f.blocks.size, edges: f.edges.length, caramel: m.caramelBlocks.size };
});
check('15 x 15 corridor cells (61 x 61 blocks), Farm World theme, no mud', r.width === 61 && r.depth === 61 && r.farm && r.caramel === 0, r);
check('the cornfield has exactly two ways in (the path in and out), 3 blocks wide each', r.edges === 6, r);
r = await page.evaluate(() => window.__sound?.tuneName);
check('its own tune: farmcorn', r === 'farmcorn', { r });

// The layout itself: one way through, start west and door east, every wrong way 3 deep
if (!ONLY || ONLY === 'layout') {
    const { LEVELS } = await import('../../js/levels.js');
    const level = LEVELS[155];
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
    // The cornfield: at least 4 path cells in a row, turning inside, with a
    // wrong way (all of it) branching off inside; it's one obstacle
    const order = [];
    for (let c = d; c; c = prev.get(key(c))) order.unshift(key(c));
    const cornCells = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (rows[4 * j + 2][4 * i + 2] === 'c') cornCells.push(key({ i, j }));
    const onPath = cornCells.map((k) => order.indexOf(k)).filter((n) => n >= 0).sort((a, b) => a - b);
    const inRow = onPath.every((n, k) => k === 0 || n === onPath[k - 1] + 1);
    const cellOfKey = (k) => { const [i, j] = k.split(',').map(Number); return { i, j }; };
    const dirs = onPath.slice(1).map((n) => { const a = cellOfKey(order[n - 1]); const b = cellOfKey(order[n]); return `${b.i - a.i},${b.j - a.j}`; });
    const turns = dirs.slice(1).filter((x, k) => x !== dirs[k]).length;
    const off = cornCells.filter((k) => order.indexOf(k) < 0);
    // every wrong-way corn cell is reached from a corn path cell through corn
    const wrongRoots = [];
    for (const n of onPath) for (const nbr of nb(cellOfKey(order[n]))) if (!path.has(key(nbr))) wrongRoots.push({ at: n + 1, corn: cornCells.includes(key(nbr)) });
    check('cornfield: path cells in a row, at least 4, with a turn inside', onPath.length >= 4 && inRow && turns >= 1, { onPath: onPath.map((n) => n + 1), dirs, turns });
    check('cornfield: at least one whole wrong way inside it (all corn)', off.length >= 3 && off.length % 3 === 0 && wrongRoots.length >= 1 && wrongRoots.every((w) => w.corn), { off, wrongRoots });
    const full = cornCells.every((k) => { const { i, j } = cellOfKey(k); for (let x = 1; x <= 3; x++) for (let y = 1; y <= 3; y++) if (rows[4 * j + y][4 * i + x] !== 'c') return false; return true; });
    check('cornfield: whole corridor cells', full, {});
}

// The cornfield path, cell by cell (from the layout): before, in, after
const CELL = (i, j) => ({ x: 4 * i + 2.5, z: 4 * j + 2.5 });
// Path cells 31-37: (6,14) | (7,14) (8,14) (9,14) (9,13) (10,13) | (11,13)
const BEFORE = CELL(6, 14);
const INSIDE = [CELL(7, 14), CELL(8, 14), CELL(9, 14), CELL(9, 13), CELL(10, 13)];
const WRONG_ENDS = [CELL(9, 12), CELL(12, 14)];
const AFTER = CELL(11, 13);
const viewAt = (p, yaw = -Math.PI / 2) => page.evaluate(([p, yaw]) => { const g = window.__game; g.restore(); g.teleport({ x: p.x, z: p.z, yaw }); g.step(40); return g.state().fogView; }, [p, yaw]);

if (!ONLY || ONLY === 'corn') {
    const before = await viewAt(BEFORE);
    const inside = [];
    for (const p of INSIDE) inside.push(await viewAt(p));
    const wrong = [];
    for (const p of WRONG_ENDS) wrong.push(await viewAt(p));
    const after = await viewAt(AFTER);
    check('outside the cornfield: you see clearly', before === 0 && after === 0, { before, after });
    check('inside the cornfield (every path cell): the view closes in to about one cell', inside.every((v) => v === 1), { inside });
    check('in the wrong ways inside it too', wrong.every((v) => v === 1), { wrong });
    // Walk the cornfield for real: east, north, east; no danger, normal speed, rustling
    r = await page.evaluate(([from, legs]) => {
        const g = window.__game;
        g.restore();
        g.teleport({ x: from.x, z: from.z, yaw: -Math.PI / 2 });
        g.clearEvents();
        const log = [];
        for (const leg of legs) {
            g.teleport({ yaw: leg.yaw });
            g.setInput({ forward: true });
            for (let i = 0; i < 400; i++) {
                const s = g.step(1);
                const done = leg.axis === 'x' ? (leg.sign > 0 ? s.pos.x >= leg.to : s.pos.x <= leg.to) : (leg.sign > 0 ? s.pos.z >= leg.to : s.pos.z <= leg.to);
                if (done) break;
            }
            g.clearInput();
            const s = g.state();
            g.teleport({ x: leg.axis === 'x' ? leg.to : s.pos.x, z: leg.axis === 'z' ? leg.to : s.pos.z });
            log.push({ pos: g.state().pos, view: g.state().fogView });
        }
        return { log, events: g.events.map((e) => e.type + (e.name ? ':' + e.name : '')) };
    }, [BEFORE, [
        { yaw: -Math.PI / 2, axis: 'x', sign: 1, to: 38.5 },
        { yaw: 0, axis: 'z', sign: -1, to: 54.5 },
        { yaw: -Math.PI / 2, axis: 'x', sign: 1, to: 48.5 },
    ]]);
    check('walking through the cornfield: no Ouch, no reset, out the other side', !r.events.some((e) => e.startsWith('spike') || e === 'reset') && r.log[2].pos.x >= 48 && r.log[2].view < 1, r);
    check('corn rustles as you walk in and through it', r.events.includes('corn') && r.events.filter((e) => e === 'sound:rustle').length >= 3, r.events.filter((e) => e === 'corn' || e === 'sound:rustle').length);
    // Walking speed in the corn = normal
    const walk = (pose) => page.evaluate((pose) => {
        const g = window.__game; g.restore(); g.teleport(pose); g.setInput({ forward: true });
        const ps = []; for (let k = 0; k < 50; k++) ps.push(g.step(1).pos); g.clearInput();
        const a = ps.at(-31), b = ps.at(-1); return Math.hypot(b.x - a.x, b.z - a.z) / 0.5;
    }, pose);
    const vCorn = await walk({ x: 29.5, z: 58.5, yaw: -Math.PI / 2 });
    const vOpen = await walk({ x: 13.5, z: 58.5, yaw: -Math.PI / 2 });
    check('walking speed in the corn unchanged', Math.abs(vCorn - vOpen) < 0.05, { vCorn, vOpen });
    // Sound effects off: no rustle
    r = await page.evaluate((p) => {
        const g = window.__game;
        window.__sound.settings.sfx = false;
        g.restore(); g.clearEvents();
        g.teleport({ x: p.x, z: p.z, yaw: -Math.PI / 2 });
        g.setInput({ forward: true });
        for (let i = 0; i < 120; i++) g.step(1);
        g.clearInput();
        window.__sound.settings.sfx = true;
        return g.events.map((e) => e.type + (e.name ? ':' + e.name : ''));
    }, BEFORE);
    check('Sound effects off: no rustle', r.includes('corn') && !r.includes('sound:rustle'), r);
    st = await page.evaluate(() => { const g = window.__game; g.restore(); g.step(40); return g.state(); });
    check('back at the start: view clear again', st.fogView === 0, st.fogView);
}

if (!ONLY || ONLY === 'shots') {
    const pose = async (name, p, n = 40) => { await page.evaluate(([p, n]) => { const g = window.__game; g.restore(); g.teleport(p); g.step(n); }, [p, n]); await shot(name); };
    await pose('corn-outside', { x: 14.5, z: 58.5, yaw: -Math.PI / 2 });
    await pose('corn-near', { x: 25.5, z: 58.5, yaw: -Math.PI / 2 });
    await pose('corn-inside', { x: 33.5, z: 58.5, yaw: -Math.PI / 2 });
    await pose('corn-turn', { x: 38.5, z: 58.5, yaw: 0 });
    await pose('corn-fork', { x: 38.5, z: 54.5, yaw: Math.PI / 2 });
    await pose('corn-wrongway', { x: 38.5, z: 50.5, yaw: Math.PI / 2 });
    await pose('corn-inside-up', { x: 33.5, z: 58.5, yaw: -Math.PI / 2, pitch: 0.5 });
    await pose('corn-behind', { x: 50.5, z: 54.5, yaw: Math.PI / 2 });
    await pose('corn-from-north', { x: 38.5, z: 46.5, yaw: Math.PI });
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
    await page2.goto(BASE + '/?test=1&level=154', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
        return { escaped: s.escaped, items, title: document.getElementById('finish-title').textContent, fogs: g.state().fogs.length };
    });
    check('Level 155 door: You did it! Start Level 156 / Quit (no cornfield in 155)', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 156' && r.items.includes('Quit') && r.fogs === 0, r);
    r = await page2.evaluate(() => {
        [...document.querySelectorAll('#menu-finish .item')].find((i) => i.dataset.act === 'next-level').click();
        return window.__game.state().level.name;
    });
    check('Start Level 156 starts Level 156', r === 'Level 156', { r });
    check('no page errors (prev)', errors.length === 0, errors);
}
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
