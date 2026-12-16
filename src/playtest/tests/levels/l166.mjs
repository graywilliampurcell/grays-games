// Level 166 checks (served on 9173): the Marching Toy Soldiers (and a Watching
// Teddy Bear)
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
await page.goto(BASE + '/?test=1&level=165', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l166-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && k !== 'soldiers' && k !== 'teddies' && Array.isArray(v) && v.length).map(([k]) => k);
check('Level 166 loads with exactly one line of Marching Toy Soldiers and one Watching Teddy Bear, nothing else', st.level.name === 'Level 166' && st.soldiers.length === 1 && st.teddies.length === 1 && !st.spike && busy.length === 0, { busy });
r = await page.evaluate(() => ({ width: window.__game.maze().width, toy: !!window.__game.maze().theme.toy, tune: window.__sound?.tuneName }));
check('16 x 16, Toy Workshop World theme, its own tune: toysoldiers', r.width === 65 && r.toy && r.tune === 'toysoldiers', r);
const L = st.soldiers[0];
const len = L.alongX ? L.maxX - L.minX : L.maxZ - L.minZ;
check('the soldiers\' hallway: 3 corridor cells along the path (11), the corridor\'s width (3), a gap 1.6 wide in the middle', len === 11 && L.width === 3 && Math.abs(L.gap[1] - L.gap[0] - 1.6) < 1e-9 && Math.abs(L.gap[0] - 0.7) < 1e-9, L);
const pt = (along, across) => (L.alongX ? { x: along, z: L.across0 + across } : { x: L.across0 + across, z: along });
const lo = L.alongX ? L.minX : L.minZ;
const hi = L.alongX ? L.maxX : L.maxZ;
const yawUp = L.alongX ? -Math.PI / 2 : Math.PI; // toward hi
const yawDown = yawUp + Math.PI;

if (!ONLY || ONLY === 'march') {
    r = await page.evaluate(({ near }) => {
        const g = window.__game;
        g.restore();
        g.teleport(near);
        g.clearEvents();
        const ss = [];
        for (let i = 0; i < Math.round(9 / g.dt); i++) { const s = g.step(1); if (i % 15 === 0) ss.push([Math.round(s.soldiers[0].s * 100) / 100, s.soldiers[0].facing]); }
        const steps = g.events.filter((e) => e.type === 'sound' && e.name === 'soldierStep').length;
        return { ss, steps, cycle: g.state().soldiers[0].cycle };
    }, { near: pt(lo - 3, 1.5) });
    const ss = r.ss.map((x) => x[0]);
    const span = Math.max(...ss) - Math.min(...ss);
    check('the line marches back and forth along its 3 cells, on its own (10.5 along, about 8.4 s there and back)', span > 10 && span <= 10.5 && Math.abs(r.cycle - 8.4) < 0.01 && r.ss.some((x) => x[1] === -1) && r.ss.some((x) => x[1] === 1), { span, cycle: r.cycle });
    check('"left, right" marching sounds', r.steps > 15, { steps: r.steps });
}

if (!ONLY || ONLY === 'hit') {
    // Standing still in the hallway beside the gap: the line marches into you
    r = await page.evaluate(({ p }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.teleport(p);
        for (let i = 0; i < Math.round(9 / g.dt); i++) { g.step(1); if (g.events.some((e) => e.type === 'soldiers')) break; }
        const m = document.getElementById('message');
        return { events: [...new Set(g.events.map((e) => e.type))], msg: m.hidden ? '' : m.textContent };
    }, { p: pt((lo + hi) / 2, 0.45) });
    check('standing in the line\'s way (not in the gap): Ouch! The toy soldiers got you. Back to the start.', r.events.includes('soldiers') && r.msg === 'Ouch! The toy soldiers got you. Back to the start.', r);
    // Standing in the gap: they march past, no Ouch
    r = await page.evaluate(({ p }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.teleport(p);
        g.step(Math.round(9 / g.dt));
        return [...new Set(g.events.map((e) => e.type))];
    }, { p: pt((lo + hi) / 2, 1.5) });
    check('standing in the gap\'s line: they march round you, no Ouch', !r.includes('soldiers'), { r });
    // Walking straight through along the middle (through the gap): safe, any time
    for (const [name, from, yaw, wait] of [['up', lo - 2, yawUp, 0], ['up later', lo - 2, yawUp, 3.1], ['down', hi + 2, yawDown, 1.7]]) {
        r = await page.evaluate(({ p, yaw, wait }) => {
            const g = window.__game;
            g.restore();
            g.step(Math.round(wait / g.dt));
            g.clearEvents();
            g.teleport({ ...p, yaw });
            g.setInput({ forward: true });
            let s;
            for (let i = 0; i < Math.round(2.2 / g.dt); i++) s = g.step(1);
            g.clearInput();
            return { events: [...new Set(g.events.map((e) => e.type))], pos: s.pos };
        }, { p: pt(from, 1.5), yaw, wait });
        const along = L.alongX ? r.pos.x : r.pos.z;
        check(`walking straight through the gap (${name}): out the other side, no Ouch`, !r.events.includes('soldiers') && (yaw === yawUp ? along > hi : along < lo), { ...r, along });
    }
    // Walking along the side: the line gets you
    r = await page.evaluate(({ p, yaw }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.teleport({ ...p, yaw });
        g.setInput({ forward: true });
        for (let i = 0; i < Math.round(2.2 / g.dt); i++) { g.step(1); if (g.events.some((e) => e.type === 'soldiers')) break; }
        g.clearInput();
        return [...new Set(g.events.map((e) => e.type))];
    }, { p: pt(lo - 2, 0.45), yaw: yawUp });
    check('walking through along the side (not the gap): Ouch', r.includes('soldiers'), { r });
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        g.step(60);
        const t0 = g.state().soldiers[0].time;
        g.maze().resetPlatform();
        return { t0, t1: g.state().soldiers[0].time };
    });
    check('a reset to the start doesn\'t change their march', r.t0 === r.t1 && r.t0 > 0, r);
}

// The Watching Teddy Bear is here too
if (!ONLY || ONLY === 'teddy') {
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        const t = g.state().teddies[0];
        g.teleport({ x: (t.minX + t.maxX) / 2, z: (t.minZ + t.maxZ) / 2 });
        g.step(2);
        const el = document.getElementById('countdown');
        return { shown: !el.hidden, text: el.textContent };
    });
    check('the Watching Teddy Bear watches its stretch (countdown 10)', r.shown && r.text === '10', r);
}

if (!ONLY || ONLY === 'shots') {
    for (const [name, wait] of [['soldiers-coming', 0.3], ['soldiers-close', 3.0]]) {
        await page.evaluate(({ p, yaw, wait }) => { const g = window.__game; g.restore(); g.step(Math.round(wait / g.dt)); g.teleport({ ...p, yaw }); g.step(1); }, { p: pt(hi + 0.6, 1.5), yaw: yawDown, wait });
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
    check('attic door: escape, More levels coming soon! with Quit (or Start Level 167 once it exists)', r.escaped && ((r.title === 'More levels coming soon!' && r.items.length === 1 && /Quit/.test(r.items[0])) || (r.title === 'You did it!' && r.items[0] === 'Start Level 167')), r);
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=164', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
    check('Level 165 door: You did it! Start Level 166 / Quit, and it starts Level 166', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 166' && r.next === 'Level 166', r);
}

if (!ONLY || ONLY === 'news') {
    const page3 = await browser.newPage({ viewport: { width: 1024, height: 640 } });
    page3.on('pageerror', (e) => errors.push(String(e)));
    await page3.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page3.evaluate(() => {
        localStorage.setItem('mazle.furthest', '164');
        localStorage.setItem('mazle.news', JSON.stringify({ told: [...Array(165).keys()], beaten: 164, fresh: [] }));
    });
    await page3.reload({ waitUntil: 'domcontentloaded' });
    await page3.waitForTimeout(1500);
    r = await page3.evaluate(() => {
        const news = document.getElementById('menu-news');
        return news && !news.hidden && !news.closest('[hidden]') ? news.innerText : '';
    });
    check('What\'s new: Level 166 is ready', /166/.test(r), { r });
}
check('no page errors (all)', errors.length === 0, errors);
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
