// Level 165 checks (served on 9173): the Midnight Toy Train (and one Cobweb Block ride)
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
await page.goto(BASE + '/?test=1&level=164', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l165-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && k !== 'platforms' && k !== 'trains' && Array.isArray(v) && v.length).map(([k]) => k);
check('Level 165 loads with exactly one Midnight Toy Train and one Cobweb Block ride, nothing else', st.level.name === 'Level 165' && st.platforms.length === 1 && st.platforms[0].cobweb && st.trains.length === 1 && !st.spike && busy.length === 0, { busy, platforms: st.platforms.length, trains: st.trains.length });
r = await page.evaluate(() => ({ width: window.__game.maze().width, toy: !!window.__game.maze().theme.toy, tune: window.__sound?.tuneName }));
check('16 x 16, Toy Workshop World theme, its own tune: toytrain', r.width === 65 && r.toy && r.tune === 'toytrain', r);
const P = st.platforms[0];
const G = P.gap;
const LEN = 2.4;
const width = P.alongX ? G.maxZ - G.minZ : G.maxX - G.minX;
// Along the hole from its start side (u = 0 at the start side's edge, P.span at the far edge)
const startLow = P.startAt < P.span / 2;
const pt = (u, a = width / 2) => {
    const along = startLow ? u : P.span - u;
    return P.alongX ? { x: G.minX + along, z: G.minZ + a } : { x: G.minX + a, z: G.minZ + along };
};
const sign = startLow ? 1 : -1;
const yawAcross = P.alongX ? (sign > 0 ? -Math.PI / 2 : Math.PI / 2) : sign > 0 ? Math.PI : 0;
const yawBack = yawAcross + Math.PI;
check('the hole: 3 corridor cells long (11), the whole corridor wide; the block starts at the start side\'s edge', P.span === 11 && width === 3 && P.at === P.startAt, { span: P.span, width, at: P.at, startAt: P.startAt });

// The cycle: waits about 1.5 s at each edge, slides across at Level 17's platform speed
if (!ONLY || ONLY === 'cycle') {
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        g.teleport({});
        const changes = [];
        let last = null;
        let t = 0;
        for (let i = 0; i < Math.round(10 / g.dt); i++) {
            const s = g.step(1);
            t += g.dt;
            const p = s.platforms[0];
            if (p.phase !== last) { changes.push([p.phase, Math.round(t * 100) / 100, p.at]); last = p.phase; }
        }
        return { changes, speed: g.state().platforms[0].speed };
    });
    const c = r.changes;
    const crossTime = 8.6 / r.speed;
    const ok = c[0][0] === 'rest' && c[1][0] === 'cross' && Math.abs(c[1][1] - 1.5) < 0.05 && c[2][0] === 'rest' && Math.abs(c[2][1] - (1.5 + crossTime)) < 0.06 && c[3][0] === 'cross' && Math.abs(c[3][1] - (3 + crossTime)) < 0.08;
    check('waits 1.5 s, slides across (at Level 17\'s speed, 6), waits 1.5 s, slides back, on its own', ok && r.speed === 6, r);
}

// Riding it: step on while it waits at the near edge, ride, step off at the far edge
if (!ONLY || ONLY === 'ride') {
    r = await page.evaluate(({ on, yaw, startLow, span }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.teleport({ ...on, yaw });
        let s;
        for (let i = 0; i < Math.round(4 / g.dt); i++) { s = g.step(1); if (s.platforms[0].phase === 'rest' && s.platforms[0].at !== s.platforms[0].startAt) break; }
        const arrived = { at: s.platforms[0].at, pos: s.pos };
        g.setInput({ forward: true });
        for (let i = 0; i < Math.round(0.8 / g.dt); i++) s = g.step(1);
        g.clearInput();
        const p = s.platforms[0];
        const along = p.alongX ? s.pos.x - p.gap.minX : s.pos.z - p.gap.minZ;
        return { arrived, along, beyond: startLow ? along > span : along < 0, events: [...new Set(g.events.map((e) => e.type))] };
    }, { on: pt(1.2), yaw: yawAcross, startLow, span: P.span });
    check('ride across: carried to the far edge, step off onto the floor beyond, no Ouch', r.beyond && !r.events.includes('fall') && !r.events.includes('cobweb'), r);
}

// Walking off it while it's moving: off the front into the hole (fall), off the back into the cobweb
if (!ONLY || ONLY === 'off') {
    const offWhileMoving = async (forward) => page.evaluate(({ on, yaw, forward }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.teleport({ ...on, yaw });
        for (let i = 0; i < Math.round(3 / g.dt) && g.state().platforms[0].phase !== 'cross'; i++) g.step(1);
        g.step(Math.round(0.3 / g.dt));
        g.setInput(forward ? { forward: true } : { back: true });
        let s;
        for (let i = 0; i < Math.round(1.2 / g.dt); i++) { s = g.step(1); if (g.events.some((e) => e.type === 'fall' || e.type === 'cobweb')) break; }
        g.clearInput();
        const m = document.getElementById('message');
        return { events: [...new Set(g.events.map((e) => e.type))], msg: m.hidden ? '' : m.textContent, at: s.platforms[0].at };
    }, { on: pt(1.2), yaw: yawAcross, forward });
    r = await offWhileMoving(true);
    check('walking off the front while it moves: Ouch! You fell. Back to the start.', r.events.includes('fall') && r.msg === 'Ouch! You fell. Back to the start.', r);
    r = await offWhileMoving(false);
    check('walking off the back while it moves: Ouch! You got stuck in the cobweb. Back to the start.', r.events.includes('cobweb') && r.msg === 'Ouch! You got stuck in the cobweb. Back to the start.', r);
}

// Into the hole where the block isn't: from the far side (block at the start side) a fall;
// from the start side while the block is away: the cobweb
if (!ONLY || ONLY === 'hole') {
    r = await page.evaluate(({ far, yawBack }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.teleport({ ...far, yaw: yawBack });
        g.setInput({ forward: true });
        for (let i = 0; i < Math.round(1 / g.dt); i++) { g.step(1); if (g.events.some((e) => e.type === 'fall' || e.type === 'cobweb')) break; }
        g.clearInput();
        return [...new Set(g.events.map((e) => e.type))];
    }, { far: pt(P.span + 1), yawBack });
    check('from the far side into the hole (the block at the other edge): a fall', r.includes('fall') && !r.includes('cobweb'), { r });
    r = await page.evaluate(({ near, yaw }) => {
        const g = window.__game;
        g.restore();
        for (let i = 0; i < Math.round(4 / g.dt) && !(g.state().platforms[0].phase === 'cross' && g.state().platforms[0].at !== g.state().platforms[0].startAt); i++) g.step(1);
        g.step(Math.round(0.5 / g.dt));
        g.clearEvents();
        g.teleport({ ...near, yaw });
        g.setInput({ forward: true });
        for (let i = 0; i < Math.round(1 / g.dt); i++) { g.step(1); if (g.events.some((e) => e.type === 'fall' || e.type === 'cobweb')) break; }
        g.clearInput();
        return [...new Set(g.events.map((e) => e.type))];
    }, { near: pt(-1), yaw: yawAcross });
    check('from the start side into the hole behind the block: the cobweb', r.includes('cobweb') && !r.includes('fall'), { r });
}

// Any reset: back to its start edge, its cycle from the start
if (!ONLY || ONLY === 'reset') {
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        g.step(Math.round(3.5 / g.dt));
        const away = g.state().platforms[0];
        g.maze().resetPlatform();
        const back = g.state().platforms[0];
        return { awayAt: away.at, backAt: back.at, startAt: back.startAt, phase: back.phase, time: back.time };
    });
    check('a reset sends it back to its start edge, waiting', r.awayAt !== r.startAt && r.backAt === r.startAt && r.phase === 'rest' && r.time === 0, r);
}

// The Midnight Toy Train
const T = st.trains[0];
const tMid = T.alongX ? (T.minZ + T.maxZ) / 2 : (T.minX + T.maxX) / 2;
const tAt = (a, c = tMid) => (T.alongX ? { x: a, z: c } : { x: c, z: a });
const crossing = tAt((T.lo + T.hi) / 2);
// Walking across the hallway: along the path, across the train's way
const yawCross = T.alongX ? Math.PI : -Math.PI / 2;
check('the train hallway: 5 corridor cells long (19), 3 wide, the path crossing its middle', T.hi - T.lo === 19 && (T.alongX ? T.maxZ - T.minZ : T.maxX - T.minX) === 3, T);

if (!ONLY || ONLY === 'train') {
    r = await page.evaluate(({ near }) => {
        const g = window.__game;
        g.restore();
        g.teleport(near);
        g.clearEvents();
        const log = [];
        let t = 0;
        let last = null;
        for (let i = 0; i < Math.round(12 / g.dt); i++) {
            const s = g.step(1);
            t += g.dt;
            const tr = s.trains[0];
            const now = tr.out ? 'out' : tr.warn ? 'warn' : 'hidden';
            if (now !== last) { log.push([now, Math.round(t * 100) / 100]); last = now; }
        }
        const whistles = g.events.filter((e) => e.type === 'trainWhistle').length;
        const chugs = g.events.filter((e) => e.type === 'sound' && e.name === 'trainChug').length;
        const whistleSounds = g.events.filter((e) => e.type === 'sound' && e.name === 'trainWhistle').length;
        return { log, whistles, chugs, whistleSounds, runTime: g.state().trains[0].runTime };
    }, { near: T.alongX ? { x: crossing.x, z: crossing.z - 2.6 } : { x: crossing.x + 2.6, z: crossing.z } });
    const outs = r.log.filter((x) => x[0] === 'out' && x[1] > 0.1).map((x) => x[1]);
    const warns = r.log.filter((x) => x[0] === 'warn' && x[1] > 0.1).map((x) => x[1]);
    const ok = outs.length >= 2 && Math.abs(outs[1] - outs[0] - 5) < 0.05 && warns.filter((w) => w < 10).every((w) => outs.some((o) => Math.abs(o - w - 1.5) < 0.05)) && warns.length >= 2;
    check('a train every 5 s, whistling 1.5 s before it comes out, about walking speed (7)', ok && Math.abs(r.runTime - 21.6 / 7) < 0.02, r);
    check('"toot toot!" each time, "chugga-chugga" while it runs', r.whistles >= 2 && r.whistleSounds >= 2 && r.chugs > 20, r);
}

if (!ONLY || ONLY === 'hit') {
    r = await page.evaluate(({ p, yaw }) => {
        const g = window.__game;
        g.restore();
        // wait in the crossing from the whistle on
        for (let i = 0; i < 600 && !g.state().trains[0].warn; i++) g.step(1);
        g.clearEvents();
        g.teleport({ ...p, yaw });
        let s;
        for (let i = 0; i < Math.round(4 / g.dt); i++) { s = g.step(1); if (g.events.some((e) => e.type === 'train')) break; }
        const m = document.getElementById('message');
        return { events: [...new Set(g.events.map((e) => e.type))], msg: m.hidden ? '' : m.textContent, s: s.trains[0].s };
    }, { p: crossing, yaw: yawCross });
    check('standing in its way: Ouch! The toy train hit you. Back to the start.', r.events.includes('train') && r.msg === 'Ouch! The toy train hit you. Back to the start.', r);
    // Let it pass, then run across: safe
    r = await page.evaluate(({ p, yaw, alongX }) => {
        const g = window.__game;
        g.restore();
        const mid = alongX ? p.x : p.z;
        for (let i = 0; i < 900; i++) { const t = g.step(1).trains[0]; if (t.out && t.s - 1.3 > mid + 1.6) break; }
        g.clearEvents();
        const back = alongX ? { x: p.x, z: p.z - 2.6 } : { x: p.x + 2.6, z: p.z };
        g.teleport({ ...back, yaw });
        g.setInput({ forward: true });
        let s;
        for (let i = 0; i < Math.round(0.9 / g.dt); i++) s = g.step(1);
        g.clearInput();
        return { events: [...new Set(g.events.map((e) => e.type))], pos: s.pos, start: back };
    }, { p: crossing, yaw: yawCross, alongX: T.alongX });
    const moved = Math.hypot(r.pos.x - r.start.x, r.pos.z - r.start.z);
    check('let it pass, then run across: no Ouch', !r.events.includes('train') && moved > 5, { ...r, moved });
    // Standing beside the track in the hallway's end corner: the train is
    // narrower than the hallway, but the hallway's ends are its tunnels
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        const t0 = g.state().trains[0].time;
        g.step(30);
        g.maze().resetPlatform();
        return { before: t0, after: g.state().trains[0].time };
    });
    check('a reset to the start doesn\'t change the train\'s cycle', r.after > r.before, r);
}

if (!ONLY || ONLY === 'shots') {
    await page.evaluate(({ p, yaw }) => { const g = window.__game; g.restore(); g.teleport({ ...p, yaw }); g.step(10); }, { p: pt(-2.5), yaw: yawAcross });
    await shot('block-waiting');
    await page.evaluate(({ p, yaw }) => {
        const g = window.__game;
        g.restore();
        g.teleport({ ...p, yaw });
        for (let i = 0; i < 600 && g.state().platforms[0].phase !== 'cross'; i++) g.step(1);
        g.step(Math.round(0.9 / g.dt));
    }, { p: pt(-2.5), yaw: yawAcross });
    await shot('block-sliding-web');
    // Looking down into the hole at the manager
    await page.evaluate(({ p, yaw }) => {
        const g = window.__game;
        g.restore();
        for (let i = 0; i < 600 && g.state().platforms[0].phase !== 'cross'; i++) g.step(1);
        for (let i = 0; i < 600 && g.state().platforms[0].phase !== 'rest'; i++) g.step(1);
        g.teleport({ ...p, yaw });
        g.step(3);
    }, { p: pt(P.span + 0.6), yaw: yawBack });
    await shot('hole-down');
    await page.evaluate(({ p, yaw }) => {
        const g = window.__game;
        g.restore();
        for (let i = 0; i < 600 && !g.state().trains[0].warn; i++) g.step(1);
        g.step(Math.round(1.2 / g.dt));
        g.teleport({ ...p, yaw });
        g.step(1);
    }, { p: tAt(T.lo + 9.5, tMid), yaw: T.alongX ? Math.PI / 2 : 0 });
    await shot('train-glow');
    await page.evaluate(({ p, yaw }) => {
        const g = window.__game;
        g.restore();
        for (let i = 0; i < 600 && !g.state().trains[0].warn; i++) g.step(1);
        g.step(Math.round(1.5 / g.dt) + 20);
        g.teleport({ ...p, yaw });
        g.step(1);
    }, { p: tAt(T.lo + 9.5, tMid), yaw: T.alongX ? Math.PI / 2 : 0 });
    await shot('train-coming');
    await page.evaluate(({ p, yaw }) => {
        const g = window.__game;
        g.restore();
        for (let i = 0; i < 600 && !g.state().trains[0].warn; i++) g.step(1);
        g.step(Math.round(1.5 / g.dt) + 70);
        g.teleport({ ...p, yaw });
        g.step(1);
    }, { p: crossing, yaw: T.alongX ? -Math.PI / 2 : Math.PI });
    await shot('train-passing');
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
        const items = [...document.querySelectorAll('#menu-finish .item')].filter((e) => !e.hidden).map((e) => e.textContent);
        return { escaped: s.escaped, title: document.getElementById('finish-title').textContent, items };
    });
    check('attic door: escape, More levels coming soon! with Quit (or Start Level 166 once it exists)', r.escaped && ((r.title === 'More levels coming soon!' && r.items.length === 1 && /Quit/.test(r.items[0])) || (r.title === 'You did it!' && r.items[0] === 'Start Level 166')), r);
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=163', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
        [...document.querySelectorAll('#menu-finish .item')].find((i) => i.dataset.act === 'next-level')?.click();
        return { escaped: s.escaped, items, title: document.getElementById('finish-title').textContent, next: g.state().level.name };
    });
    check('Level 164 door: You did it! Start Level 165 / Quit, and it starts Level 165', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 165' && r.next === 'Level 165', r);
}

if (!ONLY || ONLY === 'news') {
    const page3 = await browser.newPage({ viewport: { width: 1024, height: 640 } });
    page3.on('pageerror', (e) => errors.push(String(e)));
    await page3.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page3.evaluate(() => {
        localStorage.setItem('mazle.furthest', '163');
        localStorage.setItem('mazle.news', JSON.stringify({ told: [...Array(164).keys()], beaten: 163, fresh: [] }));
    });
    await page3.reload({ waitUntil: 'domcontentloaded' });
    await page3.waitForTimeout(1500);
    r = await page3.evaluate(() => {
        const news = document.getElementById('menu-news');
        return news && !news.hidden && !news.closest('[hidden]') ? news.innerText : '';
    });
    check('What\'s new: Level 165 is ready', /165/.test(r), { r });
}
check('no page errors (all)', errors.length === 0, errors);
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
