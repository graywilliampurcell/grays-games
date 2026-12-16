// Level 160 checks (served on 9173): the big Farm finale (Farm World): two
// grumpy goats taking turns, two hay bale bounces, one tractor ride, two
// sprinklers out of step, one cornfield; the exit is a big red barn's doorway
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
await page.goto(BASE + '/?test=1&level=159', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l160-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

// Exactly: two goats, two hay bales, one tractor ride, two sprinklers, one cornfield; nothing else
const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && Array.isArray(v) && v.length).map(([k]) => k).sort();
check('Level 160 loads with 2 goats, 2 hay bales, 1 tractor ride, 2 sprinklers, 1 cornfield (and nothing else listed)',
    st.level.name === 'Level 160' && !st.spike && !st.spike2 && busy.join() === 'fogs,goats,platforms,snowmen,trampolines'
    && st.goats.length === 2 && st.trampolines.length === 2 && st.platforms.length === 1 && !!st.platforms[0].tractor
    && st.snowmen.length === 2 && st.snowmen.every((s) => s.sprinkler) && st.fogs.length === 1 && st.fogs[0].corn, { busy, level: st.level });
r = await page.evaluate(() => {
    const m = window.__game.maze();
    return { width: m.width, depth: m.depth, farm: !!m.theme.farm, mud: m.caramelBlocks.size, chickens: (m.chickens ?? []).length, golden: !!m.golden, barn: !!m.barn };
});
check('15 x 15 (61 x 61 blocks), Farm World, no mud puddle or chicken; the exit is the barn (not a golden door)', r.width === 61 && r.depth === 61 && r.farm && r.mud === 0 && r.chickens === 0 && r.barn && !r.golden, r);
r = await page.evaluate(() => window.__sound?.tuneName);
check('its own tune: farmfinale (16 bars, the biggest Farm tune)', r === 'farmfinale', { r });

// The layout
const { LEVELS } = await import('../../js/levels.js');
const rows = LEVELS[159].layout;
const N = 15;
const at = (ch) => { for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return { x, y }; } return null; };
const SS = at('S');
const D = at('D');
const cellOf = (p) => ({ i: Math.min(N - 1, Math.floor(p.x / 4)), j: Math.min(N - 1, Math.floor(p.y / 4)) });
const key = (c) => c.i + ',' + c.j;
const unkey = (k) => { const [i, j] = k.split(',').map(Number); return { i, j }; };
const open = (i, j, di, dj) => rows[4 * j + 2 + 2 * dj][4 * i + 2 + 2 * di] !== '#';
const cellsWith = (ch) => { const out = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (rows[4 * j + 2][4 * i + 2] === ch) out.push(key({ i, j })); return out; };
const near = (ch) => { const out = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let has = false; for (let a = 1; a <= 3; a++) for (let b = 1; b <= 3; b++) if (rows[4 * j + b][4 * i + a] === ch) has = true; if (has) out.push(key({ i, j })); } return out; };
// The hay bales: each a one-opening cell, bouncing you on in a straight line over the fence
const bales = cellsWith('k').map((k) => {
    const c = unkey(k);
    const from = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([di, dj]) => open(c.i, c.j, di, dj));
    return { k, to: key({ i: c.i - from[0], j: c.j - from[1] }) };
});
const nb = (c) => {
    const out = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => c.i + di >= 0 && c.i + di < N && c.j + dj >= 0 && c.j + dj < N && open(c.i, c.j, di, dj)).map(([di, dj]) => ({ i: c.i + di, j: c.j + dj }));
    for (const b of bales) {
        if (key(c) === b.k) out.push(unkey(b.to));
        if (key(c) === b.to) out.push(unkey(b.k));
    }
    return out;
};
const prev = new Map([[key(cellOf(SS)), null]]);
{
    const queue = [cellOf(SS)];
    while (queue.length) { const c = queue.shift(); for (const n of nb(c)) if (!prev.has(key(n))) { prev.set(key(n), c); queue.push(n); } }
}
const order = [];
for (let c = cellOf(D); c; c = prev.get(key(c))) order.unshift(key(c));
const path = new Set(order);
const goatCells = new Set(cellsWith('q'));
const idx = (list) => list.map((k) => order.indexOf(k)).filter((n) => n >= 0).sort((a, b) => a - b);
const CELL = (k) => { const { i, j } = unkey(k); return { x: 4 * i + 2.5, z: 4 * j + 2.5 }; };

if (!ONLY || ONLY === 'layout') {
    let edges = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) edges += nb({ i, j }).length;
    edges /= 2;
    const depths = [];
    for (const pk of path) {
        for (const n of nb(unkey(pk))) {
            if (path.has(key(n)) || goatCells.has(key(n))) continue;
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
    check('one way through (a perfect maze, the two bounces as links), every cell reachable', edges === N * N - 1 && prev.size === N * N, { edges, reached: prev.size });
    check('start on the west edge, barn doorway on the east edge', SS.x <= 3 && D.x === rows[0].length - 1, { SS, D });
    check('every wrong way 3 cells deep, no forks (goat hallways aside)', depths.length > 0 && depths.every((x) => x === 3), { n: depths.length, depths: depths.filter((x) => x !== 3) });
    check('path 97 cells, 40 wrong ways', path.size === 97 && depths.length === 40, { path: path.size, wrong: depths.length });
    // The goats: two hallways of 5 cells in a line, each crossed by the path in its middle cell only
    const goats = st.goats.map((g) => {
        const cells = [...goatCells].filter((k) => { const c = CELL(k); return c.x > g.minX && c.x < g.maxX && c.z > g.minZ && c.z < g.maxZ; });
        return { cells, onPath: idx(cells) };
    });
    check('two goat hallways, 5 cells each, the path crossing each in its middle cell only', goats.every((g) => g.cells.length === 5 && g.onPath.length === 1) && st.goats.every((g) => (g.alongX ? g.maxX - g.minX : g.maxZ - g.minZ) === 19), goats);
    const bounces = bales.map((b) => [order.indexOf(b.k), order.indexOf(b.to)]);
    check('each hay bale: the bounce is the only way on (hay bale cell, then the cell past the fence)', bounces.every(([a, b]) => a > 0 && b === a + 1), bounces);
    const field = idx(near('O'));
    const halls = st.snowmen.map((s) => idx(near('N').filter((k) => { const c = CELL(k); return c.x > s.minX && c.x < s.maxX && c.z > s.minZ && c.z < s.maxZ; })));
    const corn = idx(cellsWith('c'));
    check('tractor field: 3 path cells in a row', field.length === 3 && field[2] === field[0] + 2, { field });
    check('two sprinkler hallways: 4 path cells each, in a row', halls.every((h) => h.length === 4 && h[3] === h[0] + 3), { halls });
    check('cornfield: 5 path cells in a row, with wrong ways inside', corn.length === 5 && corn[4] === corn[0] + 4 && cellsWith('c').length > 5, { corn, all: cellsWith('c').length });
    const spans = [
        ...goats.map((g) => ['goat', g.onPath[0], g.onPath[0]]),
        ...bounces.map(([a, b]) => ['hay bale', a, b]),
        ['tractor', field[0], field[2]],
        ...halls.map((h) => ['sprinkler', h[0], h[3]]),
        ['cornfield', corn[0], corn[4]],
    ].sort((a, b) => a[1] - b[1]);
    const gaps = spans.slice(1).map((s, k) => s[1] - spans[k][2] - 1);
    check('spacing rule: at least 2 path cells between every two obstacles', gaps.every((g) => g >= 2), { gaps });
    console.log('ORDER', spans.map(([n, a, b]) => `${n} ${a + 1}${b !== a ? '-' + (b + 1) : ''}`).join(', '));
}

if (!ONLY || ONLY === 'goats') {
    // Run 4 whole cycles with you safely at the start: never both walking, each walks ~4.6 s then waits ~4.6 s
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        const s0 = g.state().goats;
        let both = 0;
        let none = 0;
        const walks = [[], []];
        const runs = [null, null];
        const speeds = [[], []];
        let last = s0;
        const frames = 60 * 46;
        for (let k = 0; k < frames; k++) {
            const s = g.step(1).goats;
            if (s[0].walking && s[1].walking) both++;
            if (!s[0].walking && !s[1].walking) none++;
            s.forEach((q, n) => {
                if (q.walking && runs[n] === null) runs[n] = k;
                if (!q.walking && runs[n] !== null) { walks[n].push((k - runs[n]) / 60); runs[n] = null; }
                if (q.walking && last[n].walking) speeds[n].push(Math.abs(q.s - last[n].s) * 60);
            });
            last = s;
        }
        const avg = (a) => a.reduce((m, n) => m + n, 0) / a.length;
        return { both, none, frames, walks, speed: speeds.map(avg), s0: s0.map((q) => ({ walking: q.walking, wait: q.wait, walkTime: q.walkTime, cycle: q.cycle })) };
    });
    check('the goats take turns: never both walking at once (one always waiting at an end)', r.both === 0 && r.none <= 4, { both: r.both, none: r.none });
    check('each walks end to end in about 4.6 s, then waits about 4.6 s (while the other walks)', r.walks.every((w) => w.length >= 4 && w.every((x) => Math.abs(x - 4.59) < 0.06)) && r.s0.every((q) => Math.abs(q.wait - q.walkTime) < 0.01 && Math.abs(q.cycle - 4 * q.walkTime) < 0.05), r);
    check('both at about half walking speed (3.75)', r.speed.every((v) => Math.abs(v - 3.75) < 0.05), r.speed);
    check('at the start the first goat walks and the second waits', r.s0[0].walking && !r.s0[1].walking, r.s0);
    // A goat that bumps you: Ouch, back to the start
    for (const [n, gs] of st.goats.entries()) {
        r = await page.evaluate(([n]) => {
            const g = window.__game;
            g.restore();
            g.clearEvents();
            let s = g.state();
            // stand in the hallway in the middle (the crossing), wait for him
            const q = s.goats[n];
            const x = q.alongX ? (q.minX + q.maxX) / 2 : (q.minX + q.maxX) / 2;
            const z = (q.minZ + q.maxZ) / 2;
            const start = s.start;
            g.teleport({ x, z, yaw: 0 });
            let hit = null;
            for (let k = 0; k < 60 * 20; k++) {
                s = g.step(1);
                if (g.events.some((e) => e.type === 'spike' && e.what === 'goat')) { hit = k; break; }
            }
            g.step(5);
            s = g.state();
            return { hit, pos: s.pos, start, msg: g.text() };
        }, [n]);
        check(`goat ${n + 1}: standing in his way gets bumped: Ouch, back to the start`, r.hit !== null && Math.hypot(r.pos.x - r.start.x, r.pos.z - r.start.z) < 0.2 && JSON.stringify(r.msg).includes('Ouch! The grumpy goat bumped you.'), r);
    }
}

if (!ONLY || ONLY === 'sprinklers') {
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        for (const s of g.maze().snowmen) Object.assign(s, { time: s.index % 2 ? 3 : 0, spraying: false, pushedU: null });
        let both = 0;
        const on = [0, 0];
        for (let k = 0; k < 60 * 12; k++) {
            const s = g.step(1).snowmen;
            if (s[0].spraying && s[1].spraying) both++;
            s.forEach((q, n) => { if (q.spraying) on[n]++; });
        }
        return { both, on: on.map((n) => n / 60), times: g.state().snowmen.map((s) => s.time) };
    });
    check('two sprinklers out of step: never spraying down their hallways together, each ~1.5 s of every 6 s', r.both === 0 && r.on.every((t) => Math.abs(t - 3) < 0.1), r);
}

if (!ONLY || ONLY === 'bounce') {
    for (const [n, T] of st.trampolines.entries()) {
        r = await page.evaluate(([T]) => {
            const g = window.__game;
            g.restore();
            g.teleport({ x: T.center.x - 4 * T.dir.x, z: T.center.z - 4 * T.dir.z, yaw: Math.atan2(-T.dir.x, -T.dir.z) });
            g.clearEvents();
            g.setInput({ forward: true });
            let s, t0 = null, t1 = null;
            for (let k = 0; k < 400; k++) {
                s = g.step(1);
                const ev = g.events.map((e) => e.type + ':' + (e.what ?? ''));
                if (t0 === null && ev.includes('trampoline:bounce')) { t0 = s.t; g.clearInput(); }
                if (t0 !== null && ev.includes('trampoline:land')) { t1 = s.t; break; }
            }
            g.clearInput();
            g.step(10);
            return { time: t1 - t0, end: s.pos, landing: T.landing, ouch: g.events.some((e) => e.type === 'spike'), sounds: g.events.filter((e) => e.type === 'sound').map((e) => e.name) };
        }, [T]);
        check(`hay bale ${n + 1}: bounces you over the fence in about 1.5 s, lands safely on the far side`, Math.abs(r.time - 1.5) < 0.05 && Math.abs(r.end.x - r.landing.x) < 0.05 && Math.abs(r.end.z - r.landing.z) < 0.05 && !r.ouch && r.sounds.includes('boing'), r);
    }
    r = await page.evaluate(() => {
        const m = window.__game.maze();
        return m.trampolines.map((t) => [-2, -1, 0, 1, 2].every((d) => { const x = t.x + 2 * t.dir.x + (t.dir.x ? 0 : d); const z = t.z + 2 * t.dir.z + (t.dir.z ? 0 : d); return m.grid[x][z] === 1 && !m.isBarnWall(x, z); }));
    });
    check('both fences you bounce over are wooden fences', r.every(Boolean), r);
}

if (!ONLY || ONLY === 'ride') {
    const p = st.platforms[0];
    r = await page.evaluate(([p]) => {
        const g = window.__game;
        g.restore();
        const before = g.state().platforms[0];
        const gap = p.gap;
        const z = (gap.minZ + gap.maxZ) / 2;
        g.teleport({ x: gap.minX - 2.5, z, yaw: -Math.PI / 2 });
        g.clearEvents();
        g.setInput({ forward: true });
        let s, departAt = null, arriveAt = null;
        for (let k = 0; k < 600; k++) {
            if (s && s.pos.x >= gap.minX + 1.2) g.clearInput();
            s = g.step(1);
            if (departAt === null && g.events.some((e) => e.type === 'platform' && e.what === 'depart')) departAt = s.t;
            if (arriveAt === null && g.events.some((e) => e.type === 'platform' && e.what === 'arrive')) { arriveAt = s.t; break; }
        }
        g.setInput({ forward: true });
        for (let k = 0; k < 90; k++) s = g.step(1);
        g.clearInput();
        return { before: { at: before.at, target: before.target, riding: before.riding }, departAt, arriveAt, ride: arriveAt - departAt, pos: s.pos, maxX: gap.maxX, ev: [...new Set(g.events.map((e) => e.type + (e.what ? ':' + e.what : '')))], sounds: [...new Set(g.events.filter((e) => e.type === 'sound').map((e) => e.name))] };
    }, [p]);
    check('tractor: step on the wagon, carried across the mud field (~1.4 s), off on the far side, no Splat', r.departAt !== null && r.ride > 1.3 && r.ride < 1.6 && r.pos.x > r.maxX && !r.ev.includes('splat') && !r.ev.includes('spike') && r.sounds.includes('puttPutt'), r);
}

if (!ONLY || ONLY === 'corn') {
    const corn = idx(cellsWith('c'));
    const viewAt = (p) => page.evaluate(([p]) => { const g = window.__game; g.restore(); g.teleport({ x: p.x, z: p.z, yaw: 0 }); g.step(40); return g.state().fogView; }, [p]);
    const before = await viewAt(CELL(order[corn[0] - 1]));
    const inside = [];
    for (const n of corn) inside.push(await viewAt(CELL(order[n])));
    check('cornfield: clear outside, view closes in to about one cell inside', before === 0 && inside.every((v) => v === 1), { before, inside });
}

if (!ONLY || ONLY === 'shots') {
    const pose = async (name, p, n = 40) => { await page.evaluate(([p, n]) => { const g = window.__game; g.restore(); g.teleport(p); g.step(n); }, [p, n]); await shot(name); };
    const yawTo = (from, to) => { const a = CELL(from); const b = CELL(to); return Math.atan2(-(b.x - a.x), -(b.z - a.z)); };
    // The barn: close up in the doorway's cell, and from further away (over the fences)
    const d = st.door;
    await pose('barn', { x: d.x - 2.6, z: d.z + 1.2, yaw: -Math.PI / 2 + 0.25 });
    await pose('barn-far', { x: d.x - 10.5, z: d.z, yaw: -Math.PI / 2 });
    // Each goat waiting at the far end of his hallway, seen from where the path crosses it
    for (const [n, q] of st.goats.entries()) {
        await page.evaluate(([n, q]) => {
            const g = window.__game;
            g.restore();
            const goat = g.maze().goats[n];
            goat.time = goat.walkTime + 0.3;
            const x = q.alongX ? (q.minX + q.maxX) / 2 : (q.minX + q.maxX) / 2;
            const z = (q.minZ + q.maxZ) / 2;
            g.teleport({ x, z, yaw: q.alongX ? -Math.PI / 2 : Math.PI });
            g.step(5);
        }, [n, q]);
        await shot(`goat${n + 1}`);
    }
    const k0 = order.indexOf(bales[0].k);
    await pose('haybale1', { ...CELL(order[k0 - 1]), yaw: yawTo(order[k0 - 1], order[k0]) });
    await pose('tractor', { x: 14.5, z: 34.5, yaw: -Math.PI / 2 });
    await page.evaluate(() => { const g = window.__game; g.restore(); g.teleport({ yaw: -Math.PI / 2 }); g.step(10); });
    await shot('start');
}

if (!ONLY || ONLY === 'door') {
    const fin = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        const calls = [];
        const orig = window.__sound.cheer.bind(window.__sound);
        window.__sound.cheer = (o) => { calls.push(o); return orig(o); };
        const d = g.maze().doorPosition;
        g.teleport({ x: d.x - 1.8, z: d.z, yaw: -Math.PI / 2 });
        g.clearEvents();
        g.setInput({ forward: true });
        let s;
        for (let i = 0; i < 40; i++) { s = g.step(2); if (s.escaped) break; }
        g.clearInput();
        g.step(30);
        const vis = (id) => { const el = document.getElementById(id); return !!el && !el.hidden && !el.closest('[hidden]'); };
        const items = [...document.querySelectorAll('#menu-finish .item')].filter((e) => !e.hidden).map((e) => e.textContent);
        return { escaped: s.escaped, calls, ev: [...new Set(g.events.map((e) => e.type))], title: document.getElementById('finish-title').textContent,
            note: vis('finish-note') ? document.getElementById('finish-note').textContent : null, items };
    });
    // Since Level 161 (Toy Workshop World): Start Toy Workshop World above Quit, no "More levels coming soon!"
    check('finale: walk into the barn doorway, confetti, extra-long cheer, You beat Farm World!, Start Toy Workshop World above Quit',
        fin.escaped && fin.ev.some((e) => e.startsWith('confetti')) && fin.calls.some((c) => c?.long) && fin.title === 'You beat Farm World!' && fin.note === null && fin.items.length === 2 && fin.items[0] === 'Start Toy Workshop World' && /Quit/.test(fin.items[1]), fin);
    await page.waitForTimeout(1500);
    await shot('finale');
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=158', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
        return { escaped: s.escaped, items, title: document.getElementById('finish-title').textContent, barn: !!g.maze().barn };
    });
    check('Level 159 door: You did it! Start Level 160 / Quit (an ordinary door)', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 160' && r.items.includes('Quit') && !r.barn, r);
    r = await page2.evaluate(() => {
        [...document.querySelectorAll('#menu-finish .item')].find((i) => i.dataset.act === 'next-level').click();
        return window.__game.state().level.name;
    });
    check('Start Level 160 starts Level 160', r === 'Level 160', { r });
    check('no page errors (prev)', errors.length === 0, errors);
}
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
