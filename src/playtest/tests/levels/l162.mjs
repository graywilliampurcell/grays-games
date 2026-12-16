// Level 162 checks (served on 9173): the Watching Teddy Bear (and one
// creaky floorboard)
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
await page.goto(BASE + '/?test=1&level=161', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l162-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && k !== 'floorboards' && k !== 'teddies' && Array.isArray(v) && v.length).map(([k]) => k);
check('Level 162 loads with exactly one Watching Teddy Bear and one creaky floorboard, nothing else', st.level.name === 'Level 162' && st.teddies.length === 1 && st.floorboards.length === 1 && !st.spike && !st.spike2 && busy.length === 0, { busy, teddies: st.teddies, floorboards: st.floorboards });
r = await page.evaluate(() => {
    const m = window.__game.maze();
    return { width: m.width, depth: m.depth, toy: !!m.theme.toy, tune: window.__sound?.tuneName };
});
check('16 x 16, Toy Workshop World theme, its own tune: toyteddy', r.width === 65 && r.depth === 65 && r.toy && r.tune === 'toyteddy', r);
const teddy = st.teddies[0];
const board = st.floorboards[0];
const alongX = teddy.look.x !== 0;
// Points along the stretch: u = 0 at the bear's end wall, up to its length
const len = alongX ? teddy.maxX - teddy.minX : teddy.maxZ - teddy.minZ;
const mid = alongX ? (teddy.minZ + teddy.maxZ) / 2 : (teddy.minX + teddy.maxX) / 2;
const at = (u) => {
    const s = teddy.look.x + teddy.look.z;
    const from = alongX ? (s > 0 ? teddy.minX : teddy.maxX) : (s > 0 ? teddy.minZ : teddy.maxZ);
    const v = from + s * u;
    return alongX ? { x: v, z: mid } : { x: mid, z: v };
};
const yawAway = Math.atan2(-teddy.look.x, -teddy.look.z);
const yawToBear = Math.atan2(teddy.look.x, teddy.look.z);

if (!ONLY || ONLY === 'layout') {
    const { LEVELS } = await import('../../js/levels.js');
    const rows = LEVELS[161].layout;
    const N = 16;
    const find = (ch) => { for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return { x, y }; } return null; };
    const S = find('S');
    const D = find('D');
    const cellOf = (p) => ({ i: Math.min(N - 1, Math.floor(p.x / 4)), j: Math.min(N - 1, Math.floor(p.y / 4)) });
    const open = (i, j, di, dj) => rows[4 * j + 2 + 2 * dj][4 * i + 2 + 2 * di] !== '#';
    const nb = (c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => c.i + di >= 0 && c.i + di < N && c.j + dj >= 0 && c.j + dj < N && open(c.i, c.j, di, dj)).map(([di, dj]) => ({ i: c.i + di, j: c.j + dj }));
    const key = (c) => c.i + ',' + c.j;
    let edges = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) edges += nb({ i, j }).length;
    edges /= 2;
    const s = cellOf(S);
    const d = cellOf(D);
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
            let depth = 0; let fork = false; let from = { i, j }; let c = n;
            for (;;) { depth++; const next = nb(c).filter((x) => key(x) !== key(from)); if (next.length === 0) break; if (next.length > 1) { fork = true; break; } from = c; c = next[0]; }
            depths.push(fork ? 'fork' : depth);
        }
    }
    check('one way through, start west, door east, every wrong way 3 deep, path 118, 46 wrong ways', edges === N * N - 1 && prev.size === N * N && S.x <= 3 && D.x === rows[0].length - 1 && depths.every((x) => x === 3) && path.size === 118 && depths.length === 46, { edges, path: path.size, wrong: depths.length });
    // The bear's stretch: 5 path cells in a straight line, nothing else off them, turns in and out
    const hs = [];
    rows.forEach((row, z) => [...row].forEach((ch, x) => { if (ch === 'h' || ch === 't') hs.push(cellOf({ x, y: z })); }));
    const cells = [...new Set(hs.map(key))];
    const idx = cells.map((k) => pathList.findIndex((c) => key(c) === k)).sort((a, b) => a - b);
    const first = idx[0];
    const last = idx[idx.length - 1];
    const dirOf = (a, b) => `${pathList[b].i - pathList[a].i},${pathList[b].j - pathList[a].j}`;
    const way = dirOf(first, first + 1);
    const straight = idx.every((n, k) => n === first + k) && idx.slice(0, -1).every((n) => dirOf(n, n + 1) === way);
    const turns = dirOf(first - 1, first) !== way && dirOf(last, last + 1) !== way;
    const onlyPath = idx.every((n) => nb(pathList[n]).length === 2);
    check('the bear\'s stretch: 5 straight path cells (at least 4), no wrong ways off it, the path turning in and out', cells.length === 5 && straight && turns && onlyPath, { cells: idx.map((n) => n + 1), straight, turns, onlyPath });
    // The bear sits at the end the path comes in at, looking down the stretch
    const tb = find('t');
    const tcell = cellOf(tb);
    check('the bear sits at the start end of its stretch, on the end wall, looking down it', key(tcell) === key(pathList[first]), { t: tb, cell: key(tcell) });
    // The floorboard and the spacing rule (at least 2 path cells between)
    const ws = [];
    rows.forEach((row, z) => [...row].forEach((ch, x) => { if (ch === 'w') ws.push(cellOf({ x, y: z })); }));
    const wn = pathList.findIndex((c) => key(c) === key(ws[0]));
    const gap = wn > last ? wn - last - 1 : first - wn - 1;
    check('one floorboard on the path, at least 2 path cells from the bear\'s stretch', ws.length === 3 && wn > 0 && gap >= 2, { board: wn + 1, gap });
}

// The countdown: from 10 when it first sees you, one number a second,
// paused and hidden out of sight, carrying on when it sees you again
if (!ONLY || ONLY === 'count') {
    r = await page.evaluate(({ far, out, yawAway }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        const el = document.getElementById('countdown');
        const seen = () => (el.hidden ? null : el.textContent);
        const before = seen();
        g.teleport({ ...far, yaw: yawAway });
        g.step(1);
        const first = seen();
        g.step(Math.round(1.0 / g.dt));
        const afterOne = seen();
        g.step(Math.round(1.5 / g.dt));
        const afterTwoHalf = seen();
        const left1 = g.state().teddies[0].left;
        // Out of sight (the next cell round the corner) for 3 s
        g.teleport({ ...out });
        g.step(1);
        const hidden = seen();
        g.step(Math.round(3 / g.dt));
        const left2 = g.state().teddies[0].left;
        // Back in sight
        g.teleport({ ...far, yaw: yawAway });
        g.step(1);
        const back = seen();
        return { before, first, afterOne, afterTwoHalf, left1, hidden, left2, back, style: getComputedStyle(el).fontSize };
    }, { far: at(len - 1.5), out: (() => { const p = at(len + 2.5); return p; })(), yawAway });
    check('no countdown before it sees you; 10 when it first does, then one number a second', r.before === null && r.first === '10' && r.afterOne === '9' && r.afterTwoHalf === '8', r);
    check('out of its sight: the countdown hides and pauses', r.hidden === null && Math.abs(r.left2 - r.left1) < 0.01, r);
    check('back in its sight: it carries on from the same number (not 10)', r.back === '8', r);
}

// At 0: no Ouch, "dun dun DUNNN!", back to the start, countdown back to 10 and hidden
if (!ONLY || ONLY === 'caught') {
    r = await page.evaluate(({ far, yawAway }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        const start = g.state().pos;
        g.teleport({ ...far, yaw: yawAway });
        let s; let t = 0;
        for (let i = 0; i < 12 / g.dt; i++) { s = g.step(1); t += g.dt; if (g.events.some((e) => e.type === 'teddy')) break; }
        const el = document.getElementById('countdown');
        const m = document.getElementById('message');
        return { t: Math.round(t * 100) / 100, start, pos: s.pos, teddy: s.teddies[0], countdown: el.hidden ? null : el.textContent, msg: m.hidden ? '' : m.textContent,
            events: [...new Set(g.events.map((e) => e.type === 'sound' ? 'sound:' + e.name : e.type))] };
    }, { far: at(len - 1.5), yawAway });
    check('stays in sight 10 s: caught at 0 (about 10 s)', r.events.includes('teddy') && Math.abs(r.t - 10) < 0.1, r);
    check('no Ouch: dun dun DUNNN! plays, back to the start', r.events.includes('sound:dunDunDunn') && !r.events.includes('sound:ouch') && !r.events.includes('spike') && Math.hypot(r.pos.x - r.start.x, r.pos.z - r.start.z) < 0.5 && /^Dun dun DUNNN!/.test(r.msg), r);
    check('after the reset: countdown back to 10, hidden', r.teddy.left === 10 && !r.teddy.seen && r.countdown === null, r);
}

// Walking the stretch from the bear's end and round the far corner: well
// inside 10 s, the countdown hides as you leave
if (!ONLY || ONLY === 'walk') {
    r = await page.evaluate(({ near, len, yawAway, alongX, sign }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.teleport({ ...near, yaw: yawAway });
        g.setInput({ forward: true });
        let s; let t = 0;
        const u = (p) => (alongX ? p.x : p.z) * sign;
        const end = u(near) + len - 3.5; // the middle of the last cell (its end wall is just past it)
        for (let i = 0; i < 12 / g.dt; i++) { s = g.step(1); t += g.dt; if (u(s.pos) >= end || g.events.some((e) => e.type === 'teddy')) break; }
        g.clearInput();
        const left = s.teddies[0].left;
        return { t: Math.round(t * 100) / 100, left, speed: Math.round(((u(s.pos) - u(near)) / t) * 100) / 100, reached: u(s.pos) >= end, events: [...new Set(g.events.map((e) => e.type))] };
    }, { near: at(1.5), len, yawAway, alongX, sign: teddy.look.x + teddy.look.z });
    check('walking down the whole stretch takes well under 10 s (no reset)', !r.events.includes('teddy') && r.reached && r.left > 5, r);
}

// Sound effects off: no "dun dun DUNNN!", still back to the start; the countdown always shows
if (!ONLY || ONLY === 'sfx') {
    r = await page.evaluate(({ far, yawAway }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        window.__sound.settings.sfx = false;
        g.teleport({ ...far, yaw: yawAway });
        g.step(2);
        const shown = !document.getElementById('countdown').hidden;
        for (let i = 0; i < 12 / g.dt; i++) { g.step(1); if (g.events.some((e) => e.type === 'teddy')) break; }
        window.__sound.settings.sfx = true;
        return { shown, events: [...new Set(g.events.map((e) => e.type === 'sound' ? 'sound:' + e.name : e.type))] };
    }, { far: at(len - 1.5), yawAway });
    check('Sound effects off: countdown still shows, reset still happens, no dun dun DUNNN!', r.shown && r.events.includes('teddy') && !r.events.includes('sound:dunDunDunn'), r);
}

// The floorboard still works here
if (!ONLY || ONLY === 'board') {
    r = await page.evaluate((b) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        g.teleport({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 });
        g.step(2);
        const m = document.getElementById('message');
        return { events: [...new Set(g.events.map((e) => e.type))], msg: m.hidden ? '' : m.textContent };
    }, board);
    check('the creaky floorboard breaks: Ouch! The floorboard broke. Back to the start.', r.events.includes('floorboard') && r.msg === 'Ouch! The floorboard broke. Back to the start.', r);
}

if (!ONLY || ONLY === 'shots') {
    await page.evaluate(() => { const g = window.__game; g.restore(); g.step(10); });
    await shot('start');
    // Looking back up the stretch at the bear, its countdown showing
    await page.evaluate(({ far, yawToBear }) => { const g = window.__game; g.restore(); g.teleport({ ...far, yaw: yawToBear }); g.step(Math.round(0.5 / g.dt)); }, { far: at(len - 1.5), yawToBear });
    await shot('bear-far');
    await page.evaluate(({ near, yawToBear }) => { const g = window.__game; g.restore(); g.teleport({ ...near, yaw: yawToBear }); g.step(Math.round(2.2 / g.dt)); }, { near: at(3.2), yawToBear });
    await shot('bear-near');
    await page.evaluate((b) => {
        const g = window.__game;
        g.restore();
        if (b.alongX) g.teleport({ x: b.minX - 3, z: (b.minZ + b.maxZ) / 2 + 0.7, yaw: -Math.PI / 2 });
        else g.teleport({ x: (b.minX + b.maxX) / 2 + 0.7, z: b.minZ - 3, yaw: Math.PI });
        g.step(10);
    }, board);
    await shot('floorboard');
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
        return { escaped: s.escaped, title: document.getElementById('finish-title').textContent, items, countdown: !document.getElementById('countdown').hidden };
    });
    check('attic door: escape, More levels coming soon! with Quit (or Start Level 163 once it exists), no countdown', r.escaped && !r.countdown && ((r.title === 'More levels coming soon!' && r.items.length === 1 && /Quit/.test(r.items[0])) || (r.title === 'You did it!' && r.items[0] === 'Start Level 163')), r);
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=160', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
    check('Level 161 door: You did it! Start Level 162 / Quit, and it starts Level 162', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 162' && r.items.includes('Quit') && r.next === 'Level 162', r);
    check('no page errors (prev)', errors.length === 0, errors);
}

if (!ONLY || ONLY === 'news') {
    const page3 = await browser.newPage({ viewport: { width: 1024, height: 640 } });
    page3.on('pageerror', (e) => errors.push(String(e)));
    await page3.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page3.evaluate(() => {
        localStorage.setItem('mazle.furthest', '160');
        localStorage.setItem('mazle.news', JSON.stringify({ told: [...Array(161).keys()], beaten: 160, fresh: [] }));
    });
    await page3.reload({ waitUntil: 'domcontentloaded' });
    await page3.waitForTimeout(1500);
    r = await page3.evaluate(() => {
        const news = document.getElementById('menu-news');
        return news && !news.hidden && !news.closest('[hidden]') ? news.innerText : '';
    });
    check('What\'s new: Level 162 is ready', /162/.test(r), { r });
    check('no page errors (news)', errors.length === 0, errors);
}
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
