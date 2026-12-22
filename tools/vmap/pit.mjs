import { box } from "./shapes.mjs";
import { PLATFORM, rotate } from "../../src/layout.js";

/** Slightly wider than the platform, so the two never touch while it moves. */
const HOLE = PLATFORM.radius + 2, CORNER = HOLE * Math.tan(Math.PI / 8);
const quarter = (points, side) => points.map(([x, y, z]) => {
    const p = rotate({ x, y }, side);
    return [p.x, p.y, z];
});

/** Floor of the court, `half` units to each side, with the eight-sided shaft the platform sinks into. Returns one face list per mesh. */
export function floorWithPit(half, floor, wall) {
    const open = { side: null, bottom: null }, bottom = -PLATFORM.pit - 16, faces = [];
    for (const side of [0, 1, 2, 3]) {
        faces.push({ points: quarter([[HOLE, CORNER, 0], [HOLE, HOLE, 0], [CORNER, HOLE, 0]], side), ...floor });
        const [a, b, c] = [[HOLE, -CORNER], [HOLE, CORNER], [CORNER, HOLE]];
        for (const [from, to] of [[a, b], [b, c]]) faces.push({ points: quarter([[...to, bottom], [...from, bottom], [...from, 0], [...to, 0]], side), ...wall });
    }
    return [
        box([-half, -half, -16], [-HOLE, half, 0], { all: floor, ...open }),
        box([HOLE, -half, -16], [half, half, 0], { all: floor, ...open }),
        box([-HOLE, -half, -16], [HOLE, -HOLE, 0], { all: floor, ...open }),
        box([-HOLE, HOLE, -16], [HOLE, half, 0], { all: floor, ...open }),
        faces,
    ];
}
