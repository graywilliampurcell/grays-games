// Level 151 checks (served on 9173): welcome to the Farm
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
await page.goto(BASE + '/?test=1&level=150', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l151-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

// Nothing to watch out for: every list of things in the state is empty
const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && Array.isArray(v) && v.length).map(([k]) => k);
check('Level 151 loads with no traps and no new things', st.level.name === 'Level 151' && !st.spike && !st.spike2 && busy.length === 0, { busy, level: st.level });
r = await page.evaluate(() => {
    const m = window.__game.maze();
    return { width: m.width, depth: m.depth, farm: !!m.theme.farm };
});
check('15 x 15 corridor cells (61 x 61 blocks), Farm World theme', r.width === 61 && r.depth === 61 && r.farm, r);
r = await page.evaluate(() => window.__sound?.tuneName);
check('its own tune: farmwelcome', r === 'farmwelcome', { r });

// The layout itself: one way through, start west and door east, every wrong way 3 deep
if (!ONLY || ONLY === 'layout') {
    const { LEVELS } = await import('../../js/levels.js');
    const level = LEVELS[150];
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
}

if (!ONLY || ONLY === 'shots') {
    await page.evaluate(() => { const g = window.__game; g.restore(); g.teleport({ yaw: -Math.PI / 2 }); g.step(10); });
    await shot('start');
    // Down the long start corridor toward the windmill and the far cornfields
    await page.evaluate(() => { const g = window.__game; g.restore(); g.teleport({ x: 2.5, yaw: -1.2 }); g.step(10); });
    await shot('far');
    // From the middle of the maze, looking each way
    for (const [name, yaw] of [['north', 0], ['east', -Math.PI / 2], ['south', Math.PI], ['west', Math.PI / 2]]) {
        await page.evaluate((yaw) => { const g = window.__game; g.restore(); g.teleport({ x: 30.5, z: 30.5, yaw }); g.step(10); }, yaw);
        await shot('middle-' + name);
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
        return { escaped: s.escaped, text: g.text(), golden: !!g.maze().golden };
    });
    check('brown door: escape, More levels coming soon! with Quit', r.escaped && JSON.stringify(r.text).includes('More levels coming soon!') && !r.golden, r);
    await shot('door-end');
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=149', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
        return { escaped: s.escaped, items, note: !document.getElementById('finish-note').hidden, title: document.getElementById('finish-title').textContent };
    });
    check('Level 150 finale: Start Farm World above Quit, no coming-soon line', r.escaped && r.items[0] === 'Start Farm World' && r.items.includes('Quit') && !r.note && r.title === 'You beat Mushroom Forest World!', r);
    await page2.screenshot({ path: `${SP}l151-l150-end.png` });
    r = await page2.evaluate(() => {
        [...document.querySelectorAll('#menu-finish .item')].find((i) => i.dataset.act === 'next-level').click();
        return window.__game.state().level.name;
    });
    check('Start Farm World starts Level 151', r === 'Level 151', { r });
    check('no page errors (prev)', errors.length === 0, errors);
}

if (!ONLY || ONLY === 'picker') {
    const page3 = await browser.newPage({ viewport: { width: 1024, height: 640 } });
    page3.on('pageerror', (e) => errors.push(String(e)));
    await page3.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page3.evaluate(() => { localStorage.setItem('mazle.furthest', '150'); });
    await page3.reload({ waitUntil: 'domcontentloaded' });
    await page3.waitForTimeout(1500);
    r = await page3.evaluate(() => {
        const ok = [...document.querySelectorAll('#menu-news .item, #menu-title .item')].find((i) => !i.closest('[hidden]') && (i.dataset.act === 'news-ok'));
        ok?.click();
        [...document.querySelectorAll('#menu-title .item')].find((i) => i.dataset.act === 'pick-level').click();
        return [...document.querySelectorAll('#world-grid .item')].map((i) => ({ text: i.innerText, cls: i.className }));
    });
    check('Pick a level: Farm World button (151) in its look', r.some((b) => b.text.startsWith('151') && b.cls.includes('look-farm')), r.slice(-3));
    await page3.screenshot({ path: `${SP}l151-picker.png` });
    check('no page errors (picker)', errors.length === 0, errors);
}
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
