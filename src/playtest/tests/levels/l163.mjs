// Level 163 checks (served on 9173): the Jack-in-the-Box (and a Watching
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
await page.goto(BASE + '/?test=1&level=162', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await page.keyboard.press('Shift');
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info ?? {}).slice(0, 900)); };
const shot = (name) => page.screenshot({ path: `${SP}l163-${name}.png`, timeout: 180000 });
const ONLY = process.env.ONLY;
let st = await page.evaluate(() => window.__game.restore());
let r;

const busy = Object.entries(st).filter(([k, v]) => k !== 'grid' && k !== 'jacks' && k !== 'teddies' && Array.isArray(v) && v.length).map(([k]) => k);
check('Level 163 loads with exactly one Jack-in-the-Box and one Watching Teddy Bear, nothing else', st.level.name === 'Level 163' && st.jacks.length === 1 && st.teddies.length === 1 && st.floorboards.length === 0 && !st.spike && busy.length === 0, { busy, jacks: st.jacks, teddies: st.teddies });
r = await page.evaluate(() => ({ width: window.__game.maze().width, toy: !!window.__game.maze().theme.toy, tune: window.__sound?.tuneName }));
check('16 x 16, Toy Workshop World theme, its own tune: toyjack', r.width === 65 && r.toy && r.tune === 'toyjack', r);
const jack = st.jacks[0];
// The corridor through the jack's cell runs across the way the box faces
const alongZ = jack.facing.x !== 0;
const cx = (jack.minX + jack.maxX) / 2;
const cz = (jack.minZ + jack.maxZ) / 2;
// A point d units from the cell's middle along the corridor (d < 0: the north/west side)
const along = (d) => (alongZ ? { x: cx, z: cz + d } : { x: cx + d, z: cz });
const yawAlong = alongZ ? Math.PI : -Math.PI / 2; // facing +z or +x

if (!ONLY || ONLY === 'layout') {
    const { LEVELS } = await import('../../js/levels.js');
    const rows = LEVELS[162].layout;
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
    const prev = new Map([[key(cellOf(S)), null]]);
    const queue = [cellOf(S)];
    while (queue.length) { const c = queue.shift(); for (const n of nb(c)) if (!prev.has(key(n))) { prev.set(key(n), c); queue.push(n); } }
    const pathList = [];
    for (let c = cellOf(D); c; c = prev.get(key(c))) pathList.unshift(c);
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
    const cellsWith = (chs) => [...new Set(rows.flatMap((row, z) => [...row].map((ch, x) => (chs.includes(ch) ? key(cellOf({ x, y: z })) : null)).filter(Boolean)))];
    const jc = cellsWith(['a', 'i']);
    const jn = pathList.findIndex((c) => key(c) === jc[0]);
    const dirOf = (a, b) => `${pathList[b].i - pathList[a].i},${pathList[b].j - pathList[a].j}`;
    const ib = find('i');
    const side = (ib.x % 4 === 1 || ib.x % 4 === 3) !== (ib.y % 4 === 1 || ib.y % 4 === 3);
    check('the jack: one path cell, the path straight through it, no wrong way there, its box against a side wall', jc.length === 1 && jn > 0 && dirOf(jn - 1, jn) === dirOf(jn, jn + 1) && nb(pathList[jn]).length === 2 && side, { cell: jn + 1, box: ib });
    const tc = cellsWith(['h', 't']).map((k) => pathList.findIndex((c) => key(c) === k)).sort((a, b) => a - b);
    const gap = jn > tc[tc.length - 1] ? jn - tc[tc.length - 1] - 1 : tc[0] - jn - 1;
    check('the bear\'s stretch: 5 path cells, at least 2 path cells from the jack', tc.length === 5 && tc.every((n, k) => n === tc[0] + k) && gap >= 2, { stretch: tc.map((n) => n + 1), gap });
}

// The cycle: tune about 4 s, quieter warning about 1 s, POP, sinking about
// 2 s, again; it doesn't wait for you
if (!ONLY || ONLY === 'cycle') {
    r = await page.evaluate(({ cx, cz }) => {
        const g = window.__game;
        g.restore();
        g.clearEvents();
        const changes = [];
        let last = null;
        let solidOut = null;
        let solidTune = null;
        for (let i = 0; i < Math.round(15 / g.dt); i++) {
            const s = g.step(1);
            const p = s.jacks[0].phase;
            const md = g.maze().mazeData[Math.floor(cx)][Math.floor(cz)][0];
            if (p === 'out' && solidOut === null) solidOut = md;
            if (p === 'tune' && solidTune === null && i > 10) solidTune = md;
            if (p !== last) { changes.push([p, Math.round(s.jacks[0].time * 100) / 100]); last = p; }
        }
        return { changes, solidOut, solidTune, pops: g.events.filter((e) => e.type === 'jackPop').length };
    }, { cx, cz });
    const times = r.changes.map(([, t]) => t);
    const ok = r.changes.map(([p]) => p).join(',').startsWith('tune,warn,out,tune,warn,out,tune') && Math.abs(times[1] - 4) < 0.05 && Math.abs(times[2] - 5) < 0.05 && Math.abs(times[3] - 7) < 0.05 && Math.abs(times[4] - 11) < 0.05;
    check('cycle: tune 4 s, warning 1 s, POP, out and sinking 2 s, again every 7 s', ok && r.pops === 2, r);
    check('while out, its cell is solid like a wall; otherwise open', r.solidOut === 1 && r.solidTune === 0, r);
}

// At the pop: in the cell, or right next to it (within about half a cell): Ouch
if (!ONLY || ONLY === 'pop') {
    const popAt = async (d) => page.evaluate(({ p, yaw }) => {
        const g = window.__game;
        g.restore();
        // Wait for the warning, then stand there for the pop
        for (let i = 0; i < 800 && g.state().jacks[0].phase !== 'warn'; i++) g.step(1);
        g.clearEvents();
        g.teleport({ ...p, yaw });
        const start = g.maze().getStartPosition();
        let s;
        for (let i = 0; i < 120; i++) { s = g.step(1); if (s.jacks[0].phase === 'out') break; }
        s = g.step(2);
        const m = document.getElementById('message');
        return { events: [...new Set(g.events.map((e) => e.type === 'sound' ? 'sound:' + e.name : e.type))], msg: m.hidden ? '' : m.textContent, home: Math.hypot(s.pos.x - start.x, s.pos.z - start.z) < 0.5 };
    }, { p: along(d), yaw: yawAlong });
    r = await popAt(0.6);
    check('in its cell at the pop: Ouch! The jack-in-the-box got you. Back to the start.', r.events.includes('jack') && r.events.includes('sound:jackPop') && r.events.includes('sound:ouch') && r.msg === 'Ouch! The jack-in-the-box got you. Back to the start.' && r.home, r);
    r = await popAt(-(1.5 + 1.2));
    check('right next to it (1.2 from its cell) at the pop: Ouch', r.events.includes('jack') && r.home, r);
    r = await popAt(1.5 + 2.2);
    check('a bit further off (2.2 from its cell) at the pop: safe', !r.events.includes('jack') && !r.home && r.events.includes('jackPop'), r);
}

// While the jack is out you can't walk into its cell; during the tune you walk right through
if (!ONLY || ONLY === 'block') {
    r = await page.evaluate(({ from, yaw, alongZ, cz, cx }) => {
        const g = window.__game;
        g.restore();
        for (let i = 0; i < 800 && g.state().jacks[0].phase !== 'out'; i++) g.step(1);
        g.clearEvents();
        g.teleport({ ...from, yaw });
        g.setInput({ forward: true });
        let s;
        let closest = 99;
        for (let i = 0; i < Math.round(1.2 / g.dt); i++) { s = g.step(1); closest = Math.min(closest, Math.abs((alongZ ? s.pos.z - cz : s.pos.x - cx))); }
        g.clearInput();
        return { closest, phase: s.jacks[0].phase, events: [...new Set(g.events.map((e) => e.type))] };
    }, { from: along(-4.5), yaw: yawAlong, alongZ, cz, cx });
    check('jack out: its cell blocks you like a wall', r.closest >= 1.5 + 0.35 && !r.events.includes('jack'), r);
    r = await page.evaluate(({ from, yaw, alongZ, cz, cx }) => {
        const g = window.__game;
        g.restore();
        // Right at the start of the tune
        for (let i = 0; i < 800 && g.state().jacks[0].phase !== 'out'; i++) g.step(1);
        for (let i = 0; i < 800 && g.state().jacks[0].phase !== 'tune'; i++) g.step(1);
        g.clearEvents();
        g.teleport({ ...from, yaw });
        g.setInput({ forward: true });
        let s;
        for (let i = 0; i < Math.round(3 / g.dt); i++) { s = g.step(1); if ((alongZ ? s.pos.z - cz : s.pos.x - cx) > 4.5) break; }
        g.clearInput();
        return { passed: (alongZ ? s.pos.z - cz : s.pos.x - cx) > 4.5, phase: s.jacks[0].phase, events: [...new Set(g.events.map((e) => e.type))] };
    }, { from: along(-4.5), yaw: yawAlong, alongZ, cz, cx });
    check('during the tune: walk straight past it, no Ouch', r.passed && !r.events.includes('jack'), r);
}

// Its music box: louder the closer you are, a little quieter in the warning,
// nothing while out; sound effects off: silent
if (!ONLY || ONLY === 'music') {
    r = await page.evaluate(({ near, far }) => {
        const g = window.__game;
        g.restore();
        const calls = [];
        const orig = window.__sound.musicBoxNote.bind(window.__sound);
        window.__sound.musicBoxNote = (n, v) => { calls.push({ phase: g.state().jacks[0].phase, v }); orig(n, v); };
        for (let i = 0; i < 800 && g.state().jacks[0].phase !== 'out'; i++) g.step(1);
        g.teleport(near);
        calls.length = 0;
        for (let i = 0; i < 800 && g.state().jacks[0].phase !== 'tune'; i++) g.step(1);
        for (let i = 0; i < 800 && g.state().jacks[0].phase !== 'out'; i++) g.step(1);
        const nearCalls = calls.slice();
        g.step(Math.round(1.5 / g.dt));
        const outCalls = calls.length - nearCalls.length;
        for (let i = 0; i < 800 && g.state().jacks[0].phase !== 'tune'; i++) g.step(1);
        g.teleport(far);
        calls.length = 0;
        g.step(Math.round(3 / g.dt));
        const farCalls = calls.slice();
        window.__sound.musicBoxNote = orig;
        const avg = (a) => a.reduce((x, c) => x + c.v, 0) / Math.max(1, a.length);
        return { tuneNear: avg(nearCalls.filter((c) => c.phase === 'tune')), warnNear: avg(nearCalls.filter((c) => c.phase === 'warn')), notes: nearCalls.length, outCalls, far: avg(farCalls) };
    }, { near: along(-2.5), far: along(-12.5) });
    check('music box: 10 notes a turn (8 in the tune, 2 in the warning), none while out', r.notes === 10 && r.outCalls === 0, r);
    check('louder the closer you are; a little quieter in the warning', r.tuneNear > r.far && r.far > 0 && r.warnNear < r.tuneNear * 0.6, r);
    r = await page.evaluate(({ p, yaw }) => {
        const g = window.__game;
        g.restore();
        window.__sound.settings.sfx = false;
        g.clearEvents();
        for (let i = 0; i < 800 && g.state().jacks[0].phase !== 'warn'; i++) g.step(1);
        g.teleport({ ...p, yaw });
        for (let i = 0; i < 120; i++) { if (g.step(1).jacks[0].phase === 'out') break; }
        g.step(2);
        window.__sound.settings.sfx = true;
        return [...new Set(g.events.map((e) => e.type === 'sound' ? 'sound:' + e.name : e.type))];
    }, { p: along(0.6), yaw: yawAlong });
    check('Sound effects off: no music box, no pop sound; the jack still gets you', !r.includes('sound:musicBox') && !r.includes('sound:jackPop') && r.includes('jack'), { r });
}

// Resets don't change its cycle
if (!ONLY || ONLY === 'reset') {
    r = await page.evaluate(() => {
        const g = window.__game;
        g.restore();
        g.step(Math.round(2.5 / g.dt));
        const before = g.state().jacks[0].time;
        g.maze().resetPlatform();
        const after = g.state().jacks[0].time;
        return { before, after };
    });
    check('a reset to the start leaves its cycle alone', Math.abs(r.before - r.after) < 0.001 && r.before > 2, r);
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
    await page.evaluate(() => { const g = window.__game; g.restore(); g.step(10); });
    await shot('start');
    for (const [name, phase, extra] of [['jack-tune', 'tune', 1.0], ['jack-warn', 'warn', 0.5], ['jack-pop', 'out', 0.12], ['jack-sinking', 'out', 1.2]]) {
        await page.evaluate(({ p, phase, extra }) => {
            const g = window.__game;
            g.restore();
            g.teleport(p);
            for (let i = 0; i < 800 && g.state().jacks[0].phase === phase; i++) g.step(1);
            for (let i = 0; i < 800 && g.state().jacks[0].phase !== phase; i++) g.step(1);
            g.step(Math.round(extra / g.dt));
        }, { p: { ...along(-4.5), yaw: yawAlong }, phase, extra });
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
    check('attic door: escape, More levels coming soon! with Quit (or Start Level 164 once it exists)', r.escaped && ((r.title === 'More levels coming soon!' && r.items.length === 1 && /Quit/.test(r.items[0])) || (r.title === 'You did it!' && r.items[0] === 'Start Level 164')), r);
}
check('no page errors', errors.length === 0, errors);

if (!ONLY || ONLY === 'prev') {
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => errors.push(String(e)));
    await page2.goto(BASE + '/?test=1&level=161', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
    check('Level 162 door: You did it! Start Level 163 / Quit, and it starts Level 163', r.escaped && r.title === 'You did it!' && r.items[0] === 'Start Level 163' && r.items.includes('Quit') && r.next === 'Level 163', r);
}

if (!ONLY || ONLY === 'news') {
    const page3 = await browser.newPage({ viewport: { width: 1024, height: 640 } });
    page3.on('pageerror', (e) => errors.push(String(e)));
    await page3.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page3.evaluate(() => {
        localStorage.setItem('mazle.furthest', '161');
        localStorage.setItem('mazle.news', JSON.stringify({ told: [...Array(162).keys()], beaten: 161, fresh: [] }));
    });
    await page3.reload({ waitUntil: 'domcontentloaded' });
    await page3.waitForTimeout(1500);
    r = await page3.evaluate(() => {
        const news = document.getElementById('menu-news');
        return news && !news.hidden && !news.closest('[hidden]') ? news.innerText : '';
    });
    check('What\'s new: Level 163 is ready', /163/.test(r), { r });
}
check('no page errors (all)', errors.length === 0, errors);
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
await browser.close();
