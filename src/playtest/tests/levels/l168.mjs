// Level 168 checks (served on 9173): two creaky floorboards, a Cobweb Block
// ride and a line of Marching Toy Soldiers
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
await page.goto(BASE + '/?test=1&level=167', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l168-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && k !== 'platforms' && k !== 'floorboards' && k !== 'soldiers' && Array.isArray(v) && v.length).map(([k]) => k);
check('Level 168 loads with exactly two creaky floorboards, one Cobweb Block ride and one line of soldiers, nothing else', st.level.name === 'Level 168' && st.platforms.length === 1 && st.platforms[0].cobweb && st.floorboards.length === 2 && st.soldiers.length === 1 && !st.spike && busy.length === 0, { busy, platforms: st.platforms.length });
r = await page.evaluate(() => ({ width: window.__game.maze().width, toy: !!window.__game.maze().theme.toy, tune: window.__sound?.tuneName }));
check('16 x 16, Toy Workshop World theme, its own tune: toyboards', r.width === 65 && r.toy && r.tune === 'toyboards', r);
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

// Both floorboards break; the soldiers let you through the gap
if (!ONLY || ONLY === 'board') {
    for (const k of [0, 1]) {
        r = await page.evaluate((k) => {
            const g = window.__game;
            g.restore();
            g.clearEvents();
            const b = g.state().floorboards[k];
            g.teleport({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 });
            g.step(2);
            return [...new Set(g.events.map((e) => e.type))];
        }, k);
        check(`creaky floorboard ${k + 1} breaks`, r.includes('floorboard'), { r });
    }
    const L = st.soldiers[0];
    const pt = (along, across) => (L.alongX ? { x: along, z: L.across0 + across } : { x: L.across0 + across, z: along });
    const lo = L.alongX ? L.minX : L.minZ;
    const hi = L.alongX ? L.maxX : L.maxZ;
    const yawUp = L.alongX ? -Math.PI / 2 : Math.PI;
    for (const [from, yaw, across, hurt] of [[lo - 2, yawUp, 1.5, false], [lo - 2, yawUp, 0.45, true]]) {
        r = await page.evaluate(({ p, yaw }) => {
            const g = window.__game;
            g.restore();
            g.clearEvents();
            g.teleport({ ...p, yaw });
            g.setInput({ forward: true });
            let s;
            for (let i = 0; i < Math.round(2.2 / g.dt); i++) { s = g.step(1); if (g.events.some((e) => e.type === 'soldiers')) break; }
            g.clearInput();
            const m = document.getElementById('message');
            return { events: [...new Set(g.events.map((e) => e.type))], msg: m.hidden ? '' : m.textContent, pos: s.pos };
        }, { p: pt(from, across), yaw });
        check(hurt ? 'soldiers: walking along the side gets an Ouch' : 'soldiers: walking straight through the gap is safe', hurt ? r.events.includes('soldiers') && r.msg === 'Ouch! The toy soldiers got you. Back to the start.' : !r.events.includes('soldiers') && (L.alongX ? r.pos.x : r.pos.z) > hi, r);
    }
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
    check('attic door: escape, More levels coming soon! with Quit (or Start Level 169 once it exists)', r.escaped && ((r.title === 'More levels coming soon!' && r.items.length === 1 && /Quit/.test(r.items[0])) || (r.title === 'You did it!' && r.items[0] === 'Start Level 169')), r);
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=166', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
    check('Level 167 door: You did it! Start Level 168 / Quit, and it starts Level 168', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 168' && r.next === 'Level 168', r);
}

if (!ONLY || ONLY === 'news') {
    const page3 = await browser.newPage({ viewport: { width: 1024, height: 640 } });
    page3.on('pageerror', (e) => errors.push(String(e)));
    await page3.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page3.evaluate(() => {
        localStorage.setItem('mazle.furthest', '166');
        localStorage.setItem('mazle.news', JSON.stringify({ told: [...Array(167).keys()], beaten: 166, fresh: [] }));
    });
    await page3.reload({ waitUntil: 'domcontentloaded' });
    await page3.waitForTimeout(1500);
    r = await page3.evaluate(() => {
        const news = document.getElementById('menu-news');
        return news && !news.hidden && !news.closest('[hidden]') ? news.innerText : '';
    });
    check('What\'s new: Level 168 is ready', /168/.test(r), { r });
}
check('no page errors (all)', errors.length === 0, errors);
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
