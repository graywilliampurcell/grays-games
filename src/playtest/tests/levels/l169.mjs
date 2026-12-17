// Level 169 checks (served on 9173): Rolling Marbles (and a Midnight Toy
// Train)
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
await page.goto(BASE + '/?test=1&level=168', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l169-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && k !== 'trains' && Array.isArray(v) && v.length).map(([k]) => k);
const marbles = st.trains.filter((t) => t.marble);
const trains = st.trains.filter((t) => !t.marble);
check('Level 169 loads with exactly one Rolling Marbles lane and one Midnight Toy Train, nothing else', st.level.name === 'Level 169' && marbles.length === 1 && trains.length === 1 && !st.spike && busy.length === 0, { busy });
r = await page.evaluate(() => ({ width: window.__game.maze().width, toy: !!window.__game.maze().theme.toy, tune: window.__sound?.tuneName }));
check('16 x 16, Toy Workshop World theme, its own tune: toymarbles', r.width === 65 && r.toy && r.tune === 'toymarbles', r);
const M = marbles[0];
const mMid = M.alongX ? (M.minZ + M.maxZ) / 2 : (M.minX + M.maxX) / 2;
const mAt = (a, c = mMid) => (M.alongX ? { x: a, z: c } : { x: c, z: a });
const crossing = mAt((M.lo + M.hi) / 2);
const yawCross = M.alongX ? Math.PI : -Math.PI / 2;
const mi = st.trains.indexOf(M);
const ti = 1 - mi;
check('the marbles\' lane: 5 corridor cells long (19), 3 wide, the path crossing its middle', M.hi - M.lo === 19 && (M.alongX ? M.maxZ - M.minZ : M.maxX - M.minX) === 3, M);

if (!ONLY || ONLY === 'marbles') {
    r = await page.evaluate(({ near, mi }) => {
        const g = window.__game;
        g.restore();
        g.teleport(near);
        g.clearEvents();
        const outs = [];
        let last = null;
        let t = 0;
        for (let i = 0; i < Math.round(10 / g.dt); i++) {
            const m = g.step(1).trains[mi];
            t += g.dt;
            // a new ball: back at the high end
            if (last !== null && m.s < last - 5) outs.push(Math.round(t * 100) / 100);
            last = m.s;
        }
        return { outs, rumbles: g.events.filter((e) => e.type === 'sound' && e.name === 'marbleRumble').length, runTime: g.state().trains[mi].runTime };
    }, { near: M.alongX ? { x: crossing.x, z: crossing.z - 2.6 } : { x: crossing.x + 2.6, z: crossing.z }, mi });
    check('one ball every 3 s, rolling the lane at about walking speed (7), with a low rumble', r.outs.length >= 3 && Math.abs(r.outs[1] - r.outs[0] - 3) < 0.05 && Math.abs(r.runTime - 21 / 7) < 0.02 && r.rumbles > 10, r);
    r = await page.evaluate(({ p, mi }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.teleport(p);
        for (let i = 0; i < Math.round(4 / g.dt); i++) { g.step(1); if (g.events.some((e) => e.type === 'marble')) break; }
        const m = document.getElementById('message');
        return { events: [...new Set(g.events.map((e) => e.type))], msg: m.hidden ? '' : m.textContent };
    }, { p: crossing, mi });
    check('standing in the lane: Ouch! A marble hit you. Back to the start.', r.events.includes('marble') && r.msg === 'Ouch! A marble hit you. Back to the start.', r);
    r = await page.evaluate(({ p, yaw, alongX, mi }) => {
        const g = window.__game;
        g.restore();
        const mid = alongX ? p.x : p.z;
        for (let i = 0; i < 900; i++) { const m = g.step(1).trains[mi]; if (m.out && m.s - 1 > mid + 1.6) break; }
        g.clearEvents();
        const back = alongX ? { x: p.x, z: p.z - 2.6 } : { x: p.x + 2.6, z: p.z };
        g.teleport({ ...back, yaw });
        g.setInput({ forward: true });
        let s;
        for (let i = 0; i < Math.round(0.9 / g.dt); i++) s = g.step(1);
        g.clearInput();
        return { events: [...new Set(g.events.map((e) => e.type))], pos: s.pos, start: back };
    }, { p: crossing, yaw: yawCross, alongX: M.alongX, mi });
    const moved = Math.hypot(r.pos.x - r.start.x, r.pos.z - r.start.z);
    check('let a ball pass, then run across: no Ouch', !r.events.includes('marble') && moved > 5, { ...r, moved });
}

if (!ONLY || ONLY === 'train') {
    const T = st.trains[ti];
    const tMid = T.alongX ? (T.minZ + T.maxZ) / 2 : (T.minX + T.maxX) / 2;
    const tc = T.alongX ? { x: (T.lo + T.hi) / 2, z: tMid } : { x: tMid, z: (T.lo + T.hi) / 2 };
    r = await page.evaluate(({ p, ti }) => {
        const g = window.__game;
        g.restore();
        for (let i = 0; i < 600 && !g.state().trains[ti].warn; i++) g.step(1);
        g.clearEvents();
        g.teleport(p);
        for (let i = 0; i < Math.round(4 / g.dt); i++) { g.step(1); if (g.events.some((e) => e.type === 'train')) break; }
        return { events: [...new Set(g.events.map((e) => e.type))] };
    }, { p: tc, ti });
    check('the toy train works here too: whistle, then it hits you if you stand in its way', r.events.includes('trainWhistle') || r.events.includes('train'), r);
    check('the toy train hits', r.events.includes('train'), r);
}

if (!ONLY || ONLY === 'shots') {
    for (const [name, after] of [['marble-coming', 0.6], ['marble-close', 1.15]]) {
        await page.evaluate(({ p, yaw, after, mi }) => {
            const g = window.__game;
            g.restore();
            let last = g.state().trains[mi].s;
            for (let i = 0; i < 600; i++) { const s = g.step(1).trains[mi].s; if (s < last - 5) break; last = s; }
            g.step(Math.round(after / g.dt));
            g.teleport({ ...p, yaw });
            g.step(1);
        }, { p: mAt(M.hi - 1.5), yaw: M.alongX ? Math.PI / 2 : 0, after, mi });
        await shot(name);
    }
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
    check('attic door: escape, More levels coming soon! with Quit (or Start Level 170 once it exists)', r.escaped && ((r.title === 'More levels coming soon!' && r.items.length === 1 && /Quit/.test(r.items[0])) || (r.title === 'You did it!' && r.items[0] === 'Start Level 170')), r);
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=167', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
    check('Level 168 door: You did it! Start Level 169 / Quit, and it starts Level 169', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 169' && r.next === 'Level 169', r);
}

if (!ONLY || ONLY === 'news') {
    const page3 = await browser.newPage({ viewport: { width: 1024, height: 640 } });
    page3.on('pageerror', (e) => errors.push(String(e)));
    await page3.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page3.evaluate(() => {
        localStorage.setItem('mazle.furthest', '167');
        localStorage.setItem('mazle.news', JSON.stringify({ told: [...Array(168).keys()], beaten: 167, fresh: [] }));
    });
    await page3.reload({ waitUntil: 'domcontentloaded' });
    await page3.waitForTimeout(1500);
    r = await page3.evaluate(() => {
        const news = document.getElementById('menu-news');
        return news && !news.hidden && !news.closest('[hidden]') ? news.innerText : '';
    });
    check('What\'s new: Level 169 is ready', /169/.test(r), { r });
}
check('no page errors (all)', errors.length === 0, errors);
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
