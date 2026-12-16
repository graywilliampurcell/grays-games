// Level 161 checks (served on 9173): welcome to Toy Workshop World, the
// first creaky floorboard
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
await page.goto(BASE + '/?test=1&level=160', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l161-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

// Exactly one creaky floorboard, nothing else
const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && k !== 'floorboards' && Array.isArray(v) && v.length).map(([k]) => k);
check('Level 161 loads with exactly one creaky floorboard and nothing else', st.level.name === 'Level 161' && st.floorboards.length === 1 && !st.floorboards[0].broken && !st.spike && !st.spike2 && busy.length === 0, { busy, floorboards: st.floorboards });
r = await page.evaluate(() => {
    const m = window.__game.maze();
    return { width: m.width, depth: m.depth, toy: !!m.theme.toy };
});
check('16 x 16 corridor cells (65 x 65 blocks), Toy Workshop World theme', r.width === 65 && r.depth === 65 && r.toy, r);
r = await page.evaluate(() => window.__sound?.tuneName);
check('its own tune: toywelcome', r === 'toywelcome', { r });
const board = st.floorboards[0];

// The layout itself: one way through, start west and door east, every wrong
// way 3 deep, the board on a straight path cell along one side wall
if (!ONLY || ONLY === 'layout') {
    const { LEVELS } = await import('../../js/levels.js');
    const level = LEVELS[160];
    const rows = level.layout;
    const N = 16;
    const at = (ch) => { for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return { x, y }; } return null; };
    const S = at('S');
    const D = at('D');
    const cellOf = (p) => ({ i: Math.min(N - 1, Math.floor(p.x / 4)), j: Math.min(N - 1, Math.floor(p.y / 4)) });
    const s = cellOf(S);
    const d = cellOf(D);
    const open = (i, j, di, dj) => rows[4 * j + 2 + 2 * dj][4 * i + 2 + 2 * di] !== '#';
    const nb = (c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => c.i + di >= 0 && c.i + di < N && c.j + dj >= 0 && c.j + dj < N && open(c.i, c.j, di, dj)).map(([di, dj]) => ({ i: c.i + di, j: c.j + dj }));
    const key = (c) => c.i + ',' + c.j;
    let edges = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) edges += nb({ i, j }).length;
    edges /= 2;
    const prev = new Map([[key(s), null]]);
    const queue = [s];
    while (queue.length) { const c = queue.shift(); for (const n of nb(c)) if (!prev.has(key(n))) { prev.set(key(n), c); queue.push(n); } }
    const pathList = [];
    for (let c = d; c; c = prev.get(key(c))) pathList.unshift(c);
    const path = new Set(pathList.map(key));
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
    check('path 118 cells, 46 wrong ways', path.size === 118 && depths.length === 46, { path: path.size, wrong: depths.length });
    // The board's 'w' blocks: 3 in a row along one side wall of one path cell
    const ws = [];
    rows.forEach((row, z) => [...row].forEach((ch, x) => { if (ch === 'w') ws.push({ x, z }); }));
    const cells = [...new Set(ws.map((b) => key(cellOf({ x: b.x, y: b.z }))))];
    const n = pathList.findIndex((c) => key(c) === cells[0]);
    const straight = n > 1 && n < pathList.length - 2 && [n - 1, n, n + 1].every((k) => pathList[k + 1].i - pathList[k].i === pathList[n].i - pathList[n - 1].i && pathList[k + 1].j - pathList[k].j === pathList[n].j - pathList[n - 1].j);
    const onlyTwoWays = n > 0 && nb(pathList[n]).length === 2;
    check('one floorboard: 3 blocks in one path cell, the path straight through it (no wrong way there)', ws.length === 3 && cells.length === 1 && n > 0 && straight && onlyTwoWays, { ws, cell: cells[0], n: n + 1 });
    // Half the corridor's width (1.5 of 3), along the wall, 3 long
    const across = board.alongX ? board.maxZ - board.minZ : board.maxX - board.minX;
    const along = board.alongX ? board.maxX - board.minX : board.maxZ - board.minZ;
    check('the board covers half the corridor (1.5 of 3) along one side wall, the whole cell long', across === 1.5 && along === 3, board);
}

// Stepping onto it: creak, break, Ouch, back to the start; whole again after
if (!ONLY || ONLY === 'break') {
    r = await page.evaluate((b) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        const start = g.state().pos;
        // Walk onto the board from just beside it
        const x = (b.minX + b.maxX) / 2;
        const z = (b.minZ + b.maxZ) / 2;
        if (b.alongX) g.teleport({ x: b.minX - 1, z, yaw: -Math.PI / 2 });
        else g.teleport({ x, z: b.minZ - 1, yaw: Math.PI });
        g.setInput({ forward: true });
        let s;
        for (let i = 0; i < 120; i++) { s = g.step(1); if (g.events.some((e) => e.type === 'floorboard')) break; }
        g.clearInput();
        const m = document.getElementById('message');
        return { start, pos: s.pos, events: [...new Set(g.events.map((e) => e.type === 'sound' ? 'sound:' + e.name : e.type))], msg: m.hidden ? '' : m.textContent, broken: s.floorboards[0].broken };
    }, board);
    check('stepping onto the board: it breaks, Ouch! The floorboard broke. Back to the start.', r.events.includes('floorboard') && r.events.includes('sound:floorCreak') && r.msg === 'Ouch! The floorboard broke. Back to the start.', r);
    check('back at the start, the board whole again', Math.hypot(r.pos.x - r.start.x, r.pos.z - r.start.z) < 0.5 && r.broken === false, r);
    // Edge: half of you over it, your position not on it: nothing happens
    r = await page.evaluate((b) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        const edge = 0.1;
        if (b.alongX) g.teleport({ x: (b.minX + b.maxX) / 2, z: b.minZ === Math.floor(b.minZ) ? b.maxZ + edge : b.minZ - edge, yaw: -Math.PI / 2 });
        else g.teleport({ x: b.minX === Math.floor(b.minX) ? b.maxX + edge : b.minX - edge, z: (b.minZ + b.maxZ) / 2, yaw: Math.PI });
        const s = g.step(30);
        return { pos: s.pos, broken: s.floorboards[0].broken, events: [...new Set(g.events.map((e) => e.type))] };
    }, board);
    check('just beside it (the edge of you over it): nothing happens', !r.broken && !r.events.includes('floorboard'), r);
}

// Walking past on the safe half: on a computer (keys) and an iPad (touch)
// the safe side is 1.5 wide, room for the player (0.8 across)
if (!ONLY || ONLY === 'past') {
    r = await page.evaluate((b) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        // The safe half's middle line, walking the whole length past it
        const wallSide = b.alongX ? (b.minZ === Math.floor(b.minZ) ? 'low' : 'high') : (b.minX === Math.floor(b.minX) ? 'low' : 'high');
        const safe = wallSide === 'low' ? (b.alongX ? b.maxZ : b.maxX) + 0.75 : (b.alongX ? b.minZ : b.minX) - 0.75;
        if (b.alongX) g.teleport({ x: b.minX - 1.5, z: safe, yaw: -Math.PI / 2 });
        else g.teleport({ x: safe, z: b.minZ - 1.5, yaw: Math.PI });
        g.setInput({ forward: true });
        let s;
        for (let i = 0; i < 200; i++) { s = g.step(1); if (b.alongX ? s.pos.x > b.maxX + 1 : s.pos.z > b.maxZ + 1) break; }
        g.clearInput();
        return { pos: s.pos, safe, broken: s.floorboards[0].broken, events: [...new Set(g.events.map((e) => e.type))] };
    }, board);
    check('walking past on the safe half: no break, you get by', !r.broken && !r.events.includes('floorboard') && (board.alongX ? r.pos.x > board.maxX + 1 : r.pos.z > board.maxZ + 1), r);
}

// The attic's clock ticks quietly (once a second), only with Sound effects on;
// the board's creak obeys the switch too
if (!ONLY || ONLY === 'sfx') {
    r = await page.evaluate((b) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.step(Math.round(3.05 / g.dt));
        const on = g.events.filter((e) => e.type === 'sound' && e.name === 'clockTick').length;
        window.__sound.settings.sfx = false;
        g.clearEvents();
        g.step(Math.round(3.05 / g.dt));
        const off = g.events.filter((e) => e.type === 'sound' && e.name === 'clockTick').length;
        g.teleport({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 });
        g.step(2);
        const creakOff = g.events.some((e) => e.type === 'sound' && e.name === 'floorCreak');
        const broke = g.events.some((e) => e.type === 'floorboard');
        window.__sound.settings.sfx = true;
        return { on, off, creakOff, broke };
    }, board);
    check('clock ticks about once a second with Sound effects on, silent when off (creak too)', r.on >= 2 && r.on <= 4 && r.off === 0 && !r.creakOff && r.broke, r);
}

if (!ONLY || ONLY === 'shots') {
    await page.evaluate(() => { const g = window.__game; g.restore(); g.step(10); });
    await shot('start');
    // The floorboard, seen coming up to it
    await page.evaluate((b) => {
        const g = window.__game;
        g.restore();
        if (b.alongX) g.teleport({ x: b.minX - 3, z: (b.minZ + b.maxZ) / 2 + 0.7, yaw: -Math.PI / 2 });
        else g.teleport({ x: (b.minX + b.maxX) / 2 + 0.7, z: b.minZ - 3, yaw: Math.PI });
        g.step(10);
    }, board);
    await shot('floorboard');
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
        g.step(5);
        return null;
    });
    await shot('door');
    r = await page.evaluate(() => {
        const g = window.__game;
        g.setInput({ forward: true });
        let s;
        for (let i = 0; i < 40; i++) { s = g.step(2); if (s.escaped) break; }
        g.clearInput();
        g.step(30);
        const items = [...document.querySelectorAll('#menu-finish .item')].filter((e) => !e.hidden).map((e) => e.textContent);
        return { escaped: s.escaped, title: document.getElementById('finish-title').textContent, items, golden: !!g.maze().golden };
    });
    // Since Level 162: You did it! with Start Level 162 and Quit
    check('small wooden attic door: escape, then More levels coming soon! with Quit, or Start Level 162 once it exists', r.escaped && !r.golden && ((r.title === 'More levels coming soon!' && r.items.length === 1 && /Quit/.test(r.items[0])) || (r.title === 'You did it!' && r.items[0] === 'Start Level 162' && r.items.includes('Quit'))), r);
    await shot('door-end');
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=159', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
    check('Level 160 finale: Start Toy Workshop World above Quit, no coming-soon line', r.escaped && r.items[0] === 'Start Toy Workshop World' && r.items.includes('Quit') && !r.note && r.title === 'You beat Farm World!', r);
    await page2.screenshot({ path: `${SP}l161-l160-end.png` });
    r = await page2.evaluate(() => {
        [...document.querySelectorAll('#menu-finish .item')].find((i) => i.dataset.act === 'next-level').click();
        return window.__game.state().level.name;
    });
    check('Start Toy Workshop World starts Level 161', r === 'Level 161', { r });
    check('no page errors (prev)', errors.length === 0, errors);
}

if (!ONLY || ONLY === 'picker') {
    const page3 = await browser.newPage({ viewport: { width: 1024, height: 640 } });
    page3.on('pageerror', (e) => errors.push(String(e)));
    await page3.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 90000 });
    // Level 160 beaten, everything up to it told about: Level 161 is new
    await page3.evaluate(() => {
        localStorage.setItem('mazle.furthest', '159');
        localStorage.setItem('mazle.news', JSON.stringify({ told: [...Array(160).keys()], beaten: 159, fresh: [] }));
    });
    await page3.reload({ waitUntil: 'domcontentloaded' });
    await page3.waitForTimeout(1500);
    r = await page3.evaluate(() => {
        const news = document.getElementById('menu-news');
        const newsText = news && !news.closest('[hidden]') && !news.hidden ? news.innerText : '';
        const ok = [...document.querySelectorAll('#menu-news .item, #menu-title .item')].find((i) => !i.closest('[hidden]') && (i.dataset.act === 'news-ok'));
        ok?.click();
        [...document.querySelectorAll('#menu-title .item')].find((i) => i.dataset.act === 'pick-level').click();
        return { newsText, buttons: [...document.querySelectorAll('#world-grid .item')].map((i) => ({ text: i.innerText, cls: i.className })) };
    });
    check('What\'s new: Level 161 is ready', /161/.test(r.newsText), { news: r.newsText });
    check('Pick a level: Toy Workshop World button (161) in its look', r.buttons.some((b) => b.text.startsWith('161') && b.cls.includes('look-toy')), r.buttons.slice(-3));
    await page3.screenshot({ path: `${SP}l161-picker.png` });
    check('no page errors (picker)', errors.length === 0, errors);
}
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
