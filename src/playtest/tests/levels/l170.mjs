// Level 170 checks (served on 9173): the Toy Workshop finale (three creaky
// floorboards, one of every Toy Workshop danger and the Cobweb Block ride;
// the attic door with glowing sparkles; confetti, the extra-long cheer and
// "You beat Toy Workshop World!")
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
await page.goto(BASE + '/?test=1&level=169', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l170-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

const WANT = ['floorboards', 'teddies', 'jacks', 'bigTeddies', 'soldiers', 'trains', 'platforms'];
const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && !WANT.includes(k) && Array.isArray(v) && v.length).map(([k]) => k);
const counts = Object.fromEntries(WANT.map((k) => [k, st[k]?.length ?? 0]));
counts.marbles = st.trains.filter((t) => t.marble).length;
check('Level 170 loads with 3 floorboards, 1 teddy, 1 jack, 1 Teddy Bear Wall, 1 soldiers line, 1 train + 1 marbles lane, 1 Cobweb Block, nothing else',
    st.level.name === 'Level 170' && counts.floorboards === 3 && counts.teddies === 1 && counts.jacks === 1 && counts.bigTeddies === 1 && counts.soldiers === 1
    && counts.trains === 2 && counts.marbles === 1 && counts.platforms === 1 && !st.spike && busy.length === 0, { counts, busy });
r = await page.evaluate(() => {
    const m = window.__game.maze();
    return { width: m.width, depth: m.depth, toy: !!m.theme.toy, tune: window.__sound?.tuneName, golden: m.golden, attic: m.attic, cobweb: !!m.platforms[0]?.cobweb, sparkles: m.doorSparkles?.sparks.length ?? 0 };
});
check('16 x 16, Toy Workshop World theme, its own tune: toyfinale', r.width === 65 && r.depth === 65 && r.toy && r.tune === 'toyfinale', r);
check('the exit is the attic door (not golden) with glowing sparkles; the platform is the Cobweb Block', !r.golden && r.attic && r.sparkles === 40 && r.cobweb, r);

if (!ONLY || ONLY === 'sparkles') {
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        const d = g.maze().doorSparkles;
        const snap = () => d.sparks.map((s) => [s.x, s.y, s.z]);
        const a = snap();
        g.step(30);
        const b = snap();
        const moved = a.filter((p, k) => Math.hypot(p[0] - b[k][0], p[1] - b[k][1], p[2] - b[k][2]) > 0.01).length;
        // all within the door's width, close to the floor and in front of the door
        g.step(600);
        const c = snap();
        const inFront = c.every(([x, y, z]) => Math.abs(x) < 1.6 && y >= 0 && y < 3 && z > 0 && z < 3);
        return { moved, inFront, sample: c.slice(0, 3) };
    });
    check('sparkles float out from under the door and drift in front of it', r.moved > 30 && r.inFront, r);
}

if (!ONLY || ONLY === 'floorboard') {
    const b = st.floorboards[0];
    r = await page.evaluate((b) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.teleport({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 });
        g.step(3);
        const m = document.getElementById('message');
        return { events: [...new Set(g.events.map((e) => e.type))], msg: m.hidden ? '' : m.textContent };
    }, b);
    check('a creaky floorboard still breaks under you (back to the start)', r.events.length > 0 && /Back to the start/.test(r.msg), r);
}

if (!ONLY || ONLY === 'shots') {
    await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        const d = g.maze().doorPosition;
        g.teleport({ x: d.x - 6, z: d.z, yaw: -Math.PI / 2 });
        g.step(60);
    });
    await shot('door');
    await page.evaluate(() => {
        const g = window.__game;
        const d = g.maze().doorPosition;
        g.teleport({ x: d.x - 2.4, z: d.z, yaw: -Math.PI / 2 });
        g.step(30);
    });
    await shot('door-close');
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
    check('finale: walk through the attic door, confetti, extra-long cheer, You beat Toy Workshop World!, More levels coming soon!, only Quit',
        fin.escaped && fin.ev.some((e) => e.startsWith('confetti')) && fin.calls.some((c) => c?.long) && fin.title === 'You beat Toy Workshop World!'
        && /More levels coming soon!/.test(fin.note ?? '') && fin.items.length === 1 && /Quit/.test(fin.items[0]), fin);
    await shot('finale');
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=168', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
    check('Level 169 door: You did it! Start Level 170 / Quit, and it starts Level 170', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 170' && r.next === 'Level 170', r);
}

if (!ONLY || ONLY === 'news') {
    const page3 = await browser.newPage({ viewport: { width: 1024, height: 640 } });
    page3.on('pageerror', (e) => errors.push(String(e)));
    await page3.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page3.evaluate(() => {
        localStorage.setItem('mazle.furthest', '168');
        localStorage.setItem('mazle.news', JSON.stringify({ told: [...Array(169).keys()], beaten: 168, fresh: [] }));
    });
    await page3.reload({ waitUntil: 'domcontentloaded' });
    await page3.waitForTimeout(1500);
    r = await page3.evaluate(() => {
        const news = document.getElementById('menu-news');
        return news && !news.hidden && !news.closest('[hidden]') ? news.innerText : '';
    });
    check('What\'s new: Level 170 is ready', /170/.test(r), { r });
}
check('no page errors (all)', errors.length === 0, errors);
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
