// Level 167 checks (served on 9173): the Teddy Bear Wall (and a
// Jack-in-the-Box)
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
await page.goto(BASE + '/?test=1&level=166', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l167-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && k !== 'bigTeddies' && k !== 'jacks' && Array.isArray(v) && v.length).map(([k]) => k);
check('Level 167 loads with exactly one Teddy Bear Wall and one Jack-in-the-Box, nothing else', st.level.name === 'Level 167' && st.bigTeddies.length === 1 && st.jacks.length === 1 && !st.spike && busy.length === 0, { busy });
r = await page.evaluate(() => ({ width: window.__game.maze().width, toy: !!window.__game.maze().theme.toy, tune: window.__sound?.tuneName }));
check('16 x 16, Toy Workshop World theme, its own tune: toybigteddy', r.width === 65 && r.toy && r.tune === 'toybigteddy', r);
const B = st.bigTeddies[0];
check('the Teddy Bear Wall fills one whole corridor cell (3 x 3)', B.maxX - B.minX === 3 && B.maxZ - B.minZ === 3, B);
// Its corridor runs east-west here (the path heading west through it)
const cz = (B.minZ + B.maxZ) / 2;
const east = { x: B.maxX + 2.2, z: cz, yaw: Math.PI / 2 };
const middle = { x: (B.minX + B.maxX) / 2, z: cz };

if (!ONLY || ONLY === 'cycle') {
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        g.teleport({});
        const log = [];
        let last = null;
        let t = 0;
        for (let i = 0; i < Math.round(12 / g.dt); i++) {
            const b = g.step(1).bigTeddies[0];
            t += g.dt;
            if (b.phase !== last) { log.push([b.phase, Math.round(t * 100) / 100]); last = b.phase; }
        }
        return { log, lift: g.state().bigTeddies[0] };
    });
    const at = (ph, n = 0) => r.log.filter((x) => x[0] === ph)[n]?.[1];
    const ok = Math.abs(at('up') - at('rising') - 0.7) < 0.05 && Math.abs(at('falling') - at('up') - 2) < 0.05 && Math.abs(at('down', 1) - at('falling') - 0.7) < 0.05 && Math.abs(at('rising', 1) - at('down', 1) - 2) < 0.05;
    check('it rises (0.7 s), waits up (2 s), comes down (0.7 s), waits down (2 s), on its own', ok, r.log);
}

if (!ONLY || ONLY === 'caught') {
    const run = (wait, from, forward, seconds) => page.evaluate(({ wait, from, forward, seconds }) => {
        const g = window.__game;
        g.restore();
        // wait until a phase begins, then a bit
        for (let i = 0; i < 900 && g.state().bigTeddies[0].phase !== wait.phase; i++) g.step(1);
        g.step(Math.round(wait.after / g.dt));
        g.clearEvents();
        g.teleport(from);
        if (forward) g.setInput({ forward: true });
        let s;
        for (let i = 0; i < Math.round(seconds / g.dt); i++) { s = g.step(1); if (g.events.some((e) => e.type === 'bigTeddy')) break; }
        g.clearInput();
        const m = document.getElementById('message');
        return { events: [...new Set(g.events.map((e) => e.type))], sounds: [...new Set(g.events.filter((e) => e.type === 'sound').map((e) => e.name))], msg: m.hidden ? '' : m.textContent, pos: s.pos };
    }, { wait, from, forward, seconds });
    r = await run({ phase: 'down', after: 0.1 }, east, true, 1.2);
    check('running into it while it\'s down: "dun dun DUNNN!", back to the start, no Ouch', r.events.includes('bigTeddy') && !r.events.includes('spike') && r.sounds.includes('dunDunDunn') && !r.sounds.includes('ouch') && r.msg === 'Dun dun DUNNN! The big teddy bear got you. Back to the start.', r);
    r = await run({ phase: 'up', after: 0.1 }, east, true, 1.2);
    check('running under it while it\'s up: through to the other side, nothing happens', !r.events.includes('bigTeddy') && r.pos.x < B.minX - 0.5, r);
    r = await run({ phase: 'up', after: 0.2 }, middle, false, 3);
    check('standing under it as it comes down: "dun dun DUNNN!", back to the start', r.events.includes('bigTeddy'), r);
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        g.step(60);
        const t0 = g.state().bigTeddies[0].time;
        g.maze().resetPlatform();
        return { t0, t1: g.state().bigTeddies[0].time };
    });
    check('a reset to the start doesn\'t change its cycle', r.t0 === r.t1 && r.t0 > 0, r);
}

// The Jack-in-the-Box is here too
if (!ONLY || ONLY === 'jack') {
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.step(Math.round(7.5 / g.dt));
        return g.events.filter((e) => e.type === 'jackPop').length;
    });
    check('the Jack-in-the-Box pops on its cycle', r >= 1, { r });
}

if (!ONLY || ONLY === 'shots') {
    for (const [name, phase, after] of [['bear-down', 'down', 0.5], ['bear-up', 'up', 0.5]]) {
        await page.evaluate(({ p, phase, after }) => { const g = window.__game; g.restore(); for (let i = 0; i < 900 && g.state().bigTeddies[0].phase !== phase; i++) g.step(1); g.step(Math.round(after / g.dt)); g.teleport(p); g.step(1); }, { p: { x: B.maxX + 4.5, z: cz, yaw: Math.PI / 2 }, phase, after });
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
    check('attic door: escape, More levels coming soon! with Quit (or Start Level 168 once it exists)', r.escaped && ((r.title === 'More levels coming soon!' && r.items.length === 1 && /Quit/.test(r.items[0])) || (r.title === 'You did it!' && r.items[0] === 'Start Level 168')), r);
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=165', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
    check('Level 166 door: You did it! Start Level 167 / Quit, and it starts Level 167', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 167' && r.next === 'Level 167', r);
}

if (!ONLY || ONLY === 'news') {
    const page3 = await browser.newPage({ viewport: { width: 1024, height: 640 } });
    page3.on('pageerror', (e) => errors.push(String(e)));
    await page3.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page3.evaluate(() => {
        localStorage.setItem('mazle.furthest', '165');
        localStorage.setItem('mazle.news', JSON.stringify({ told: [...Array(166).keys()], beaten: 165, fresh: [] }));
    });
    await page3.reload({ waitUntil: 'domcontentloaded' });
    await page3.waitForTimeout(1500);
    r = await page3.evaluate(() => {
        const news = document.getElementById('menu-news');
        return news && !news.hidden && !news.closest('[hidden]') ? news.innerText : '';
    });
    check('What\'s new: Level 167 is ready', /167/.test(r), { r });
}
check('no page errors (all)', errors.length === 0, errors);
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
