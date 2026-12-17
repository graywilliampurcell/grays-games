// Searches for a Toy Workshop World level layout (Levels 161-170) that fits
// its rules, and prints it as a js/levels.js layout. Made from
// find-farm-level.mjs (Levels 151-160), at 16 x 16.
//
//   SEEDS=40 node tools/find-toy-level.mjs level161 44 1610000   # the first creaky floorboard: one floorboard on the path
//   SEEDS=40 node tools/find-toy-level.mjs level162 46 1620000   # the Watching Teddy Bear: one bear's stretch and one floorboard
//   SEEDS=40 node tools/find-toy-level.mjs level163 46 1630000   # the Jack-in-the-Box: one jack's cell and one bear's stretch
//   SEEDS=40 node tools/find-toy-level.mjs level164 46 1640000   # the Cobweb Block: one 3-cell hole ('O') and one floorboard
//   SEEDS=40 node tools/find-toy-level.mjs level166 46 1660000   # the Marching Toy Soldiers: one soldiers' stretch ('m') and one bear's stretch
//   SEEDS=40 node tools/find-toy-level.mjs level167 46 1670000   # the Teddy Bear Wall: one wall cell ('d') and one jack's cell
//   SEEDS=40 node tools/find-toy-level.mjs level168 46 1680000   # two floorboards, a Cobweb Block hole and a soldiers' stretch
//   SEEDS=40 node tools/find-toy-level.mjs level169 46 1690000   # Rolling Marbles: a train hallway ('q') then a marbles lane ('r')
//   SEEDS=40 node tools/find-toy-level.mjs level170 44 1700000   # the finale: 3 floorboards and one of every Toy Workshop danger plus the Cobweb Block
//   SEEDS=40 node tools/find-toy-level.mjs level165 46 1650000   # the Midnight Toy Train: one train hallway ('q') and one Cobweb Block hole
//
// Arguments: rule, [dead ends], [first seed]; SEEDS=n sets how many seeds to
// try. Run many first seeds in parallel.
//
// Layout letters (see js/Maze.js): as in find-farm-level.mjs, plus 'w' a
// creaky floorboard: the three blocks along one side wall of a straight path
// cell (the board covers about half the cell's width; see Maze.js), 'h' a
// Watching Teddy Bear's stretch (TEDDY_CELLS straight path cells with no
// wrong way off them, the path turning into its first cell and out of its
// last) and 't' the bear (the middle block against the first cell's end
// wall, where it sits on its shelf looking down the stretch), 'a' a
// Jack-in-the-Box's cell (a straight path cell with no wrong way off it)
// and 'i' its box (the middle block along one side wall of that cell).
//
// Rules for every level: 16 x 16, one solution path from the west edge to
// the east edge, start and door on opposite edges, a layout clearly
// different from every other level. Spacing: at least 2 path cells between
// any two obstacles on the path. Every dead end is 3 deep.
import { mulberry32, analyzeMaze, toLayout } from '../js/mazeCarver.js';
import { LEVELS } from '../js/levels.js';

const RULES = {
    // The first creaky floorboard: exactly one creaky floorboard ('w') on a
    // straight path cell (the path straight from two cells before it to two
    // cells after it, like Level 73's thin ice), nothing else
    level161: { name: 'Level 161', depth: 3, deadEnds: 44, straight: 0.5, relink: true, prune: true, placeTries: 40, floorboards: 1 },
    // The Watching Teddy Bear: exactly one bear's stretch ('h', 't') and one
    // creaky floorboard ('w'), spaced apart
    // The Jack-in-the-Box: exactly one jack's cell ('a', 'i') and one
    // Watching Teddy Bear's stretch ('h', 't'), spaced apart
    level163: { name: 'Level 163', depth: 3, deadEnds: 46, straight: 0.5, relink: true, prune: true, placeTries: 40, teddies: 1, jacks: 1 },
    // The Cobweb Block: exactly one hole in the attic floor ('O' blocks,
    // Level 17's platform gap) 3 corridor cells long across a straight
    // stretch of the path, crossed on the Cobweb Block, and one creaky
    // floorboard, spaced apart
    level164: { name: 'Level 164', depth: 3, deadEnds: 46, straight: 0.5, relink: true, prune: true, placeTries: 40, platforms: 1, platformCells: 3, floorboards: 1 },
    // The Midnight Toy Train: exactly one train hallway ('q' blocks, laid out
    // like Farm World's grumpy goat hallway, 5 corridor cells across the
    // path) and one Cobweb Block hole, spaced apart
    level165: { name: 'Level 165', depth: 3, deadEnds: 46, straight: 0.5, relink: true, prune: true, placeTries: 60, goat: true, goatEarly: true, platforms: 1, platformCells: 3 },
    // The Marching Toy Soldiers: exactly one soldiers' stretch ('m', 3
    // straight path cells) and one Watching Teddy Bear's stretch, spaced apart
    level166: { name: 'Level 166', depth: 3, deadEnds: 46, straight: 0.5, relink: true, prune: true, placeTries: 40, soldiers: 1, teddies: 1 },
    // The Teddy Bear Wall: exactly one Teddy Bear Wall's cell ('d') and one
    // Jack-in-the-Box's cell, spaced apart
    level167: { name: 'Level 167', depth: 3, deadEnds: 46, straight: 0.5, relink: true, prune: true, placeTries: 40, bigTeddies: 1, jacks: 1 },
    // Two floorboards: exactly two creaky floorboards, one Cobweb Block hole
    // and one line of Marching Toy Soldiers, all spaced apart
    level168: { name: 'Level 168', depth: 3, deadEnds: 46, straight: 0.5, relink: true, prune: true, placeTries: 60, floorboards: 2, platforms: 1, platformCells: 3, soldiers: 1 },
    // Rolling Marbles: exactly two hallways across the path, laid like the
    // goat's, the first the toy train's ('q') and the second the marbles'
    // lane ('r')
    level169: { name: 'Level 169', depth: 3, deadEnds: 46, straight: 0.5, relink: true, prune: true, placeTries: 40, goats: 2, marbles: true },
    // The Toy Workshop finale: three creaky floorboards, one Watching Teddy
    // Bear's stretch, one jack's cell, one Teddy Bear Wall's cell, one toy
    // train hallway ('q', crossed first), one Rolling Marbles lane ('r'), one
    // soldiers' stretch and one Cobweb Block hole, all spaced apart
    level170: { name: 'Level 170', depth: 3, deadEnds: 44, straight: 0.5, relink: true, prune: true, placeTries: 400, goats: 2, marbles: true, floorboards: 3, teddies: 1, jacks: 1, bigTeddies: 1, soldiers: 1, platforms: 1, platformCells: 3 },
    level162: { name: 'Level 162', depth: 3, deadEnds: 46, straight: 0.5, relink: true, prune: true, placeTries: 40, teddies: 1, floorboards: 1 },
};
const rule = RULES[process.argv[2]];
if (!rule) {
    console.error(`Usage: node tools/find-toy-level.mjs <${Object.keys(RULES).join('|')}> [dead ends] [first seed]`);
    process.exit(1);
}
const DEAD_ENDS = Number(process.argv[3] ?? rule.deadEnds);
const FIRST_SEED = Number(process.argv[4] ?? 1);
const COLS = 16;
const ROWS = 16;
const GAP_CELLS = 5; // the tire's gap is 5 corridor cells long
const BELT_CELLS = 4; // a backward belt is 4 corridor cells long, after one floor cell
const SNOWMAN_CELLS = 4; // a snowman's hallway is 4 corridor cells long
const ARM_BELT_CELLS = 6; // a robot-arm belt is 6 corridor cells long, in the middle of its hallway
const DEPTH = rule.depth;
const PLATFORM_CELLS = rule.platformCells ?? 2; // a platform gap's length in corridor cells
const TRENCH_CELLS = 4; // a trench bounce's trench is 4 corridor cells long
const SOLDIER_CELLS = 3; // a Marching Toy Soldiers line marches along 3 straight corridor cells
const TEDDY_CELLS = 5; // a Watching Teddy Bear's stretch is 5 corridor cells long
const FIREFLY_CELLS = 4; // a bright firefly's hallway is 4 corridor cells long
const GOAT_CELLS = 5; // a grumpy goat's hallway is 5 corridor cells long, the path crossing its middle one
const GOAT_ARM = (GOAT_CELLS - 1) / 2; // cells on each side of the path
const CORN_CELLS = rule.cornCells ?? 5; // a cornfield's stretch of the path (at least 4)
const CHICKEN_CELLS = 5; // a chicken's hallway is 5 straight path cells, its coop one cell off the first
const GOATS = rule.goats ?? (rule.goat ? 1 : 0); // how many grumpy goat hallways
// Lay the hallways as the path goes (always for two or more; for one when
// rule.goatEarly, which finds 16 x 16 mazes much faster)
const GOATS_EARLY = GOATS > 1 || !!rule.goatEarly;
const PATH_LENGTH = COLS * ROWS - DEAD_ENDS * DEPTH - (rule.sneaky ? 3 : 0) - GOATS * (GOAT_CELLS - 1) - (rule.chicken ? 1 : 0);
const SEEDS = Number(process.env.SEEDS ?? 4000);
const STEPS_PER_SEED = 200000;

// Every other level's walls, so the new one is clearly different
const shape = (rows) => rows.map((r) => r.replace(/[^#]/g, ' ')).join('\n');
const OTHERS = LEVELS.filter((l) => l.name !== rule.name).map((l) => shape(l.layout));
const MIN_DIFFERENT = 24;
const differentEnough = (s) => OTHERS.every((o) => o.length !== s.length || [...o].filter((ch, k) => ch !== s[k]).length >= MIN_DIFFERENT);
// Start somewhere new: not in the row the level before this one starts in
const previous = LEVELS[LEVELS.findIndex((l) => l.name === rule.name) - 1] ?? LEVELS[LEVELS.length - 1];
const PREVIOUS_START_ROW = Math.floor(previous.layout.findIndex((r) => r.includes('S')) / 4);

const DIRECTIONS = [{ di: 1, dj: 0 }, { di: -1, dj: 0 }, { di: 0, dj: 1 }, { di: 0, dj: -1 }];
const key = (c) => `${c.i},${c.j}`;
const inside = ({ i, j }) => i >= 0 && i < COLS && j >= 0 && j < ROWS;
const neighbours = (c) => DIRECTIONS.map(({ di, dj }) => ({ i: c.i + di, j: c.j + dj })).filter(inside);
const step = (p, q) => `${q.i - p.i},${q.j - p.j}`;
const shuffle = (list, random) => {
    for (let k = list.length - 1; k > 0; k--) {
        const r = Math.floor(random() * (k + 1));
        [list[k], list[r]] = [list[r], list[k]];
    }
    return list;
};

// 3-deep dead ends only fit when every patch of cells left over from the path
// can be cut into 3-cell pieces, so a 3-deep level keeps searching for a path
// whose leftover patches all have a multiple of 3 cells
function leftoverSplits(used) {
    const seen = new Set(used);
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
        if (seen.has(`${i},${j}`)) continue;
        let size = 0;
        const stack = [{ i, j }];
        seen.add(`${i},${j}`);
        while (stack.length) {
            const c = stack.pop();
            size++;
            for (const n of neighbours(c)) if (!seen.has(key(n))) { seen.add(key(n)); stack.push(n); }
        }
        if (size % 3 !== 0) return false;
    }
    return true;
}

// 2-deep dead ends only fit when every patch of cells left over from the
// path has an even number of cells, except the one holding the sneaky
// zapper's 3-cell dead end (odd, and touching one of the path's first 3 cells)
function leftoverPairs(used, path) {
    const seen = new Set(used);
    const early = new Set(path.slice(0, 3).map(key));
    let odd = 0;
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
        if (seen.has(`${i},${j}`)) continue;
        let size = 0;
        let nearStart = false;
        const stack = [{ i, j }];
        seen.add(`${i},${j}`);
        while (stack.length) {
            const c = stack.pop();
            size++;
            for (const n of neighbours(c)) {
                if (early.has(key(n))) nearStart = true;
                if (!seen.has(key(n))) { seen.add(key(n)); stack.push(n); }
            }
        }
        if (size % 2 === 1) {
            if (!rule.sneaky || !nearStart || ++odd > 1) return false;
        }
    }
    return true;
}

// For rule.prune: every patch of unused cells the path's head can no longer
// reach must already have a multiple of 3 cells, and the patches it can
// reach must hold the rest of the path and touch the east edge
function stillSplits(used, head, remaining) {
    const seen = new Set(used);
    const next = new Set(neighbours(head).map(key));
    let room = 0;
    let east = false;
    let odd = 0;
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
        if (seen.has(`${i},${j}`)) continue;
        let size = 0;
        let reachable = false;
        let touchesEast = false;
        const stack = [{ i, j }];
        seen.add(`${i},${j}`);
        while (stack.length) {
            const c = stack.pop();
            size++;
            if (next.has(key(c))) reachable = true;
            if (c.i === COLS - 1) touchesEast = true;
            for (const n of neighbours(c)) if (!seen.has(key(n))) { seen.add(key(n)); stack.push(n); }
        }
        // (one goat: his two arms can still take 2 cells out of up to two
        // patches; with more goats, their arms are already used as the path goes)
        if (reachable) { room += size; east ||= touchesEast; } else if (size % 3 !== 0 && (GOATS !== 1 || GOATS_EARLY || ++odd > 2)) return false;
    }
    return room >= remaining && (east || head.i === COLS - 1);
}

// For rule.prunePairs (2-deep dead ends): every patch of unused cells the
// path's head can no longer reach must already have an even number of cells
// (or, once, an odd one touching the path's first 3 cells for the sneaky
// dead end), and the patches it can reach must hold the rest of the path
function stillPairs(used, head, remaining, path) {
    const seen = new Set(used);
    const next = new Set(neighbours(head).map(key));
    const early = new Set(path.slice(0, 3).map(key));
    let room = 0;
    let east = false;
    let odd = 0;
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
        if (seen.has(`${i},${j}`)) continue;
        let size = 0;
        let reachable = false;
        let touchesEast = false;
        let nearStart = false;
        const stack = [{ i, j }];
        seen.add(`${i},${j}`);
        while (stack.length) {
            const c = stack.pop();
            size++;
            if (next.has(key(c))) reachable = true;
            if (c.i === COLS - 1) touchesEast = true;
            for (const n of neighbours(c)) {
                if (early.has(key(n))) nearStart = true;
                if (!seen.has(key(n))) { seen.add(key(n)); stack.push(n); }
            }
        }
        if (reachable) { room += size; east ||= touchesEast; } else if (size % 2 === 1 && (!rule.sneaky || !nearStart || ++odd > 1)) return false;
    }
    return room >= remaining && (east || head.i === COLS - 1);
}

// Random self-avoiding walk of exactly PATH_LENGTH cells, west edge to east edge
function layPath(random) {
    const start = { i: 0, j: Math.floor(random() * ROWS) };
    const path = [start];
    const used = new Set([key(start)]);
    let steps = 0;
    function extend() {
        if (++steps > STEPS_PER_SEED) return false;
        const last = path[path.length - 1];
        if (path.length === PATH_LENGTH && GOATS_EARLY) return last.i === COLS - 1 && path.goatList.length === GOATS && leftoverSplits(used) && (path.goats = [path.goatList.slice()]).length > 0;
        if (path.length === PATH_LENGTH && GOATS) return last.i === COLS - 1 && (path.goats = goatSets(path, used)).length > 0;
        if (path.length === PATH_LENGTH) return last.i === COLS - 1 && (DEPTH === 3 ? leftoverSplits(used) : leftoverPairs(used, path));
        if (COLS - 1 - last.i > PATH_LENGTH - path.length) return false;
        // rule.chicken: once the path has run straight for CHICKEN_CELLS
        // cells (in its middle part), it can take a free cell next to the
        // first of them for the coop (used from then on, so the rest of the
        // path and the dead ends keep out of it)
        if (rule.chicken && !path.chicken) {
            const s = path.length - CHICKEN_CELLS;
            if (s > Math.floor(PATH_LENGTH * 0.75) - CHICKEN_CELLS) return false;
            const way = s >= 1 ? step(path[s], path[s + 1]) : null;
            if (s >= Math.ceil(PATH_LENGTH * 0.25) && [...Array(CHICKEN_CELLS - 1).keys()].every((d) => step(path[s + d], path[s + d + 1]) === way) && random() < 0.5) {
                for (const coop of shuffle(neighbours(path[s]), random)) {
                    if (used.has(key(coop))) continue;
                    used.add(key(coop));
                    path.chicken = { s, coop };
                    if (rule.prune && stillSplits(used, last, PATH_LENGTH - path.length) && extend()) return true;
                    used.delete(key(coop));
                    path.chicken = null;
                }
            }
        }
        // GOATS > 1: once the path has run straight through a cell (its last
        // three cells in a line), it can take GOAT_ARM free cells straight out
        // on both sides of the middle one for a goat's hallway (used from then
        // on), the goats' path cells at least 3 apart
        if (GOATS_EARLY) {
            path.goatList ??= [];
            const m = path.length - 2;
            const [low, high] = [Math.ceil(PATH_LENGTH * 0.12), Math.floor(PATH_LENGTH * 0.88)];
            if (path.goatList.length < GOATS && m > high) return false;
            const lastGoat = path.goatList[path.goatList.length - 1];
            if (path.goatList.length < GOATS && m >= low && (!lastGoat || m - lastGoat.m >= 3) && step(path[m - 1], path[m]) === step(path[m], path[m + 1]) && random() < 0.25) {
                const b = path[m];
                const across = b.i === path[m - 1].i ? { di: 1, dj: 0 } : { di: 0, dj: 1 };
                const arms = [1, -1].map((sg) => [...Array(GOAT_ARM).keys()].map((d) => ({ i: b.i + sg * (d + 1) * across.di, j: b.j + sg * (d + 1) * across.dj })));
                if (arms.flat().every((x) => inside(x) && !used.has(key(x)))) {
                    for (const x of arms.flat()) used.add(key(x));
                    path.goatList.push({ m, arms });
                    if ((!rule.prune || stillSplits(used, last, PATH_LENGTH - path.length)) && extend()) return true;
                    path.goatList.pop();
                    for (const x of arms.flat()) used.delete(key(x));
                }
            }
        }
        if (rule.prune && !stillSplits(used, last, PATH_LENGTH - path.length)) return false;
        if (rule.prunePairs && path.length >= 3 && !stillPairs(used, last, PATH_LENGTH - path.length, path)) return false;
        const options = path.length === 1 ? [{ i: 1, j: start.j }] : shuffle(neighbours(last), random);
        if (rule.straight && path.length > 1 && random() < rule.straight) {
            const ahead = { i: 2 * last.i - path[path.length - 2].i, j: 2 * last.j - path[path.length - 2].j };
            const k = options.findIndex((c) => key(c) === key(ahead));
            if (k > 0) options.unshift(options.splice(k, 1)[0]);
        }
        for (const next of options) {
            if (used.has(key(next))) continue;
            path.push(next);
            used.add(key(next));
            if (extend()) return true;
            path.pop();
            used.delete(key(next));
        }
        return false;
    }
    return extend() ? path : null;
}

// Where the goat's hallway can go (rule.goat): a path cell m in the middle
// part of the path with the path straight through it (m - 1, m, m + 1), and
// GOAT_ARM free cells straight out from it on both sides, across the path;
// the cells left over after the hallway must still split into dead ends
function goatOptions(path, used, check = true) {
    const out = [];
    const [low, high] = GOATS > 1 ? [0.12, 0.88] : [0.25, 0.75];
    for (let m = Math.ceil(path.length * low); m <= Math.floor(path.length * high); m++) {
        const [a, b, c] = [path[m - 1], path[m], path[m + 1]];
        if (step(a, b) !== step(b, c)) continue;
        const across = b.i === a.i ? { di: 1, dj: 0 } : { di: 0, dj: 1 };
        const arms = [1, -1].map((s) => [...Array(GOAT_ARM).keys()].map((d) => ({ i: b.i + s * (d + 1) * across.di, j: b.j + s * (d + 1) * across.dj })));
        if (!arms.flat().every((x) => inside(x) && !used.has(key(x)))) continue;
        if (!check || leftoverSplits(new Set([...used, ...arms.flat().map(key)]))) out.push({ m, arms });
    }
    return out;
}

// Every way to lay all GOATS goat hallways at once: each a goatOptions
// hallway, no two sharing a cell, their path cells at least 3 apart, and
// the cells left over after all of them still splitting into dead ends
function goatSets(path, used) {
    if (GOATS === 1) return goatOptions(path, used).map((g) => [g]);
    const singles = goatOptions(path, used, false);
    const out = [];
    for (let a = 0; a < singles.length && out.length < 200; a++) for (let b = a + 1; b < singles.length; b++) {
        const [g, h] = [singles[a], singles[b]];
        if (Math.abs(g.m - h.m) < 3) continue;
        const cells = [...g.arms.flat(), ...h.arms.flat()].map(key);
        if (new Set(cells).size !== cells.length) continue;
        if (leftoverSplits(new Set([...used, ...cells]))) out.push([g, h]);
    }
    return out;
}

// Cover the leftover cells with chains DEPTH cells long whose first cell
// touches the path (backtracking, with a budget)
function splitIntoDeadEnds(cells, onPath, random) {
    const left = new Set(cells.map(key));
    const byKey = new Map(cells.map((c) => [key(c), c]));
    const touchesPath = (c) => neighbours(c).some((n) => onPath.has(key(n)));
    let budget = 20000;
    function chainsFrom(start) {
        const out = [];
        const walk = (chain) => {
            if (chain.length === DEPTH) return out.push(chain.slice());
            for (const n of neighbours(chain[chain.length - 1])) {
                if (left.has(key(n)) && !chain.some((c) => key(c) === key(n))) {
                    chain.push(byKey.get(key(n)));
                    walk(chain);
                    chain.pop();
                }
            }
        };
        walk([start]);
        return out;
    }
    const chains = [];
    function cover() {
        if (left.size === 0) return true;
        if (--budget < 0) return false;
        const first = left.values().next().value;
        const options = [];
        for (const k of left) {
            if (!touchesPath(byKey.get(k))) continue;
            for (const chain of chainsFrom(byKey.get(k))) if (chain.some((c) => key(c) === first)) options.push(chain);
        }
        for (const chain of shuffle(options, random)) {
            for (const c of chain) left.delete(key(c));
            chains.push(chain);
            if (cover()) return true;
            chains.pop();
            for (const c of chain) left.add(key(c));
        }
        return false;
    }
    return cover() ? chains : null;
}

// Can the 'X' be seen from anywhere on the given path cells?
function spikeVisible(rows, pathCells, at = null) {
    const isWall = (x, z) => rows[Math.floor(z)]?.[Math.floor(x)] === '#' || rows[Math.floor(z)]?.[Math.floor(x)] === 'D' || rows[Math.floor(z)]?.[Math.floor(x)] === undefined;
    const z0 = at ? at[1] : rows.findIndex((r) => r.includes('X'));
    const x0 = at ? at[0] : rows[z0].indexOf('X');
    const targets = [];
    for (const fa of [-0.2, 0.5, 1.2]) for (const fb of [-0.2, 0.5, 1.2]) targets.push([x0 + fa, z0 + fb]);
    const viewpoints = [];
    for (const c of pathCells) for (const fx of [1.45, 2, 2.5, 3, 3.55]) for (const fz of [1.45, 2, 2.5, 3, 3.55]) viewpoints.push([4 * c.i + fx, 4 * c.j + fz]);
    const clear = ([ax, az], [bx, bz]) => {
        const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.05);
        for (let k = 1; k < n; k++) if (isWall(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n)) return false;
        return true;
    };
    return viewpoints.some((v) => targets.some((t) => clear(v, t)));
}

// Hang the leftover cells off the path: the sneaky dead end (if any) and the
// rest as DEPTH-deep dead ends, each rooted at a random path neighbour
function hang(path, random) {
    const onPath = new Map(path.map((c, index) => [key(c), index]));
    const leftover = [];
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) if (!onPath.has(`${i},${j}`)) leftover.push({ i, j });
    const isLeftover = new Set(leftover.map(key));
    let sneaky = null;
    let rest = leftover;
    if (GOATS) {
        // (up to 24 tries, going round the ways to lay the hallways again if
        // there are fewer: splitting into dead ends is random)
        const sets = shuffle([...path.goats], random).slice(0, 24);
        for (const goats of Array.from({ length: 24 }, (_, k) => sets[k % sets.length])) {
            const hall = new Set(goats.flatMap((goat) => goat.arms.flat()).map(key));
            const chains = splitIntoDeadEnds(leftover.filter((c) => !hall.has(key(c))), onPath, random);
            if (chains) return link(path, null, chains, onPath, random, goats);
        }
        return null;
    }
    if (rule.chicken) {
        const chicken = path.chicken;
        // (dead ends hang only off path cells outside the chicken's hallway)
        const offHall = new Map([...onPath].filter(([, index]) => index < chicken.s || index >= chicken.s + CHICKEN_CELLS));
        const chains = splitIntoDeadEnds(leftover.filter((c) => key(c) !== key(chicken.coop)), offHall, random);
        return chains ? link(path, null, chains, onPath, random, null, chicken) : null;
    }
    if (rule.sneaky) {
        const options = [];
        for (let index = 0; index < 3; index++) {
            const junction = path[index];
            for (const a of neighbours(junction).filter((n) => isLeftover.has(key(n)))) {
                for (const b of neighbours(a).filter((n) => isLeftover.has(key(n)))) {
                    for (const s of neighbours(b).filter((n) => isLeftover.has(key(n)) && key(n) !== key(a))) {
                        const turns = (step(junction, a) !== step(a, b) ? 1 : 0) + (step(a, b) !== step(b, s) ? 1 : 0);
                        if (turns === 1) options.push({ index, junction, a, b, s });
                    }
                }
            }
        }
        // Try each sneaky dead end until the rest splits into dead ends
        let chains = null;
        for (const option of shuffle(options, random).slice(0, 24)) {
            const branch = new Set([option.a, option.b, option.s].map(key));
            chains = splitIntoDeadEnds(leftover.filter((c) => !branch.has(key(c))), onPath, random);
            if (chains) {
                sneaky = option;
                break;
            }
        }
        if (!chains) return null;
        return link(path, sneaky, chains, onPath, random);
    }
    const chains = splitIntoDeadEnds(rest, onPath, random);
    if (!chains) return null;
    return link(path, sneaky, chains, onPath, random);
}

function link(path, sneaky, chains, onPath, random, goats = [], chicken = null) {
    // (nothing but the coop opens off a chicken's hallway, when it can be helped)
    const inHall = (n) => chicken && onPath.get(key(n)) >= chicken.s && onPath.get(key(n)) < chicken.s + CHICKEN_CELLS;
    const roots = chains.map((chain) => {
        const options = shuffle(neighbours(chain[0]).filter((n) => onPath.has(key(n))), random);
        return options.find((n) => !inHall(n)) ?? options[0];
    });
    const links = [];
    for (let i = 0; i < COLS; i++) {
        links[i] = [];
        for (let j = 0; j < ROWS; j++) links[i][j] = [];
    }
    const link = (p, q) => {
        links[p.i][p.j].push(q);
        links[q.i][q.j].push(p);
    };
    for (let k = 1; k < path.length; k++) link(path[k - 1], path[k]);
    if (sneaky) {
        link(sneaky.junction, sneaky.a);
        link(sneaky.a, sneaky.b);
        link(sneaky.b, sneaky.s);
    }
    chains.forEach((chain, c) => {
        link(chain[0], roots[c]);
        for (let k = 1; k < chain.length; k++) link(chain[k - 1], chain[k]);
    });
    // Each goat's hallway: straight out from its path cell on both sides
    for (const goat of goats) for (const arm of goat.arms) [path[goat.m], ...arm].forEach((c, k, all) => k && link(all[k - 1], c));
    // The chicken's coop: one cell off the hallway's first cell
    if (chicken) link(path[chicken.s], chicken.coop);
    return { links, sneaky, chains, goats, chicken, roots: roots.map((r) => onPath.get(key(r))) };
}

// Place the path obstacles: gaps and belts, with the spacing rule. Each
// obstacle is a span [from, to] of path indexes; two spans need at least 2
// path cells between.
function place(path, hung, random) {
    const { links } = hung;
    const plain = (n) => n > 0 && n < path.length - 1 && links[path[n].i][path[n].j].length === 2 && step(path[n - 1], path[n]) === step(path[n], path[n + 1]);
    const only = (n) => links[path[n].i][path[n].j].length === 2;
    const apart = (a, b) => a[1] + 3 <= b[0] || b[1] + 3 <= a[0];
    const spans = [];
    if (hung.sneaky) spans.push([hung.sneaky.index, hung.sneaky.index]);
    const fits = (span) => spans.every((s) => apart(s, span));
    const out = { rivers: [], belts: [], armBelts: [], platforms: [], slippery: [], caramel: [] };
    // Each goat's hallway is one obstacle on the path, at its middle cell
    for (const goat of hung.goats) spans.push([goat.m, goat.m]);
    // The chicken's hallway is one obstacle on the path, all of it
    if (hung.chicken) spans.push([hung.chicken.s, hung.chicken.s + CHICKEN_CELLS - 1]);
    // Platform gaps (Level 17's): PLATFORM_CELLS plain path cells from g,
    // straight from g - 1 to g + PLATFORM_CELLS, in the middle part of the path
    const last = PLATFORM_CELLS - 1;
    // Two pits each in their own straight stretch: the path turns somewhere
    // between them
    const stretchTurns = (a, b) => {
        const [lo, hi] = a < b ? [a, b] : [b, a];
        for (let i = lo; i < hi; i++) if (step(path[i - 1], path[i]) !== step(path[i], path[i + 1])) return true;
        return false;
    };
    // Each gap: rule.gaps lists them one by one (cells, cannon or plank);
    // otherwise rule.platforms gaps of PLATFORM_CELLS, all cannon or all not
    // (rule.trenches: trench bounces, TRENCH_CELLS long, after the platform gaps)
    const gapRules = rule.gaps ?? [...[...Array(rule.platforms ?? 0)].map(() => ({ cells: PLATFORM_CELLS, cannon: !!rule.cannon })),
        ...[...Array(rule.trenches ?? 0)].map(() => ({ cells: TRENCH_CELLS, trench: true }))];
    out.gapKinds = [];
    for (const gapRule of gapRules) {
        const options = [];
        const cells = gapRule.cells;
        const end = cells - 1;
        // (A cannon ride: the cannons' cells g - 1 and g + cells are plain too, and part of its span)
        const cannon = gapRule.cannon ? 1 : 0;
        for (let g = 2 + cannon; g < path.length - 2 - cells - cannon; g++) if ([...Array(cells + 2 * cannon).keys()].every((d) => plain(g - cannon + d)) && g >= path.length * 0.25 && g + end <= path.length * 0.8 && fits([g - cannon, g + end + cannon])
            && (!rule.ownStretch || out.platforms.every((h) => stretchTurns(h, g)))) options.push(g);
        if (options.length === 0) return null;
        const g = options[Math.floor(random() * options.length)];
        out.platforms.push(g);
        out.gapKinds.push(gapRule);
        spans.push([g - cannon, g + end + cannon]);
    }
    // The space door (Level 12's): the wall gap between path cells d and
    // d + 1, path straight from d - 1 to d + 2, not by the start or the exit
    if (rule.spaceDoor) {
        const options = [];
        for (let d = 1; d < path.length - 2; d++) {
            const dir = step(path[d], path[d + 1]);
            if (d < path.length * 0.25 || d > path.length * 0.8) continue;
            if (step(path[d - 1], path[d]) === dir && step(path[d + 1], path[d + 2]) === dir && fits([d, d + 1])) options.push(d);
        }
        if (options.length === 0) return null;
        out.door = options[Math.floor(random() * options.length)];
        spans.push([out.door, out.door + 1]);
    }
    // The button door: the wall gap between path cells d and d + 1, path
    // straight from d - 1 to d + 2, not by the start or the exit; its button
    // is in the last cell of a 2-deep wrong way branching off the path at
    // most 16 cells before the door (so it can be reached without passing it)
    // (rule.buttonDoors: how many, each with its own button and wrong way)
    out.buttonDoors = [];
    for (let n = 0; n < (rule.buttonDoor ? rule.buttonDoors ?? 1 : 0); n++) {
        const options = [];
        const [low, high] = (rule.buttonDoors ?? 1) > 1 ? [0.2, 0.85] : [0.3, 0.8];
        for (let d = 1; d < path.length - 2; d++) {
            const dir = step(path[d], path[d + 1]);
            if (d < path.length * low || d > path.length * high) continue;
            if (step(path[d - 1], path[d]) !== dir || step(path[d + 1], path[d + 2]) !== dir || !fits([d, d + 1])) continue;
            hung.chains.forEach((chain, c) => {
                const at = hung.roots[c];
                if (chain.length === DEPTH && at < d && at >= d - 10 && chain !== out.bigCane?.chain && out.buttonDoors.every((b) => b.chain !== chain)) options.push({ door: d, chain, at });
            });
        }
        if (options.length === 0) return null;
        const o = options[Math.floor(random() * options.length)];
        out.buttonDoors.push(o);
        spans.push([o.door, o.door + 1]);
    }
    out.buttonDoors.sort((a, b) => a.door - b.door);
    // The fossil hunt: each fossil in the last cell of its own spike-free
    // wrong way, one wrong way branching off each part of the path (the
    // first third, the middle third, the last third for 3 fossils)
    out.fossils = [];
    for (let n = 0; n < (rule.fossils ?? 0); n++) {
        const options = [];
        const [low, high] = [path.length * n / rule.fossils, path.length * (n + 1) / rule.fossils];
        hung.chains.forEach((chain, c) => {
            const at = hung.roots[c];
            const turns = chain.filter((cell, k) => k > 0 && step(chain[k - 1], cell) !== step(k > 1 ? chain[k - 2] : path[at], chain[k - 1])).length;
            if (rule.hiddenFossils && turns !== 1) return;
            if (chain.length === DEPTH && at >= low && at < high && chain !== hung.sneaky?.chain && chain !== out.bigCane?.chain
                && out.buttonDoors.every((b) => b.chain !== chain)) options.push({ chain, at });
        });
        if (options.length === 0) return null;
        out.fossils.push(options[Math.floor(random() * options.length)]);
    }
    out.buttonDoor = out.buttonDoors[0];
    // The spinning secret wall: the wall gap between path cells w and w + 1,
    // with the path straight from w - 1 to w + 2 and nothing branching off
    // cells w and w + 1, so from either side the corridor seems to end at it
    // A cloud trampoline is placed the same way: the wall gap between path
    // cells w and w + 1 is shut (an ordinary wall), and the trampoline fills
    // cell w, so the corridor seems to end at that wall
    // (rule.trampolines: how many, each at its own wall)
    out.spinWalls = [];
    for (let n = 0; n < (rule.spinWall || rule.trampoline ? rule.trampolines ?? 1 : 0); n++) {
        const options = [];
        const [low, high] = (rule.trampolines ?? 1) > 1 ? [0.15, 0.9] : [0.25, 0.85];
        for (let w = 2; w < path.length - 3; w++) {
            if (w < path.length * low || w > path.length * high) continue;
            if (plain(w) && plain(w + 1) && fits([w, w + 1])) options.push(w);
        }
        if (options.length === 0) return null;
        const w = options[Math.floor(random() * options.length)];
        out.spinWalls.push(w);
        spans.push([w, w + 1]);
    }
    out.spinWalls.sort((a, b) => a - b);
    out.spinWall = out.spinWalls[0];
    // Slippery spots (Level 13's): a plain path cell, kept well away from the
    // door (at least 6 path cells between)
    for (let n = 0; n < (rule.slippery ?? 0); n++) {
        const options = [];
        for (let k = 1; k < path.length - 1; k++) {
            if (!plain(k) || !fits([k, k])) continue;
            if (out.door !== undefined && (k <= out.door ? out.door - k : k - out.door - 1) < 7) continue;
            options.push(k);
        }
        if (options.length === 0) return null;
        const k = options[Math.floor(random() * options.length)];
        out.slippery.push(k);
        spans.push([k, k]);
    }
    // Gaps: GAP_CELLS plain cells (so the path runs straight from g - 1 to g + GAP_CELLS)
    const cells = [...Array(GAP_CELLS).keys()];
    for (let r = 0; r < (rule.gaps ?? 0); r++) {
        const options = [];
        for (let g = 3; g < path.length - GAP_CELLS - 1; g++) if (cells.every((d) => plain(g + d)) && fits([g, g + GAP_CELLS - 1])) options.push(g);
        if (options.length === 0) return null;
        const g = options[Math.floor(random() * options.length)];
        out.rivers.push(g);
        spans.push([g, g + GAP_CELLS - 1]);
    }
    // Belts: a hallway h .. e, straight, only the path through it, the path
    // turning into h and out of e; the belt is cells b .. b + BELT_CELLS - 1
    // with h < b and b + BELT_CELLS - 1 < e
    for (let n = 0; n < (rule.belts ?? 0); n++) {
        const options = [];
        for (let h = 2; h < path.length - 2; h++) {
            const dir = step(path[h], path[h + 1]);
            if (step(path[h - 1], path[h]) === dir || !only(h)) continue;
            let e = h + 1;
            while (e + 1 < path.length - 1 && only(e) && step(path[e], path[e + 1]) === dir) e++;
            if (!only(e) || e - h + 1 < BELT_CELLS + 2) continue;
            if (!fits([h, e])) continue;
            for (let b = h + 1; b + BELT_CELLS - 1 < e; b++) options.push({ h, e, b });
        }
        if (options.length === 0) return null;
        const o = options[Math.floor(random() * options.length)];
        out.belts.push(o);
        spans.push([o.h, o.e]);
    }
    // Robot-arm belts: a hallway h .. e like a backward belt's; the belt is
    // cells b .. b + ARM_BELT_CELLS - 1 in its middle
    for (let n = 0; n < (rule.armBelts ?? 0); n++) {
        const options = [];
        for (let h = 2; h < path.length - 2; h++) {
            const dir = step(path[h], path[h + 1]);
            if (step(path[h - 1], path[h]) === dir || !only(h)) continue;
            let e = h + 1;
            while (e + 1 < path.length - 1 && only(e) && step(path[e], path[e + 1]) === dir) e++;
            if (!only(e) || e - h + 1 < ARM_BELT_CELLS + 2) continue;
            if (!fits([h, e])) continue;
            for (let b = h + 1; b + ARM_BELT_CELLS - 1 < e; b++) {
                const before = b - h;
                const after = e - (b + ARM_BELT_CELLS - 1);
                if (Math.abs(before - after) <= 1) options.push({ h, e, b });
            }
        }
        if (options.length === 0) return null;
        const o = options[Math.floor(random() * options.length)];
        out.armBelts.push(o);
        spans.push([o.h, o.e]);
    }
    // Windy hallways: rule.windCells path cells w .. w + windCells - 1 with the
    // path running straight through all of them (straight in from w - 1 and
    // on out to the next cell) and no wrong way branching off them
    out.winds = [];
    const windCells = rule.windCells ?? 4;
    for (let n = 0; n < (rule.winds ?? 0); n++) {
        const options = [];
        for (let w = 2; w + windCells < path.length - 1; w++) {
            const dir = step(path[w - 1], path[w]);
            const cells = [...Array(windCells).keys()].map((d) => w + d);
            if (!cells.every(only) || ![...cells, w + windCells].every((k) => step(path[k - 1], path[k]) === dir)) continue;
            if (fits([w, w + windCells - 1]) && out.winds.every((o) => stretchTurns(o, w))) options.push(w);
        }
        if (options.length === 0) return null;
        const w = options[Math.floor(random() * options.length)];
        out.winds.push(w);
        spans.push([w, w + windCells - 1]);
    }
    // Thick fog: rule.fogCells path cells f .. f + fogCells - 1 with the path
    // running straight through all of them (straight in from f - 1 and on out
    // to the next cell, so the fog bank shows on the way up to it); wrong ways
    // may branch off inside it
    out.fogs = [];
    const fogCells = rule.fogCells ?? 3;
    for (let n = 0; n < (rule.fogs ?? 0); n++) {
        const options = [];
        for (let f = 2; f + fogCells < path.length - 1; f++) {
            if (f < path.length * 0.2 || f + fogCells > path.length * 0.85) continue;
            const dir = step(path[f - 1], path[f]);
            if (![...Array(fogCells + 1).keys()].every((d) => step(path[f + d - 1], path[f + d]) === dir)) continue;
            if (fits([f, f + fogCells - 1])) options.push(f);
        }
        if (options.length === 0) return null;
        const f = options[Math.floor(random() * options.length)];
        out.fogs.push(f);
        spans.push([f, f + fogCells - 1]);
    }
    // Cornfields: CORN_CELLS path cells c .. c + CORN_CELLS - 1 in the
    // middle part of the path, turning at least once inside, with at least
    // one wrong way (its whole chain) branching off inside; that wrong way
    // is corn too
    out.cornfields = [];
    for (let n = 0; n < (rule.cornfields ?? 0); n++) {
        const options = [];
        for (let c = 2; c + CORN_CELLS < path.length - 1; c++) {
            if (c < path.length * 0.2 || c + CORN_CELLS > path.length * 0.85) continue;
            let turns = 0;
            for (let k = c + 1; k < c + CORN_CELLS - 1; k++) if (step(path[k - 1], path[k]) !== step(path[k], path[k + 1])) turns++;
            if (turns === 0) continue;
            const wrong = hung.roots.map((at, w) => (at >= c && at < c + CORN_CELLS ? w : -1)).filter((w) => w >= 0);
            if (wrong.length === 0) continue;
            if (hung.goats.some((goat) => goat.m >= c && goat.m < c + CORN_CELLS)) continue;
            if (fits([c, c + CORN_CELLS - 1])) options.push({ c, wrong });
        }
        if (options.length === 0) return null;
        const pick = options[Math.floor(random() * options.length)];
        out.cornfields.push(pick);
        spans.push([pick.c, pick.c + CORN_CELLS - 1]);
    }
    // The zapper on the path: plain, with the path straight from k - 2 to
    // k + 1 (visible on approach), in the middle part of the path
    if (rule.pathCane) {
        const options = [];
        for (let k = Math.ceil(path.length * 0.3); k <= Math.floor(path.length * 0.8); k++) {
            if (plain(k) && step(path[k - 2], path[k - 1]) === step(path[k - 1], path[k]) && fits([k, k])) options.push(k);
        }
        if (options.length === 0) return null;
        out.pathCane = options[Math.floor(random() * options.length)];
        spans.push([out.pathCane, out.pathCane]);
    }
    // Sleepy mushrooms (rule.sleepies, Level 148 on): each placed like the
    // path spike, a plain cell in a straight stretch visible on approach
    out.sleepies = [];
    for (let n = 0; n < (rule.sleepies ?? 0); n++) {
        const options = [];
        for (let k = Math.ceil(path.length * 0.15); k <= Math.floor(path.length * 0.85); k++) {
            if (plain(k) && step(path[k - 2], path[k - 1]) === step(path[k - 1], path[k]) && fits([k, k])) options.push(k);
        }
        if (options.length === 0) return null;
        const k = options[Math.floor(random() * options.length)];
        out.sleepies.push(k);
        spans.push([k, k]);
    }
    // The big spike: a straight dead end (all DEPTH cells in a line from its opening)
    if (rule.bigCane) {
        const options = hung.chains.map((chain, c) => ({ chain, at: hung.roots[c] }))
            .filter(({ chain, at }) => out.buttonDoors.every((b) => b.chain !== chain) && out.fossils.every((f) => f.chain !== chain) && chain.every((cell, n) => step(n === 0 ? path[at] : chain[n - 1], cell) === step(path[at], chain[0])) && fits([at, at]));
        if (options.length === 0) return null;
        out.bigCane = options[Math.floor(random() * options.length)];
        spans.push([out.bigCane.at, out.bigCane.at]);
    }
    // The water current (Level 41's): path cell k with the path straight
    // through it and exactly one dead end (2 cells, not the big urchin's)
    // branching off sideways, in the middle part of the path
    if (rule.current) {
        const options = [];
        for (let k = 2; k < path.length - 2; k++) {
            if (step(path[k - 1], path[k]) !== step(path[k], path[k + 1]) || links[path[k].i][path[k].j].length !== 3) continue;
            if (k < path.length * 0.2 || k > path.length * 0.8 || !fits([k, k])) continue;
            const c = hung.chains.findIndex((chain, n) => hung.roots[n] === k);
            if (c < 0 || hung.chains[c].length !== 2 || hung.chains[c] === out.bigCane?.chain) continue;
            options.push({ index: k, into: hung.chains[c][0] });
        }
        if (options.length === 0) return null;
        out.current = options[Math.floor(random() * options.length)];
        spans.push([out.current.index, out.current.index]);
    }
    // Steam vents (Level 61's): a plain cell k with the path straight from
    // k - 2 to k + 1; a puff pushes you back into cell k - 1, so that cell
    // must be free of any other obstacle too
    out.vents = [];
    // Two tails each in their own straight stretch: the path turns
    // somewhere between them
    const turnBetween = (a, b) => {
        const [lo, hi] = a < b ? [a, b] : [b, a];
        for (let i = lo; i < hi; i++) if (step(path[i - 1], path[i]) !== step(path[i], path[i + 1])) return true;
        return false;
    };
    // A big wave (Pirate Ship World) sits along the ship's rail: its cell is
    // on the maze's outer edge with the path running beside that edge
    const onRail = (k) => {
        const [dx] = step(path[k - 1], path[k]).split(',').map(Number);
        const { i, j } = path[k];
        return dx !== 0 ? j === 0 || j === ROWS - 1 : i === 0 || i === COLS - 1;
    };
    for (let v = 0; v < (rule.vents ?? 0); v++) {
        const options = [];
        for (let k = 3; k < path.length - 2; k++) {
            if (plain(k) && plain(k - 1) && step(path[k - 2], path[k - 1]) === step(path[k - 1], path[k]) && fits([k - 1, k])
                && (!rule.rail || onRail(k))
                && (!rule.ownStretch || out.vents.every((j) => turnBetween(j, k)))) options.push(k);
        }
        if (options.length === 0) return null;
        const k = options[Math.floor(random() * options.length)];
        out.vents.push(k);
        spans.push([k - 1, k]);
    }
    // Lava geysers (Level 63's) and trapdoors (Level 104's): a plain cell in
    // a straight stretch
    out.geysers = [];
    for (let v = 0; v < (rule.geysers ?? rule.trapdoors ?? 0); v++) {
        const options = [];
        for (let k = 3; k < path.length - 2; k++) {
            if (plain(k) && step(path[k - 2], path[k - 1]) === step(path[k - 1], path[k]) && fits([k, k])) options.push(k);
        }
        if (options.length === 0) return null;
        const k = options[Math.floor(random() * options.length)];
        out.geysers.push(k);
        spans.push([k, k]);
    }
    // Level 105's order along the path: a trapdoor, the button's wrong way,
    // then the other trapdoor
    if (rule.order) {
        const [first, second] = [...out.geysers].sort((a, b) => a - b);
        if (!(first < out.buttonDoor.at && out.buttonDoor.at < second)) return null;
    }
    // Level 110's order along the path: carpet, trapdoor, trapdoor, carpet,
    // spinning wall, then rule.finaleOrder wrong ways branching off after it
    if (rule.finaleOrder) {
        const [p0, p1] = [...out.platforms].sort((a, b) => a - b);
        const [t0, t1] = [...out.geysers].sort((a, b) => a - b);
        if (!(p0 < t0 && t1 < p1 && p1 < out.spinWall)) return null;
        if (hung.roots.filter((at) => at > out.spinWall + 1).length < rule.finaleOrder) return null;
    }
    // Snowmen (Level 72's): a hallway h .. h + SNOWMAN_CELLS - 1 with only
    // the path through it, straight all the way, and the path turning out of
    // its last cell
    out.snowmen = [];
    for (let s = 0; s < (rule.snowmen ?? 0); s++) {
        const options = [];
        const end = SNOWMAN_CELLS - 1;
        for (let h = 2; h + end + 1 < path.length - 1; h++) {
            const cells = [...Array(SNOWMAN_CELLS).keys()].map((d) => h + d);
            if (!cells.every(only)) continue;
            if (!cells.slice(1).every((n) => step(path[n - 1], path[n]) === step(path[h], path[h + 1]))) continue;
            if (step(path[h + end], path[h + end + 1]) === step(path[h], path[h + 1])) continue;
            if (fits([h, h + end])) options.push(h);
        }
        if (options.length === 0) return null;
        const h = options[Math.floor(random() * options.length)];
        out.snowmen.push(h);
        spans.push([h, h + end]);
    }
    // Bright fireflies (Level 144 on): like a snowman's hallway, h .. h +
    // FIREFLY_CELLS - 1 with only the path through it, straight all the way,
    // the path turning out of its last cell, where the firefly hovers
    out.fireflies = [];
    for (let s = 0; s < (rule.fireflies ?? 0); s++) {
        const options = [];
        const end = FIREFLY_CELLS - 1;
        for (let h = 2; h + end + 1 < path.length - 1; h++) {
            const cells = [...Array(FIREFLY_CELLS).keys()].map((d) => h + d);
            if (!cells.every(only)) continue;
            if (!cells.slice(1).every((n) => step(path[n - 1], path[n]) === step(path[h], path[h + 1]))) continue;
            if (step(path[h + end], path[h + end + 1]) === step(path[h], path[h + 1])) continue;
            if (fits([h, h + end])) options.push(h);
        }
        if (options.length === 0) return null;
        const h = options[Math.floor(random() * options.length)];
        out.fireflies.push(h);
        spans.push([h, h + end]);
    }
    // Thin ice on the path (Level 73's): a plain cell, the path straight
    // from n - 2 to n + 2
    out.thinIce = [];
    for (let t = 0; t < (rule.thinIce ?? 0); t++) {
        const options = [];
        for (let n = 3; n < path.length - 3; n++) {
            if (plain(n) && step(path[n - 2], path[n - 1]) === step(path[n - 1], path[n]) && step(path[n + 1], path[n + 2]) === step(path[n], path[n + 1]) && fits([n, n])) options.push(n);
        }
        if (options.length === 0) return null;
        const n = options[Math.floor(random() * options.length)];
        out.thinIce.push(n);
        spans.push([n, n]);
    }
    // Watching Teddy Bears (Level 162 on): TEDDY_CELLS path cells in a
    // straight line with only the path through them, the path turning into
    // the first and out of the last (so both end walls are solid)
    out.teddies = [];
    for (let t = 0; t < (rule.teddies ?? 0); t++) {
        const options = [];
        const end = TEDDY_CELLS - 1;
        for (let h = 2; h + end + 1 < path.length - 1; h++) {
            const cells = [...Array(TEDDY_CELLS).keys()].map((d) => h + d);
            if (!cells.every(only)) continue;
            const way = step(path[h], path[h + 1]);
            if (!cells.slice(0, -1).every((n) => step(path[n], path[n + 1]) === way)) continue;
            if (step(path[h - 1], path[h]) === way || step(path[h + end], path[h + end + 1]) === way) continue;
            if (fits([h, h + end])) options.push(h);
        }
        if (options.length === 0) return null;
        const h = options[Math.floor(random() * options.length)];
        out.teddies.push(h);
        spans.push([h, h + end]);
    }
    // Marching Toy Soldiers (Level 166 on): SOLDIER_CELLS path cells with
    // only the path through them and the path straight from the cell before
    // them to the cell after them (so the line marches along a straight
    // hallway with open ends)
    out.soldiers = [];
    for (let t = 0; t < (rule.soldiers ?? 0); t++) {
        const options = [];
        for (let h = 2; h + SOLDIER_CELLS + 1 < path.length - 1; h++) {
            const cells = [...Array(SOLDIER_CELLS).keys()].map((d) => h + d);
            if (!cells.every(only)) continue;
            const way = step(path[h - 1], path[h]);
            if (![...Array(SOLDIER_CELLS + 1).keys()].every((d) => step(path[h - 1 + d], path[h + d]) === way)) continue;
            if (fits([h, h + SOLDIER_CELLS - 1])) options.push(h);
        }
        if (options.length === 0) return null;
        const h = options[Math.floor(random() * options.length)];
        out.soldiers.push(h);
        spans.push([h, h + SOLDIER_CELLS - 1]);
    }
    // Jack-in-the-Boxes (Level 163 on): like a floorboard, a plain cell
    // with the path straight from n - 1 to n + 1; the box sits against one
    // side wall
    out.jacks = [];
    for (let t = 0; t < (rule.jacks ?? 0); t++) {
        const options = [];
        for (let n = 3; n < path.length - 3; n++) if (plain(n) && fits([n, n])) options.push(n);
        if (options.length === 0) return null;
        const n = options[Math.floor(random() * options.length)];
        out.jacks.push({ n, side: random() < 0.5 ? 1 : 3 });
        spans.push([n, n]);
    }
    // Teddy Bear Walls (Level 167 on): a plain cell, like a jack's
    out.bigTeddies = [];
    for (let t = 0; t < (rule.bigTeddies ?? 0); t++) {
        const options = [];
        for (let n = 3; n < path.length - 3; n++) if (plain(n) && fits([n, n])) options.push(n);
        if (options.length === 0) return null;
        const n = options[Math.floor(random() * options.length)];
        out.bigTeddies.push(n);
        spans.push([n, n]);
    }
    // Creaky floorboards (Level 161 on): like thin ice, a plain cell with the
    // path straight from n - 2 to n + 2; the board lies along one side wall
    out.floorboards = [];
    for (let t = 0; t < (rule.floorboards ?? 0); t++) {
        const options = [];
        for (let n = 3; n < path.length - 3; n++) {
            if (plain(n) && step(path[n - 2], path[n - 1]) === step(path[n - 1], path[n]) && step(path[n + 1], path[n + 2]) === step(path[n], path[n + 1]) && fits([n, n])) options.push(n);
        }
        if (options.length === 0) return null;
        const n = options[Math.floor(random() * options.length)];
        out.floorboards.push({ n, side: random() < 0.5 ? 1 : 3 });
        spans.push([n, n]);
    }
    // Caramel spots (Level 52's): plain path cells
    for (let n = 0; n < (rule.caramelPath ?? 0); n++) {
        const options = [];
        for (let c = 2; c < path.length - 2; c++) if (plain(c) && fits([c, c])) options.push(c);
        if (options.length === 0) return null;
        const c = options[Math.floor(random() * options.length)];
        out.caramel.push(c);
        spans.push([c, c]);
    }
    return out;
}

// The big zapper's block: the dead end's first block in from the opening, across its middle
function rowBlock(from, cell) {
    const di = cell.i - from.i;
    const dj = cell.j - from.j;
    return [di === 0 ? 4 * cell.i + 2 : 4 * cell.i + (di > 0 ? 1 : 3), dj === 0 ? 4 * cell.j + 2 : 4 * cell.j + (dj > 0 ? 1 : 3)];
}

function gapBlocks(cells) {
    const out = [];
    const x0 = 4 * Math.min(...cells.map((c) => c.i)) + 1;
    const z0 = 4 * Math.min(...cells.map((c) => c.j)) + 1;
    const x1 = 4 * Math.max(...cells.map((c) => c.i)) + 3;
    const z1 = 4 * Math.max(...cells.map((c) => c.j)) + 3;
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) out.push([x, z]);
    return out;
}
let best = null;
const why = {};
const fail = (k) => { why[k] = (why[k] ?? 0) + 1; };
for (let seed = FIRST_SEED; seed < FIRST_SEED + SEEDS && !best; seed++) {
    const random = mulberry32(seed);
    const path = layPath(random);
    if (!path || path[0].j === PREVIOUS_START_ROW) { fail('path'); continue; }
    let hung = hang(path, random);
    if (!hung) { fail('hang'); continue; }
    const startCell = path[0];
    const exitCell = path[path.length - 1];
    const onPath = new Map(path.map((c, index) => [key(c), index]));
    // Placing is random, so a crowded level can ask for many tries; with
    // armBelts, each try also hangs the dead ends off new path cells (so a
    // long hallway can be left clear)
    for (let t = 0; t < (rule.placeTries ?? 1) && !best; t++) {
        if (t > 0 && (rule.armBelts || rule.relink)) hung = link(path, hung.sneaky, hung.chains, onPath, random, hung.goats, hung.chicken);
        // (no wrong way opens off the chicken's hallway; only its coop does)
        if (hung.chicken && hung.roots.some((at) => at >= hung.chicken.s && at < hung.chicken.s + CHICKEN_CELLS)) { fail('hall'); continue; }
        const analysis = analyzeMaze(hung.links, startCell, exitCell);
        const { solution, maxBranchDepth } = analysis;
        // (the goats' arm ends aren't wrong ways)
        const armEnds = new Set([...hung.goats.flatMap((goat) => goat.arms).map((arm) => key(arm[arm.length - 1])), ...(hung.chicken ? [key(hung.chicken.coop)] : [])]);
        const deadEnds = analysis.deadEnds.filter((d) => !armEnds.has(key(d)));
        if (solution.length !== PATH_LENGTH || deadEnds.length !== DEAD_ENDS + (rule.sneaky ? 1 : 0)) { fail('count'); break; }
        if (maxBranchDepth !== (rule.sneaky ? Math.max(3, DEPTH) : DEPTH)) { fail('depth'); break; }
        if (!deadEnds.every((d) => d.depth === DEPTH || (rule.sneaky && d.depth === 3))) break;
        const placed = place(path, hung, random);
        if (!placed) { fail('place'); continue; }
        const plainLayout = toLayout(hung.links, { startCell, exitCell, spikeCell: hung.sneaky?.s });
        if (!differentEnough(shape(plainLayout))) { fail('same'); continue; }
        if (hung.sneaky && spikeVisible(plainLayout, solution)) { fail('visible'); continue; }
        if (rule.hiddenFossils && placed.fossils.some(({ chain }) => spikeVisible(plainLayout, solution, [4 * chain[chain.length - 1].i + 2, 4 * chain[chain.length - 1].j + 2]))) { fail('fossilVisible'); continue; }
        best = { seed, path, hung, placed, solution, deadEnds, startCell, exitCell };
    }
}
if (!best) {
    console.error('No maze found; loosen the rules.', JSON.stringify(why));
    process.exit(1);
}

const { path, hung, placed } = best;
const layout = toLayout(hung.links, { startCell: best.startCell, exitCell: best.exitCell, spikeCell: hung.sneaky ? hung.sneaky.s : placed.pathCane !== undefined ? path[placed.pathCane] : null }).map((r) => r.split(''));
const put = ([x, z], ch) => { layout[z][x] = ch; };
if (hung.sneaky && placed.pathCane !== undefined) put([4 * path[placed.pathCane].i + 2, 4 * path[placed.pathCane].j + 2], 'Z');
if (rule.sleepy && placed.pathCane !== undefined) put([4 * path[placed.pathCane].i + 2, 4 * path[placed.pathCane].j + 2], 'z');
for (const k of placed.sleepies) put([4 * path[k].i + 2, 4 * path[k].j + 2], 'z');
if (placed.bigCane) put(rowBlock(path[placed.bigCane.at], placed.bigCane.chain[0]), 'Y');
if (placed.current) {
    const cell = path[placed.current.index];
    for (const b of gapBlocks([cell])) put(b, 'W');
    put([4 * placed.current.into.i + 2, 4 * placed.current.into.j + 2], 'V');
}
const platformOrder = [...placed.platforms].sort((a, b) => a - b);
placed.platforms.forEach((g, n) => {
    const { cells, plank, trench } = placed.gapKinds[n];
    for (const b of gapBlocks([path[g], path[g + cells - 1]])) put(b, trench ? 'b' : (rule.fast ?? []).includes(platformOrder.indexOf(g)) || (rule.gaps && plank) ? 'F' : 'O');
});
for (const c of placed.caramel) for (const b of gapBlocks([path[c]])) put(b, 'C');
// (rule.marbles: the hallway the path crosses first is the toy train's ('q'),
// the other the Rolling Marbles lane ('r'))
[...hung.goats].sort((a, b) => a.m - b.m).forEach((goat, k) => { for (const b of gapBlocks(goat.arms.map((arm) => arm[arm.length - 1]))) put(b, rule.marbles && k === 1 ? 'r' : 'q'); });
// The chicken's hallway ('n') and its coop ('o', with the opening into it)
if (hung.chicken) {
    const { s, coop } = hung.chicken;
    for (const b of gapBlocks([path[s], path[s + CHICKEN_CELLS - 1]])) put(b, 'n');
    for (const b of gapBlocks([coop])) put(b, 'o');
    const a = path[s];
    for (const d of [1, 2, 3]) put(a.i !== coop.i ? [4 * Math.max(a.i, coop.i), 4 * a.j + d] : [4 * a.i + d, 4 * Math.max(a.j, coop.j)], 'o');
}
const WIND_LETTERS = { '1,0': '>', '-1,0': '<', '0,1': 'v', '0,-1': '^' };
const windLetter = (w) => {
    const [dx, dz] = step(path[w], path[w + 1]).split(',').map(Number);
    return WIND_LETTERS[rule.windAgainst ? `${-dx},${-dz}` : `${dx},${dz}`];
};
for (const w of placed.winds) for (const b of gapBlocks([path[w], path[w + (rule.windCells ?? 4) - 1]])) put(b, windLetter(w));
for (const f of placed.fogs) for (const b of gapBlocks([path[f], path[f + (rule.fogCells ?? 3) - 1]])) put(b, 'g');
// A cornfield: its cells (path and wrong way) and the openings between them
const opening = (a, b) => [1, 2, 3].map((d) => (a.i !== b.i ? [4 * Math.max(a.i, b.i), 4 * a.j + d] : [4 * a.i + d, 4 * Math.max(a.j, b.j)]));
for (const { c, wrong } of placed.cornfields) {
    const stretch = [...Array(CORN_CELLS).keys()].map((d) => path[c + d]);
    const pairs = stretch.slice(1).map((cell, d) => [stretch[d], cell]);
    for (const w of wrong) {
        const chain = hung.chains[w];
        pairs.push([path[hung.roots[w]], chain[0]], ...chain.slice(1).map((cell, d) => [chain[d], cell]));
    }
    const cells = [...stretch, ...wrong.flatMap((w) => hung.chains[w])];
    for (const cell of cells) for (const b of gapBlocks([cell])) put(b, 'c');
    for (const [a, b] of pairs) for (const blk of opening(a, b)) put(blk, 'c');
}
for (const k of placed.vents) {
    for (const b of gapBlocks([path[k]])) put(b, 'H');
    put([4 * path[k - 1].i + 2, 4 * path[k - 1].j + 2], 'Q');
}
for (const k of placed.geysers) for (const b of gapBlocks([path[k]])) put(b, 'K');
for (const n of placed.thinIce) for (const b of gapBlocks([path[n]])) put(b, 'T');
// A Watching Teddy Bear: its stretch ('h') and the bear ('t', the middle
// block against the first cell's end wall)
for (const h of placed.teddies) {
    for (const b of gapBlocks([path[h], path[h + TEDDY_CELLS - 1]])) put(b, 'h');
    const first = path[h];
    const [dx, dz] = step(path[h], path[h + 1]).split(',').map(Number);
    put([dx ? 4 * first.i + (dx > 0 ? 1 : 3) : 4 * first.i + 2, dz ? 4 * first.j + (dz > 0 ? 1 : 3) : 4 * first.j + 2], 't');
}
// Marching Toy Soldiers: their stretch ('m')
for (const h of placed.soldiers) for (const b of gapBlocks([path[h], path[h + SOLDIER_CELLS - 1]])) put(b, 'm');
// A Jack-in-the-Box: its cell ('a') and its box ('i', the middle block along one side wall)
for (const { n, side } of placed.jacks) {
    const cell = path[n];
    for (const b of gapBlocks([cell])) put(b, 'a');
    put(cell.i !== path[n + 1].i ? [4 * cell.i + 2, 4 * cell.j + side] : [4 * cell.i + side, 4 * cell.j + 2], 'i');
}
// A Teddy Bear Wall: its cell ('d')
for (const n of placed.bigTeddies) for (const b of gapBlocks([path[n]])) put(b, 'd');
// A creaky floorboard: the three blocks along one side wall of its cell
for (const { n, side } of placed.floorboards) {
    const cell = path[n];
    for (const d of [1, 2, 3]) put(cell.i !== path[n + 1].i ? [4 * cell.i + d, 4 * cell.j + side] : [4 * cell.i + side, 4 * cell.j + d], 'w');
}
for (const h of placed.snowmen) {
    for (const b of gapBlocks([...Array(SNOWMAN_CELLS).keys()].map((d) => path[h + d]))) put(b, 'N');
    const end = path[h + SNOWMAN_CELLS - 1];
    const [dx, dz] = step(path[h], path[h + 1]).split(',').map(Number);
    const [tx, tz] = step(end, path[h + SNOWMAN_CELLS]).split(',').map(Number);
    // The row against the end wall, and the two blocks of it away from the turn
    const ex = dx > 0 ? 4 * end.i + 3 : dx < 0 ? 4 * end.i + 1 : null;
    const ez = dz > 0 ? 4 * end.j + 3 : dz < 0 ? 4 * end.j + 1 : null;
    for (const c of [2, tx + tz > 0 ? 1 : 3]) {
        if (ex !== null) put([ex, 4 * end.j + c], 'M');
        else put([4 * end.i + c, ez], 'M');
    }
    put([4 * path[h - 1].i + 2, 4 * path[h - 1].j + 2], 'P');
}
for (const h of placed.fireflies) {
    const end = path[h + FIREFLY_CELLS - 1];
    put([4 * end.i + 2, 4 * end.j + 2], 'e');
}
for (const k of placed.slippery) {
    const cell = path[k];
    for (const d of [1, 2, 3]) put(cell.i !== path[k + 1].i ? [4 * cell.i + 2, 4 * cell.j + d] : [4 * cell.i + d, 4 * cell.j + 2], 'I');
}
if (placed.door !== undefined) {
    const a = path[placed.door];
    const b = path[placed.door + 1];
    for (const d of [1, 2, 3]) put(a.i !== b.i ? [4 * Math.max(a.i, b.i), 4 * a.j + d] : [4 * a.i + d, 4 * Math.max(a.j, b.j)], 'G');
}
placed.buttonDoors.forEach((door, n) => {
    const a = path[door.door];
    const b = path[door.door + 1];
    for (const d of [1, 2, 3]) put(a.i !== b.i ? [4 * Math.max(a.i, b.i), 4 * a.j + d] : [4 * a.i + d, 4 * Math.max(a.j, b.j)], n ? 'j' : 'J');
    const end = door.chain[door.chain.length - 1];
    put([4 * end.i + 2, 4 * end.j + 2], n ? 'u' : 'U');
});
for (const { chain } of placed.fossils) {
    const end = chain[chain.length - 1];
    put([4 * end.i + 2, 4 * end.j + 2], 'f');
}
for (const w of placed.spinWalls) {
    const a = path[w];
    const b = path[w + 1];
    for (const d of [1, 2, 3]) put(a.i !== b.i ? [4 * Math.max(a.i, b.i), 4 * a.j + d] : [4 * a.i + d, 4 * Math.max(a.j, b.j)], rule.trampoline ? '#' : 'E');
    if (rule.trampoline) put([4 * a.i + 2, 4 * a.j + 2], 'k');
}
for (const g of placed.rivers) for (const b of gapBlocks([...Array(GAP_CELLS).keys()].map((d) => path[g + d]))) put(b, 'F');
for (const { h, b: first } of placed.belts) {
    const belt = [...Array(BELT_CELLS).keys()].map((d) => path[first + d]);
    // The belt, plus the gap in the wall between the cell before it and the belt
    for (const b of gapBlocks(belt)) put(b, 'B');
    const before = path[first - 1];
    const [dx, dz] = step(before, path[first]).split(',').map(Number);
    for (const c of [1, 2, 3]) put(dx ? [4 * before.i + (dx > 0 ? 4 : 0), 4 * before.j + c] : [4 * before.i + c, 4 * before.j + (dz > 0 ? 4 : 0)], 'B');
    put([4 * path[h].i + 2, 4 * path[h].j + 2], 'L');
}
for (const { b: first } of placed.armBelts) {
    const belt = [...Array(ARM_BELT_CELLS).keys()].map((d) => path[first + d]);
    for (const b of gapBlocks(belt)) put(b, 'A');
    const before = path[first - 1];
    const [dx, dz] = step(before, path[first]).split(',').map(Number);
    for (const c of [1, 2, 3]) put(dx ? [4 * before.i + (dx > 0 ? 4 : 0), 4 * before.j + c] : [4 * before.i + c, 4 * before.j + (dz > 0 ? 4 : 0)], 'A');
    put([4 * before.i + 2, 4 * before.j + 2], 'R');
}

console.log(layout.map((row) => `        '${row.join('')}',`).join('\n'));
const dir = (n) => ({ '1,0': 'east', '-1,0': 'west', '0,1': 'south', '0,-1': 'north' })[step(path[n - 1], path[n])];
console.log(`\n${rule.name}: seed ${best.seed}, 16x16, start row ${best.startCell.j} west, door row ${best.exitCell.j} east, ` +
    `path ${best.solution.length} cells, ${best.deadEnds.length} dead ends (depths ${best.deadEnds.map((d) => d.depth).join(',')})`);
if (hung.sneaky) console.log(`sneaky spike: dead end off path cell ${hung.sneaky.index + 1}, bone spike in cell ${key(hung.sneaky.s)}`);
platformOrder.forEach((g, n) => {
    const { cells, plank, cannon, trench } = placed.gapKinds[placed.platforms.indexOf(g)];
    console.log(`${trench ? 'trench' : 'platform gap'}${(rule.fast ?? []).includes(n) ? ' (fast)' : ''}${plank ? ' (plank)' : cannon ? ' (cannon)' : ''}: path cells ${g + 1}-${g + cells} (${key(path[g])} ${key(path[g + cells - 1])}), crossed heading ${dir(g)}`);
});
if (placed.door !== undefined) console.log(`space door: between path cells ${placed.door + 1} and ${placed.door + 2} (${key(path[placed.door])} -> ${key(path[placed.door + 1])}), heading ${dir(placed.door + 1)}`);
placed.soldiers.forEach((h) => console.log(`toy soldiers: path cells ${h + 1}-${h + SOLDIER_CELLS} heading ${dir(h + 1)}`));
placed.teddies.forEach((h) => console.log(`teddy bear: stretch path cells ${h + 1}-${h + TEDDY_CELLS} heading ${dir(h + 1)}, the bear at the start end`));
placed.bigTeddies.forEach((n) => console.log(`teddy bear wall: path cell ${n + 1} (${key(path[n])}), heading ${dir(n)}`));
placed.jacks.forEach(({ n, side }) => console.log(`jack-in-the-box: path cell ${n + 1} (${key(path[n])}), heading ${dir(n)}, box against the ${side === 1 ? 'west/north' : 'east/south'} wall`));
placed.floorboards.forEach(({ n, side }) => console.log(`creaky floorboard: path cell ${n + 1} (${key(path[n])}), heading ${dir(n)}, along the ${side === 1 ? 'west/north' : 'east/south'} wall`));
placed.slippery.forEach((k) => console.log(`slippery spot: path cell ${k + 1} (${key(path[k])}), heading ${dir(k)}`));
placed.rivers.forEach((g) => console.log(`gap: path cells ${g + 1}-${g + GAP_CELLS}, crossed heading ${dir(g)}`));
placed.belts.forEach(({ h, e, b }) => console.log(`belt: hallway path cells ${h + 1}-${e + 1} heading ${dir(h + 1)}, belt on path cells ${b + 1}-${b + BELT_CELLS}, fling to cell ${key(path[h])}`));
placed.armBelts.forEach(({ h, e, b }) => console.log(`arm belt: hallway path cells ${h + 1}-${e + 1} heading ${dir(h + 1)}, belt on path cells ${b + 1}-${b + ARM_BELT_CELLS}, push to cell ${key(path[b - 1])}`));
placed.vents.forEach((k) => console.log(`steam vent: path cell ${k + 1} (${key(path[k])}), heading ${dir(k)}, pushes back into path cell ${k}`));
placed.geysers.forEach((k) => console.log(`${rule.trapdoors ? 'trapdoor' : 'lava geyser'}: path cell ${k + 1} (${key(path[k])}), heading ${dir(k)}`));
placed.snowmen.forEach((h) => console.log(`snowman: hallway path cells ${h + 1}-${h + SNOWMAN_CELLS} heading ${dir(h + 1)}, path turns ${dir(h + SNOWMAN_CELLS)} out of its last cell`));
placed.fireflies.forEach((h) => console.log(`bright firefly: hallway path cells ${h + 1}-${h + FIREFLY_CELLS} heading ${dir(h + 1)}, firefly in ${key(path[h + FIREFLY_CELLS - 1])}, path turns ${dir(h + FIREFLY_CELLS)} out of it`));
placed.thinIce.forEach((n) => console.log(`thin ice: path cell ${n + 1} (${key(path[n])}), heading ${dir(n)}`));
[...hung.goats].sort((a, b) => a.m - b.m).forEach((goat) => console.log(`grumpy goat: hallway ${key(goat.arms[0][GOAT_ARM - 1])} .. ${key(goat.arms[1][GOAT_ARM - 1])} across path cell ${goat.m + 1} (${key(path[goat.m])}), path heading ${dir(goat.m)}`));
if (hung.chicken) console.log(`chicken: hallway path cells ${hung.chicken.s + 1}-${hung.chicken.s + CHICKEN_CELLS} (${key(path[hung.chicken.s])} .. ${key(path[hung.chicken.s + CHICKEN_CELLS - 1])}) heading ${dir(hung.chicken.s + 1)}, coop ${key(hung.chicken.coop)} off its first cell, path comes in heading ${dir(hung.chicken.s)}`);
if (placed.caramel.length) console.log(`caramel on the path: cells ${[...placed.caramel].sort((a, b) => a - b).map((c) => `${c + 1} (${key(path[c])}, heading ${dir(c)})`).join(', ')}`);
placed.winds.forEach((w) => console.log(`windy hallway: path cells ${w + 1}-${w + (rule.windCells ?? 4)} (${key(path[w])} ${key(path[w + (rule.windCells ?? 4) - 1])}), walked heading ${dir(w + 1)}, wind '${windLetter(w)}' ${rule.windAgainst ? 'against you' : 'with you'}`));
placed.fogs.forEach((f) => console.log(`thick fog: path cells ${f + 1}-${f + (rule.fogCells ?? 3)} (${key(path[f])} ${key(path[f + (rule.fogCells ?? 3) - 1])}), walked heading ${dir(f + 1)}, wrong ways off it: ${hung.roots.filter((at) => at >= f && at < f + (rule.fogCells ?? 3)).length}`));
placed.cornfields.forEach(({ c, wrong }) => console.log(`cornfield: path cells ${c + 1}-${c + CORN_CELLS} (${[...Array(CORN_CELLS).keys()].map((d) => key(path[c + d])).join(' ')}), walked heading ${[...Array(CORN_CELLS).keys()].map((d) => dir(c + d)).join(', ')}; wrong ways inside off path cells ${wrong.map((w) => hung.roots[w] + 1).join(', ')} (${wrong.map((w) => hung.chains[w].map(key).join(' ')).join('; ')})`));
if (placed.pathCane !== undefined) console.log(`${rule.sleepy ? 'sleepy mushroom' : 'path spike'}: path cell ${placed.pathCane + 1} (${key(path[placed.pathCane])}), heading ${dir(placed.pathCane)}`);
[...placed.sleepies].sort((a, b) => a - b).forEach((k) => console.log(`sleepy mushroom: path cell ${k + 1} (${key(path[k])}), heading ${dir(k)}`));
if (placed.current) console.log(`water current: path cell ${placed.current.index + 1} (${key(path[placed.current.index])}), heading ${dir(placed.current.index)}, shoves into ${key(placed.current.into)}`);
if (placed.bigCane) console.log(`big spike: dead end off path cell ${placed.bigCane.at + 1}, first cell ${key(placed.bigCane.chain[0])}`);
placed.buttonDoors.forEach((door, n) => console.log(`button door ${n ? 'j' : 'J'}: between path cells ${door.door + 1} and ${door.door + 2} (${key(path[door.door])} -> ${key(path[door.door + 1])}), heading ${dir(door.door + 1)}; button ${n ? 'u' : 'U'} wrong way off path cell ${door.at + 1} (${key(path[door.at])}), button in ${key(door.chain[door.chain.length - 1])}`));
for (const w of placed.spinWalls) console.log(`${rule.trampoline ? "cloud trampoline in the first cell, wall" : "spinning wall"}: between path cells ${w + 1} and ${w + 2} (${key(path[w])} -> ${key(path[w + 1])}), heading ${dir(w + 1)}`);
if (rule.finaleOrder) console.log(`wrong ways after the spinning wall: off path cells ${hung.roots.filter((at) => at > placed.spinWall + 1).sort((a, b) => a - b).map((at) => at + 1).join(', ')}`);
placed.fossils.forEach(({ chain, at }, n) => console.log(`fossil ${n + 1}: wrong way off path cell ${at + 1} (${key(path[at])}), fossil in ${key(chain[chain.length - 1])}`));
