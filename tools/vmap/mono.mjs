import { box, mat } from "./shapes.mjs";
import { floorWithPit } from "./pit.mjs";
import { COURT, WALL, COLUMN_X, COLUMN_Y, COVERS, COVER, WARNING_LINE } from "../../src/layout.js";

/** Greys of the mono materials, in percent. Written to addon/content/materials/aim_reflex/mono_<n>.vmat. */
export const GREYS = [100, 92, 84, 74, 62, 48];
/** A surface of the mono arena; `level` is its position in GREYS. */
export const tone = (level) => ({ level, size: 64, material: "" });

function normal([a, b, c]) {
    const [u, v] = [b, c].map((p) => p.map((n, i) => n - a[i]));
    return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
}

/** The materials ignore light, so the direction a surface faces decides its grey. Without this every corner would disappear. */
export const toneFaces = (faces) => faces.map((f) => {
    if (f.level === undefined) return f;
    const [x, y, z] = normal(f.points), upright = Math.abs(z) < Math.hypot(x, y);
    const step = upright ? (Math.abs(x) > Math.abs(y) ? 1 : 0) : z < 0 ? 2 : 0;
    return { ...f, ...mat(`aim_reflex/mono_${GREYS[Math.min(GREYS.length - 1, f.level + step)]}`, f.size) };
});

const WALLS = tone(0), FLOOR = tone(1), DETAIL = tone(2), PASSAGE = tone(3);
const HEIGHT = 440, SOFFIT = 208;

/** One side of the arena: same openings, columns and sight lines as the other maps, without any decoration. */
export function monoSide(bays, portal) {
    const parts = [], add = (...args) => parts.push(box(...args));
    const { half: h, height: t, depth: d } = portal;
    for (const x of COLUMN_X) add([x - 20, COLUMN_Y - 20, 0], [x + 20, COLUMN_Y + 20, SOFFIT], { all: DETAIL, top: null, bottom: null });
    add([COURT, COURT, 0], [COURT + 48, COURT + 48, SOFFIT], { all: DETAIL, top: null, bottom: null });
    add([-COURT - 48, COURT, SOFFIT], [COURT, COURT + 48, HEIGHT], { all: WALLS, top: null, side: null, south: WALLS });
    add([-WALL, COURT + 48, SOFFIT], [COURT + 48, WALL, SOFFIT + 16], { all: WALLS, top: null, side: null });
    add([-WALL, COURT + 48, -16], [COURT + 48, WALL, 0], { all: FLOOR, bottom: null, side: null });

    const edges = [-WALL, ...bays.flatMap((x) => [x - h, x + h]), WALL];
    for (let i = 0; i < edges.length; i += 2) add([edges[i], WALL, 0], [edges[i + 1], WALL + 24, t], { all: WALLS, top: null, bottom: null, north: null });
    add([-WALL, WALL, t], [WALL, WALL + 24, SOFFIT + 16], { all: WALLS, top: null, side: null, south: WALLS });
    for (const x of bays) {
        add([x - h, WALL, -16], [x + h, WALL + d, 0], { all: PASSAGE, bottom: null, side: null });
        add([x - h - 8, WALL + 24, 0], [x - h, WALL + d, t], { all: PASSAGE, side: null, east: PASSAGE, top: null, bottom: null });
        add([x + h, WALL + 24, 0], [x + h + 8, WALL + d, t], { all: PASSAGE, side: null, west: PASSAGE, top: null, bottom: null });
        add([x - h, WALL + d, 0], [x + h, WALL + d + 8, t], { all: PASSAGE, side: null, south: PASSAGE, top: null, bottom: null });
        add([x - h, WALL + 24, t], [x + h, WALL + d, t + 8], { all: PASSAGE, top: null, side: null });
    }
    // The line behind which a rushing bot gets away
    add([-WARNING_LINE - 4, WARNING_LINE - 4, 0], [WARNING_LINE - 4, WARNING_LINE + 4, 0.5], { all: DETAIL, bottom: null });
    return parts;
}

export function monoCourt() {
    const c = COURT + 48;
    return [
        ...floorWithPit(c, FLOOR, DETAIL),
        box([-c, -c, HEIGHT], [c, c, HEIGHT + 16], { all: WALLS, side: null, top: null }),
        // Shows where a lowered cover comes back up
        ...COVERS.map(({ x, y, side }) => {
            const [sx, sy] = side % 2 ? [COVER.depth / 2 + 4, COVER.width / 2 + 4] : [COVER.width / 2 + 4, COVER.depth / 2 + 4];
            return box([x - sx, y - sy, 0], [x + sx, y + sy, 0.75], { all: DETAIL, bottom: null });
        }),
    ];
}
