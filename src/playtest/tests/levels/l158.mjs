// Level 158 checks (served on 9173): the chicken chase (Farm World)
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
await page.goto(BASE + '/?test=1&level=157', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l158-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

// Only the chicken: no other traps or new things
const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && k !== 'chickens' && Array.isArray(v) && v.length).map(([k]) => k);
check('Level 158 loads with nothing but one chicken', st.level.name === 'Level 158' && !st.spike && !st.spike2 && busy.length === 0 && st.chickens.length === 1, { busy, level: st.level, chickens: st.chickens.length });
r = await page.evaluate(() => {
    const m = window.__game.maze();
    return { width: m.width, depth: m.depth, farm: !!m.theme.farm, mud: m.caramelBlocks.size };
});
check('15 x 15 corridor cells (61 x 61 blocks), Farm World theme, no mud', r.width === 61 && r.depth === 61 && r.farm && r.mud === 0, r);
r = await page.evaluate(() => window.__sound?.tuneName);
check('its own tune: farmchicken', r === 'farmchicken', { r });
const chicken = st.chickens[0];
const hall = chicken.hall;
const alongX = hall.maxX - hall.minX > hall.maxZ - hall.minZ;
check('the chicken hallway: 5 corridor cells long (19 blocks), one corridor wide (3)', Math.max(hall.maxX - hall.minX, hall.maxZ - hall.minZ) === 19 && Math.min(hall.maxX - hall.minX, hall.maxZ - hall.minZ) === 3, hall);
check('she starts at home in her coop, outside the hallway', chicken.mode === 'home' && Math.abs(chicken.x - chicken.home.x) < 0.01 && Math.abs(chicken.z - chicken.home.z) < 0.01
    && !(chicken.x >= hall.minX && chicken.x <= hall.maxX && chicken.z >= hall.minZ && chicken.z <= hall.maxZ), chicken);

// The layout: one way through, every wrong way 3 deep (the coop isn't one),
// the hallway 5 straight path cells with only the coop opening off it, the
// coop off its first cell
const { LEVELS } = await import('../../js/levels.js');
const rows = LEVELS[157].layout;
const N = 15;
const at = (ch) => { for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return { x, y }; } return null; };
const S = at('S');
const D = at('D');
const cellOf = (p) => ({ i: Math.min(N - 1, Math.floor(p.x / 4)), j: Math.min(N - 1, Math.floor(p.y / 4)) });
const open = (i, j, di, dj) => rows[4 * j + 2 + 2 * dj][4 * i + 2 + 2 * di] !== '#';
const nb = (c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => c.i + di >= 0 && c.i + di < N && c.j + dj >= 0 && c.j + dj < N && open(c.i, c.j, di, dj)).map(([di, dj]) => ({ i: c.i + di, j: c.j + dj }));
const key = (c) => c.i + ',' + c.j;
const s0 = cellOf(S);
const d0 = cellOf(D);
const prev = new Map([[key(s0), null]]);
const queue = [s0];
while (queue.length) { const c = queue.shift(); for (const n of nb(c)) if (!prev.has(key(n))) { prev.set(key(n), c); queue.push(n); } }
const order = [];
for (let c = d0; c; c = prev.get(key(c))) order.unshift(key(c));
const path = new Set(order);
const hallCells = [];
const coopCells = [];
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (rows[4 * j + 2][4 * i + 2] === 'n') hallCells.push(key({ i, j }));
    if (rows[4 * j + 2][4 * i + 2] === 'o') coopCells.push(key({ i, j }));
}
const hallOrder = hallCells.map((k) => order.indexOf(k)).sort((a, b) => a - b);
const first = hallOrder[0];
const ij = (k) => k.split(',').map(Number);
const firstCell = ij(order[first]);
const lastCell = ij(order[first + 4]);
const beforeCell = ij(order[first - 1]);
const afterCell = ij(order[first + 5]);
const center = ([i, j]) => ({ x: 4 * i + 2.5, z: 4 * j + 2.5 });
const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
const along = { x: Math.sign(lastCell[0] - firstCell[0]), z: Math.sign(lastCell[1] - firstCell[1]) };
if (!ONLY || ONLY === 'layout') {
    let edges = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) edges += nb({ i, j }).length;
    edges /= 2;
    const depths = [];
    for (const k of path) {
        const [i, j] = ij(k);
        for (const n of nb({ i, j })) {
            if (path.has(key(n)) || coopCells.includes(key(n))) continue;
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
    check('path 104 cells, 40 wrong ways (plus the coop)', path.size === 104 && depths.length === 40, { path: path.size, wrong: depths.length });
    const straight = hallOrder.length === 5 && hallOrder.every((n, k) => n === first + k)
        && [0, 1, 2, 3].every((k) => { const [a, b] = [ij(order[first + k]), ij(order[first + k + 1])]; return b[0] - a[0] === along.x && b[1] - a[1] === along.z; });
    check('chicken hallway: 5 path cells in a straight line', straight, { hallOrder, first });
    const coop = coopCells.length === 1 ? ij(coopCells[0]) : null;
    const coopNb = coop ? nb({ i: coop[0], j: coop[1] }) : [];
    check('coop: one cell, a nook opening only onto the hallway\'s first cell', coop && coopNb.length === 1 && key(coopNb[0]) === order[first], { coop, coopNb, first: order[first] });
    const sideOpenings = hallOrder.map((n) => nb({ i: ij(order[n])[0], j: ij(order[n])[1] }).filter((x) => !path.has(key(x)) && !coopCells.includes(key(x))).length);
    check('nothing else opens off the hallway (no wrong ways in it)', sideOpenings.every((x) => x === 0), { sideOpenings });
    check('hallway in the middle part of the path', first > 20 && first + 4 < 90, { first });
}

// Walking straight through: she runs out and chases you, but at about 80%
// of walking speed, so you stay ahead and get out the far end; then she goes home
if (!ONLY || ONLY === 'chase') {
    r = await page.evaluate(([b, f, l, a]) => {
        const g = window.__game;
        g.restore();
        // Walk the path: before -> first -> last -> after, turning at each
        // corner (only where the path really turns)
        const points = [b, f, l, a];
        const yaw = (p, q) => Math.atan2(-(q.x - p.x), -(q.z - p.z));
        let leg = 0;
        g.teleport({ x: b.x, z: b.z, yaw: yaw(b, f) });
        g.clearEvents();
        g.setInput({ forward: true });
        let s;
        let chaseAt = null;
        const trace = [];
        for (let k = 0; k < 600; k++) {
            s = g.step(1);
            const next = points[leg + 1];
            if (leg < 2 && Math.hypot(s.pos.x - next.x, s.pos.z - next.z) < 0.4) {
                leg++;
                const now = yaw(points[leg - 1], points[leg]);
                const then = yaw(points[leg], points[leg + 1]);
                if (Math.abs(now - then) > 0.1) g.teleport({ x: next.x, z: next.z, yaw: then });
            }
            const c = s.chickens[0];
            if (chaseAt === null && g.events.some((e) => e.type === 'chicken' && e.what === 'chase')) chaseAt = Math.hypot(s.pos.x - c.x, s.pos.z - c.z);
            trace.push([s.pos.x, s.pos.z, c.x, c.z, c.mode]);
            if (Math.hypot(s.pos.x - a.x, s.pos.z - a.z) < 0.5) break;
        }
        g.clearInput();
        const out = g.step(1);
        const ouch = g.events.some((e) => e.type === 'spike');
        // Then she goes home
        let home = false;
        for (let k = 0; k < 600 && !home; k++) { g.step(1); home = g.events.some((e) => e.type === 'chicken' && e.what === 'home'); }
        const end = g.state().chickens[0];
        return { chaseAt, ouch, pos: out.pos, home, end, trace: trace.filter((_, k) => k % 10 === 0).slice(0, 30), sounds: [...new Set(g.events.filter((e) => e.type === 'sound').map((e) => e.name))] };
    }, [center(beforeCell), center(firstCell), center(lastCell), center(afterCell)]);
    check('walking in, she runs out and chases you (within about 2 corridor cells, 8 units)', r.chaseAt !== null && r.chaseAt <= 8.01, { chaseAt: r.chaseAt });
    check('keep walking: she never catches you; you get out the far end', !r.ouch && Math.hypot(r.pos.x - center(afterCell).x, r.pos.z - center(afterCell).z) < 1, r);
    check('once you leave the hallway she goes back home to her coop', r.home && r.end.mode === 'home' && Math.abs(r.end.x - r.end.home.x) < 0.01 && Math.abs(r.end.z - r.end.home.z) < 0.01, r.end);
    check('she clucks and flaps', r.sounds.includes('cluck') && r.sounds.includes('flap'), r.sounds);
    // She stays inside the hallway the whole time she chases
    const inside = r.trace.every(([, , x, z, mode]) => mode === 'home' || (x >= hall.minX - 0.01 && x <= hall.maxX + 0.01 && z >= hall.minZ - 0.01 && z <= hall.maxZ + 0.01) || (x >= Math.min(chicken.coop.minX, hall.minX) && x <= Math.max(chicken.coop.maxX, hall.maxX) && z >= Math.min(chicken.coop.minZ, hall.minZ) && z <= Math.max(chicken.coop.maxZ, hall.maxZ)));
    check('she stays in her coop and hallway', inside, r.trace.slice(0, 8));
}

// Her speed: about 80% of walking speed
if (!ONLY || ONLY === 'speed') {
    r = await page.evaluate(([f, l, yawAlong]) => {
        const g = window.__game;
        g.restore();
        // Wake her at the first cell, then stand at the far end so she runs
        // the hallway's length at you
        g.teleport({ x: f.x, z: f.z, yaw: yawAlong });
        g.step(1);
        g.teleport({ x: l.x, z: l.z, yaw: yawAlong });
        g.clearEvents();
        const speeds = [];
        let last = g.state().chickens[0];
        for (let k = 0; k < 200; k++) {
            const s = g.step(1);
            const c = s.chickens[0];
            if (g.events.some((e) => e.type === 'spike')) break;
            if (c.mode === 'chase') speeds.push(Math.hypot(c.x - last.x, c.z - last.z) / g.dt);
            last = c;
        }
        const walk = (() => {
            g.restore();
            const s0 = g.state();
            g.teleport({ x: s0.start.x, z: s0.start.z, yaw: -Math.PI / 2 });
            g.setInput({ forward: true });
            let lx = g.state().pos.x;
            let top = 0;
            for (let i = 0; i < 60; i++) { const s = g.step(1); top = Math.max(top, (s.pos.x - lx) / g.dt); lx = s.pos.x; }
            g.clearInput();
            return top;
        })();
        const moving = speeds.filter((v) => v > 0.1);
        return { speed: moving.length ? Math.max(...moving) : 0, n: moving.length, walk };
    }, [center(firstCell), center(lastCell), yawTo(center(firstCell), center(lastCell))]);
    check('she runs at about 80% of walking speed', Math.abs(r.speed / r.walk - 0.8) < 0.05, { speed: +r.speed.toFixed(2), walk: +r.walk.toFixed(2), ratio: +(r.speed / r.walk).toFixed(3) });
}

// Caught: stop in the hallway and she catches you
if (!ONLY || ONLY === 'catch') {
    r = await page.evaluate(([f, l, yawAlong]) => {
        const g = window.__game;
        g.restore();
        const mid = { x: (f.x + l.x) / 2, z: (f.z + l.z) / 2 };
        g.teleport({ x: f.x, z: f.z, yaw: yawAlong });
        g.clearEvents();
        g.step(1);
        g.teleport({ x: mid.x, z: mid.z, yaw: yawAlong });
        let s;
        let caughtAt = null;
        for (let k = 0; k < 600; k++) {
            s = g.step(1);
            if (g.events.some((e) => e.type === 'spike' && e.what === 'chicken')) { caughtAt = k * g.dt; break; }
        }
        const after = g.step(1);
        return { caughtAt, pos: after.pos, start: after.start, chicken: after.chickens[0], msg: g.text(), sounds: g.events.filter((e) => e.type === 'sound').map((e) => e.name) };
    }, [center(firstCell), center(lastCell), yawTo(center(firstCell), center(lastCell))]);
    check('standing still in her hallway: she catches you, back to the start', r.caughtAt !== null && Math.hypot(r.pos.x - r.start.x, r.pos.z - r.start.z) < 0.1, r);
    check('message: Ouch! The chicken caught you. Back to the start.; ouch sound', JSON.stringify(r.msg).includes('Ouch! The chicken caught you. Back to the start.') && r.sounds.includes('ouch'), r);
    check('on the reset she is straight back home in her coop', r.chicken.mode === 'home' && Math.abs(r.chicken.x - r.chicken.home.x) < 0.01 && Math.abs(r.chicken.z - r.chicken.home.z) < 0.01, r.chicken);
    // Standing just outside the hallway (in the path cell before it), close to her coop: she stays home
    r = await page.evaluate(([b]) => {
        const g = window.__game;
        g.restore();
        g.teleport({ x: b.x, z: b.z });
        g.clearEvents();
        g.step(300);
        return { chicken: g.state().chickens[0], ouch: g.events.some((e) => e.type === 'spike') };
    }, [center(beforeCell)]);
    check('outside her hallway she never comes out', r.chicken.mode === 'home' && !r.ouch, r);
    // Turn back out the way you came: she stops chasing and goes home
    r = await page.evaluate(([b, f, yawOut, yawAlong]) => {
        const g = window.__game;
        g.restore();
        g.teleport({ x: f.x, z: f.z, yaw: yawAlong });
        g.clearEvents();
        g.step(20);
        const chasing = g.state().chickens[0].mode;
        g.teleport({ x: b.x, z: b.z, yaw: yawOut });
        g.step(1);
        const mode = g.state().chickens[0].mode;
        let home = false;
        for (let k = 0; k < 600 && !home; k++) { g.step(1); home = g.state().chickens[0].mode === 'home'; }
        return { chasing, mode, home, ouch: g.events.some((e) => e.type === 'spike') };
    }, [center(beforeCell), center(firstCell), yawTo(center(firstCell), center(beforeCell)), yawTo(center(firstCell), center(lastCell))]);
    check('leaving the hallway the way you came: she goes back home', r.chasing === 'chase' && r.mode === 'back' && r.home && !r.ouch, r);
}

// Sound effects off: no cluck or flap
if (!ONLY || ONLY === 'sfx') {
    r = await page.evaluate(([f, yawAlong]) => {
        const g = window.__game;
        window.__sound.settings.sfx = false;
        g.restore();
        g.teleport({ x: f.x, z: f.z, yaw: yawAlong });
        g.clearEvents();
        g.step(60);
        window.__sound.settings.sfx = true;
        return { chase: g.events.filter((e) => e.type === 'chicken').length, sounds: g.events.filter((e) => e.type === 'sound' && (e.name === 'cluck' || e.name === 'flap')).length };
    }, [center(firstCell), yawTo(center(firstCell), center(lastCell))]);
    check('Sound effects off: no cluck or flap', r.chase >= 1 && r.sounds === 0, r);
}

if (!ONLY || ONLY === 'pause') {
    await page.evaluate(([f, l, yawAlong]) => {
        const g = window.__game;
        g.restore();
        g.teleport({ x: f.x, z: f.z, yaw: yawAlong });
        g.step(1);
        g.teleport({ x: l.x, z: l.z, yaw: yawAlong });
        g.step(40);
    }, [center(firstCell), center(lastCell), yawTo(center(firstCell), center(lastCell))]);
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    const a = await page.evaluate(() => ({ c: window.__game.state().chickens[0], paused: document.body.classList.contains('paused') }));
    await page.evaluate(() => window.__game.setRealtime(true));
    await page.waitForTimeout(2000);
    const b = await page.evaluate(() => window.__game.state().chickens[0]);
    await page.evaluate(() => window.__game.setRealtime(false));
    check('paused: the chicken stays frozen mid-chase', a.paused && a.c.mode === 'chase' && Math.abs(a.c.x - b.x) < 0.01 && Math.abs(a.c.z - b.z) < 0.01, { a, b });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    let paused = await page.evaluate(() => document.body.classList.contains('paused'));
    if (paused) { await page.keyboard.press('Space'); await page.waitForTimeout(150); paused = await page.evaluate(() => document.body.classList.contains('paused')); }
    console.log('unpaused:', !paused);
}

if (!ONLY || ONLY === 'shots') {
    // Coming up to the hallway: her coop by its first cell
    await page.evaluate(([b, yawIn]) => { const g = window.__game; g.restore(); g.teleport({ x: b.x, z: b.z, yaw: yawIn }); g.step(5); }, [center(beforeCell), yawTo(center(beforeCell), center(firstCell))]);
    await shot('coming');
    // Looking into the coop
    await page.evaluate(([f, h]) => { const g = window.__game; g.restore(); const c = g.state().chickens[0]; g.teleport({ x: f.x - (c.home.x - f.x) * 0.15, z: f.z - (c.home.z - f.z) * 0.15, yaw: Math.atan2(-(c.home.x - f.x), -(c.home.z - f.z)) }); g.step(1); g.render(); }, [center(firstCell)]);
    await shot('coop');
    // Running down the hallway, looking back at her chasing
    await page.evaluate(([f, l, yawAlong, yawBack]) => {
        const g = window.__game;
        g.restore();
        g.teleport({ x: f.x, z: f.z, yaw: yawAlong });
        g.setInput({ forward: true });
        g.step(55);
        g.clearInput();
        const s = g.state();
        g.teleport({ x: s.pos.x, z: s.pos.z, yaw: yawBack });
        g.render();
    }, [center(firstCell), center(lastCell), yawTo(center(firstCell), center(lastCell)), yawTo(center(lastCell), center(firstCell))]);
    await shot('chase');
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
    await page2.goto(BASE + '/?test=1&level=156', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
        return { escaped: s.escaped, items, title: document.getElementById('finish-title').textContent, chickens: g.state().chickens.length };
    });
    check('Level 157 door: You did it! Start Level 158 / Quit (no chicken in 157)', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 158' && r.items.includes('Quit') && r.chickens === 0, r);
    r = await page2.evaluate(() => {
        [...document.querySelectorAll('#menu-finish .item')].find((i) => i.dataset.act === 'next-level').click();
        return window.__game.state().level.name;
    });
    check('Start Level 158 starts Level 158', r === 'Level 158', { r });
    check('no page errors (prev)', errors.length === 0, errors);
}
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
