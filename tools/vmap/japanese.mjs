// Timber-frame dressing for the sakura atmosphere. Same footprint as the modern facade, so gameplay is untouched.
import { box, prism, mat } from "./shapes.mjs";
import { COURT, WALL, COLUMN_X, COLUMN_Y } from "../../src/layout.js";

const J = {
    timber: mat("aim_reflex/wood_dark", 64),
    stone: mat("de_overpass/concrete/concrete_12", 128),
    tile: mat("aim_reflex/kawara", 64),
    paper: mat("aim_reflex/paper", 64),
    paperLit: mat("aim_reflex/paper_lit", 64),
    lantern: mat("aim_reflex/lantern", 64),
    vermilion: mat("aim_reflex/vermilion", 64),
    indigo: mat("aim_reflex/indigo", 64),
};
const CLOTH = { physics: "none" };

/** Tiled roof along one side, mitred at 45 degrees so four rotated copies meet in clean valleys. */
function roof(add, { y0, z0, y1, z1 }) {
    const lift = (y) => z0 + ((z1 - z0) * (y - y0)) / (y1 - y0), depth = 5;
    add([{ points: [[-y0, y0, z0], [y0, y0, z0], [y1, y1, z1], [-y1, y1, z1]], ...J.tile }]);
    add([{ points: [[-y1, y1, z0 - depth], [y1, y1, z0 - depth], [y0, y0, z0 - depth], [-y0, y0, z0 - depth]], ...J.timber }]);
    add(box([-y0, y0 - 2, z0 - depth - 1], [y0, y0 + 2, z0 + 1], J.timber));

    const ribs = [];
    for (let x = -y1 + 8; x < y1; x += 16) {
        const from = Math.max(y0 - 3, Math.abs(x) + 3);
        if (from > y1 - 6) continue;
        const at = (dx, up, y) => [x + dx, y, lift(y) + up];
        const [l0, a0, b0, r0] = [at(-4, 0, from), at(-2.4, 3.6, from), at(2.4, 3.6, from), at(4, 0, from)];
        const [l1, a1, b1, r1] = [at(-4, 0, y1), at(-2.4, 3.6, y1), at(2.4, 3.6, y1), at(4, 0, y1)];
        for (const points of [[l1, l0, a0, a1], [a0, b0, b1, a1], [r0, r1, b1, b0], [l0, r0, b0, a0]]) ribs.push({ points, ...J.tile });
    }
    add(ribs);
    // Rafter ends under the eaves
    const rafters = [];
    for (let x = -y0 + 24; x < y0 - 12; x += 32) rafters.push(...box([x, y0 + 4, z0 - depth - 6], [x + 6, y1 - 2, z0 - depth], { all: J.timber, top: null, north: null }));
    add(rafters);
}

export function posts(add) {
    for (const x of COLUMN_X) {
        const y = COLUMN_Y;
        add(box([x - 22, y - 22, 0], [x + 22, y + 22, 10], { all: J.stone, bottom: null }));
        add(box([x - 14, y - 14, 10], [x + 14, y + 14, 176], { all: J.timber, top: null, bottom: null }));
        // Stepped bracket that carries the beam
        for (const [half, z] of [[18, 176], [27, 184], [38, 192]]) add(box([x - half, y - 17, z], [x + half, y + 17, z + 8], J.timber));
    }
    add(box([-COURT, COLUMN_Y - 5, 158], [COURT, COLUMN_Y + 5, 168], { all: J.timber, east: null, west: null }));
}

function shoji(add, x0, x1, y, z0, z1, lit, columns, rows) {
    add(box([x0, y - 2, z0], [x1, y, z1], { all: lit ? J.paperLit : J.paper, north: null }));
    const bar = (a, b, c, d, t) => add(box([a, y - t, c], [b, y - 2, d], { all: J.timber, north: null }));
    for (let i = 1; i < columns; i++) bar(x0 + ((x1 - x0) * i) / columns - 0.9, x0 + ((x1 - x0) * i) / columns + 0.9, z0, z1, 3.4);
    for (let i = 1; i < rows; i++) bar(x0, x1, z0 + ((z1 - z0) * i) / rows - 0.9, z0 + ((z1 - z0) * i) / rows + 0.9, 3);
    const w = 4;
    bar(x0 - w, x0, z0 - w, z1 + w, 6);
    bar(x1, x1 + w, z0 - w, z1 + w, 6);
    bar(x0, x1, z1, z1 + w, 6);
    bar(x0, x1, z0 - w, z0, 6);
    if (columns > 4) bar((x0 + x1) / 2 - 2, (x0 + x1) / 2 + 2, z0, z1, 5);
}

/** Shoji windows between exposed timbers, under a tiled roof, with a second roof over the walkway. */
export function upperStorey(add, windows, side) {
    for (const [z, h] of [[250, 10], [418, 12]]) add(box([-COURT, COURT - 5, z], [COURT - 5, COURT, z + h], { all: J.timber, north: null, west: null, east: null }));
    for (const x of [...COLUMN_X, -COURT + 12, COURT - 12]) add(box([x - 7, COURT - 6, 246], [x + 7, COURT, 432], { all: J.timber, north: null, top: null, bottom: null }));
    windows.forEach((x, i) => {
        shoji(add, x - 62, x + 62, COURT, 290, 392, (i * 5 + side * 3) % 7 < 3, 8, 4);
        add(box([x - 74, COURT - 9, 276], [x + 74, COURT, 282], { all: J.timber, north: null }));
    });
    roof(add, { y0: COURT - 78, z0: 440, y1: COURT + 78, z1: 512 });
    add(box([-COURT - 84, COURT + 72, 500], [COURT + 72, COURT + 84, 524], J.tile));
    roof(add, { y0: COURT - 50, z0: 226, y1: COURT, z1: 250 });
}

export function passage(add, x, { half, height, depth }) {
    shoji(add, x - half + 8, x + half - 8, WALL + depth, 8, height - 12, true, 4, 6);
    // Noren: split curtain that ends above head height, so it never hides a bot
    for (let k = 0; k < 4; k++) {
        const width = (half * 2 - 4) / 4, left = x - half + 2 + k * width, y = WALL - 11 + (k % 2) * 1.2;
        add(box([left + 0.6, y, 88], [left + width - 0.6, y + 0.8, height - 3], J.indigo), CLOTH);
        add(box([left + 0.6, y - 0.2, 93], [left + width - 0.6, y + 1, 95], J.paper), CLOTH);
    }
    add(box([x - half - 2, WALL - 12.5, height - 4], [x + half + 2, WALL - 9.5, height - 1.5], J.timber), CLOTH);
}

export function lanterns(add, bays) {
    for (const x of bays) {
        const c = [x, COURT - 34];
        add(prism(5, 0.6, 212, 222, J.timber, c), CLOTH);
        for (const [r, a, b, m] of [[5, 209, 212, J.timber], [7.5, 206, 209, J.lantern], [10, 189, 206, J.lantern], [7.5, 186, 189, J.lantern], [5, 183, 186, J.timber]]) add(prism(10, r, a, b, m, c), CLOTH);
    }
}

export function stoneLantern(add, x, y) {
    const tiers = [[16, 0, 6], [7, 6, 36], [15, 36, 41], [10, 41, 55, J.lantern], [21, 55, 59], [15, 59, 64], [8, 64, 69], [4, 69, 77]];
    for (const [r, a, b, m] of tiers) add(prism(6, r, a, b, m ?? J.stone, [x, y]));
    for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6, px = x + Math.cos(a) * 11.4, py = y + Math.sin(a) * 11.4;
        add(box([px - 1.6, py - 1.6, 41], [px + 1.6, py + 1.6, 55], { all: J.stone, top: null, bottom: null }));
    }
}

/** Gate in front of the centre door. The posts stand clear of every bot route. */
export function torii(add) {
    const y = COURT - 60;
    for (const x of [-110, 110]) {
        add(prism(12, 10.5, 0, 16, J.timber, [x, y]));
        add(prism(12, 8.5, 16, 190, J.vermilion, [x, y]));
    }
    add(box([-134, y - 4, 146], [134, y + 4, 158], J.vermilion));
    add(box([-10, y - 3, 158], [10, y + 3, 188], J.timber));
    add(box([-146, y - 8, 188], [146, y + 8, 200], J.vermilion));
    for (const s of [-1, 1]) add(box([Math.min(s * 146, s * 164), y - 8, 191], [Math.max(s * 146, s * 164), y + 8, 204], J.vermilion));
    add(box([-168, y - 11, 204], [168, y + 11, 209], J.timber));
}
