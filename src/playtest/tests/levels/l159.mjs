// Level 159 checks (served on 9173): everything mixed (Farm World): one mud
// puddle, one sprinkler, one cornfield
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
await page.goto(BASE + '/?test=1&level=158', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l159-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
await page.evaluate(() => { window.rewind = (g) => { for (const s of g.maze().snowmen ?? []) Object.assign(s, { time: 0, spraying: false, pushedU: null }); }; });
let st = await page.evaluate(() => window.__game.restore());
let r;

// Exactly one mud puddle, one sprinkler and one cornfield; nothing else
const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && Array.isArray(v) && v.length).map(([k]) => k).sort();
const S = st.snowmen[0];
check('Level 159 loads with one cornfield and one sprinkler (and nothing else listed)', st.level.name === 'Level 159' && !st.spike && !st.spike2 && busy.join() === 'fogs,snowmen' && st.fogs.length === 1 && st.fogs[0].corn && st.snowmen.length === 1 && S.sprinkler, { busy, level: st.level, fogs: st.fogs, S });
r = await page.evaluate(() => {
    const m = window.__game.maze();
    return { width: m.width, depth: m.depth, farm: !!m.theme.farm, mud: m.caramelBlocks.size, goats: m.goats.length, tramps: m.trampolines.length, chickens: (m.chickens ?? []).length, platform: !!m.platform?.tractor };
});
check('15 x 15 (61 x 61 blocks), Farm World, exactly one mud puddle (one cell), no goat, hay bale, chicken or tractor', r.width === 61 && r.depth === 61 && r.farm && r.mud === 9 && r.goats === 0 && r.tramps === 0 && r.chickens === 0 && !r.platform, r);
r = await page.evaluate(() => window.__sound?.tuneName);
check('its own tune: farmmix', r === 'farmmix', { r });

// The layout: one way through, every wrong way 3 deep, the three obstacles spaced apart
const { LEVELS } = await import('../../js/levels.js');
const rows = LEVELS[158].layout;
const N = 15;
const at = (ch) => { for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return { x, y }; } return null; };
const SS = at('S');
const D = at('D');
const cellOf = (p) => ({ i: Math.min(N - 1, Math.floor(p.x / 4)), j: Math.min(N - 1, Math.floor(p.y / 4)) });
const key = (c) => c.i + ',' + c.j;
const unkey = (k) => { const [i, j] = k.split(',').map(Number); return { i, j }; };
const open = (i, j, di, dj) => rows[4 * j + 2 + 2 * dj][4 * i + 2 + 2 * di] !== '#';
const nb = (c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => c.i + di >= 0 && c.i + di < N && c.j + dj >= 0 && c.j + dj < N && open(c.i, c.j, di, dj)).map(([di, dj]) => ({ i: c.i + di, j: c.j + dj }));
const prev = new Map([[key(cellOf(SS)), null]]);
{
    const queue = [cellOf(SS)];
    while (queue.length) { const c = queue.shift(); for (const n of nb(c)) if (!prev.has(key(n))) { prev.set(key(n), c); queue.push(n); } }
}
const order = [];
for (let c = cellOf(D); c; c = prev.get(key(c))) order.unshift(key(c));
const path = new Set(order);
const cellsWith = (ch) => { const out = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (rows[4 * j + 2][4 * i + 2] === ch) out.push(key({ i, j })); return out; };
const corn = cellsWith('c');
const cornOnPath = corn.map((k) => order.indexOf(k)).filter((n) => n >= 0).sort((a, b) => a - b);
const hall = cellsWith('N').concat(cellsWith('M')).filter((k, n, a) => a.indexOf(k) === n).map((k) => order.indexOf(k)).sort((a, b) => a - b);
const mudAt = cellsWith('C').map((k) => order.indexOf(k));
const CELL = (k) => { const { i, j } = unkey(k); return { x: 4 * i + 2.5, z: 4 * j + 2.5 }; };

if (!ONLY || ONLY === 'layout') {
    let edges = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) edges += nb({ i, j }).length;
    edges /= 2;
    const depths = [];
    for (const pk of path) {
        for (const n of nb(unkey(pk))) {
            if (path.has(key(n))) continue;
            let depth = 0;
            let fork = false;
            let from = unkey(pk);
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
    check('start on the west edge, door on the east edge', SS.x <= 3 && D.x === rows[0].length - 1, { SS, D });
    check('every wrong way 3 cells deep, no forks', depths.length > 0 && depths.every((x) => x === 3), { n: depths.length, depths: depths.filter((x) => x !== 3) });
    check('path 105 cells, 40 wrong ways', path.size === 105 && depths.length === 40, { path: path.size, wrong: depths.length });
    const dirs = cornOnPath.slice(1).map((n) => { const a = unkey(order[n - 1]); const b = unkey(order[n]); return `${b.i - a.i},${b.j - a.j}`; });
    const turns = dirs.slice(1).filter((x, k) => x !== dirs[k]).length;
    const inRow = cornOnPath.every((n, k) => k === 0 || n === cornOnPath[k - 1] + 1);
    const off = corn.filter((k) => !path.has(k));
    check('cornfield: 5 path cells in a row with turns inside, two whole wrong ways inside (all corn)', cornOnPath.length === 5 && inRow && turns >= 1 && off.length === 6, { cornOnPath: cornOnPath.map((n) => n + 1), turns, off });
    const hallInRow = hall.length === 4 && hall.every((n, k) => k === 0 || n === hall[k - 1] + 1);
    const onlyPath = hall.every((n) => nb(unkey(order[n])).every((x) => path.has(key(x))));
    check('sprinkler hallway: 4 straight path cells, no wrong ways off it', hallInRow && onlyPath, { hall: hall.map((n) => n + 1) });
    check('mud puddle: one cell on the path', mudAt.length === 1 && mudAt[0] > 0, { mudAt });
    // Spacing: at least 2 path cells between any two obstacles
    const spans = [[cornOnPath[0], cornOnPath.at(-1)], [hall[0], hall.at(-1)], [mudAt[0], mudAt[0]]].sort((a, b) => a[0] - b[0]);
    const gaps = spans.slice(1).map((s, k) => s[0] - spans[k][1] - 1);
    check('spacing rule: at least 2 path cells between the obstacles', gaps.every((g) => g >= 2), { spans, gaps });
}

if (!ONLY || ONLY === 'corn') {
    const viewAt = (p, yaw = -Math.PI / 2) => page.evaluate(([p, yaw]) => { const g = window.__game; g.restore(); g.teleport({ x: p.x, z: p.z, yaw }); g.step(40); return g.state().fogView; }, [p, yaw]);
    const before = await viewAt(CELL(order[cornOnPath[0] - 1]));
    const after = await viewAt(CELL(order[cornOnPath.at(-1) + 1]));
    const inside = [];
    for (const n of cornOnPath) inside.push(await viewAt(CELL(order[n])));
    check('cornfield: clear outside, view closes in to about one cell inside', before === 0 && after === 0 && inside.every((v) => v === 1), { before, after, inside });
}

if (!ONLY || ONLY === 'sprinkler') {
    // Hallway runs south: entrance at its first cell's north edge
    const HX = (S.minX + S.maxX) / 2;
    const Z = (u) => S.entrance + u;
    check('sprinkler hallway: 4 cells (15 blocks) long, 3 wide, heading south', S.length === 15 && S.width === 3 && !S.alongX && S.sign === 1, S);
    r = await page.evaluate(([x, z]) => {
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
        const msg = document.getElementById('message');
        return { hitT, pos: s.pos, types: [...new Set(g.events.map((e) => e.type))], msg: msg.hidden ? '' : msg.textContent, sounds: g.events.filter((e) => e.type === 'sound').map((e) => e.name) };
    }, [HX, Z(9.5)]);
    check('spray (6 s turn, first at 2.25 s) pushes you one cell back, no Ouch', r.hitT !== null && Math.abs(r.hitT - 2.25) < 0.05 && Math.abs(r.pos.z - Z(5.5)) < 0.05 && !r.types.includes('spike') && !r.msg.includes('Ouch'), r);
    check('spray and splash sounds', r.sounds.includes('splash') && r.sounds.includes('sprinkle'), r.sounds);
}

if (!ONLY || ONLY === 'mud') {
    // The puddle is crossed heading east
    const p = CELL(order[mudAt[0]]);
    const a = unkey(order[mudAt[0] - 1]);
    const b = unkey(order[mudAt[0]]);
    r = await page.evaluate(({ x, z, dx, dz }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.teleport({ x: x - 4 * dx, z: z - 4 * dz, yaw: Math.atan2(-dx, -dz) });
        g.setInput({ forward: true });
        let lastU = -4;
        const speeds = { before: [], in: [], after: [] };
        let s;
        for (let i = 0; i < 400; i++) {
            s = g.step(1);
            const u = (s.pos.x - x) * dx + (s.pos.z - z) * dz;
            const v = (u - lastU) / g.dt;
            lastU = u;
            const where = u < -1.8 ? 'before' : u > -1.15 && u < 1.45 ? 'in' : u > 2.3 ? 'after' : null;
            if (where && i > 20) speeds[where].push(v);
            if (u > 4) break;
        }
        g.clearInput();
        const avg = (arr) => arr.length ? arr.slice(Math.floor(arr.length / 3)).reduce((m, n) => m + n, 0) / (arr.length - Math.floor(arr.length / 3)) : 0;
        return { before: Math.max(...speeds.before), in: avg(speeds.in), after: avg(speeds.after), events: g.events.map((e) => e.type + (e.name ? ':' + e.name : '')), pos: s.pos };
    }, { ...p, dx: b.i - a.i, dz: b.j - a.j });
    check('mud: half walking speed in it, normal after, squish, no Ouch', Math.abs(r.in / r.after - 0.5) < 0.08 && Math.abs(r.after / r.before - 1) < 0.08 && r.events.includes('sound:squish') && !r.events.some((e) => e.startsWith('spike') || e === 'reset'), { ...r, ratio: r.in / r.after, events: r.events.slice(0, 20) });
}

if (!ONLY || ONLY === 'shots') {
    const pose = async (name, p, n = 40) => { await page.evaluate(([p, n]) => { const g = window.__game; g.restore(); rewind(g); g.teleport(p); g.step(n); }, [p, n]); await shot(name); };
    const yawTo = (from, to) => { const a = CELL(from); const b = CELL(to); return Math.atan2(-(b.x - a.x), -(b.z - a.z)); };
    const c0 = cornOnPath[0];
    await pose('corn-outside', { ...CELL(order[c0 - 2]), yaw: yawTo(order[c0 - 2], order[c0 - 1]) });
    await pose('corn-inside', { ...CELL(order[c0 + 1]), yaw: yawTo(order[c0 + 1], order[c0 + 2]) });
    await pose('sprinkler-hall', { ...CELL(order[hall[0]]), yaw: yawTo(order[hall[0]], order[hall[1]]) });
    await pose('sprinkler-spray', { ...CELL(order[hall[0]]), yaw: yawTo(order[hall[0]], order[hall[1]]) }, 60 * 2.6);
    await pose('mud', { ...CELL(order[mudAt[0] - 1]), yaw: yawTo(order[mudAt[0] - 1], order[mudAt[0]]) });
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
    await page2.goto(BASE + '/?test=1&level=157', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
    check('Level 158 door: You did it! Start Level 159 / Quit', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 159' && r.items.includes('Quit'), r);
    r = await page2.evaluate(() => {
        [...document.querySelectorAll('#menu-finish .item')].find((i) => i.dataset.act === 'next-level').click();
        return window.__game.state().level.name;
    });
    check('Start Level 159 starts Level 159', r === 'Level 159', { r });
    check('no page errors (prev)', errors.length === 0, errors);
}
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
