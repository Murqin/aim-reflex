/** Material reference: `size` is the world width in units covered by one texture repeat. */
export const mat = (path, size = 256, extra = {}) => ({ material: `materials/${path}.vmat`, size, ...extra });

const pick = (mats, side) => mats[side] ?? (side !== "top" && side !== "bottom" ? mats.side : undefined) ?? mats.all ?? mats;

/**
 * Axis-aligned box. `mats` is one material, or { all, side, top, bottom, north, south, east, west }.
 * A side set to null is left open, which keeps hidden faces out of the lightmap.
 */
export function box([x0, y0, z0], [x1, y1, z1], mats) {
    const p = (x, y, z) => [x, y, z];
    const sides = {
        top: [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)],
        bottom: [p(x0, y1, z0), p(x1, y1, z0), p(x1, y0, z0), p(x0, y0, z0)],
        south: [p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1)],
        north: [p(x1, y1, z0), p(x0, y1, z0), p(x0, y1, z1), p(x1, y1, z1)],
        west: [p(x0, y1, z0), p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1)],
        east: [p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1)],
    };
    return Object.entries(sides)
        .filter(([side]) => (mats[side] === undefined && side !== "top" && side !== "bottom" ? mats.side : mats[side]) !== null)
        .map(([side, points]) => ({ points, ...pick(mats, side) }));
}

/** Vertical prism with a regular n-gon footprint, flat sides facing the axes. */
export function prism(sides, radius, z0, z1, mats, [cx, cy] = [0, 0]) {
    const ring = Array.from({ length: sides }, (_, i) => {
        const a = ((i + 0.5) / sides) * 2 * Math.PI, r = radius / Math.cos(Math.PI / sides);
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });
    const faces = ring.map(([x, y], i) => {
        const [nx, ny] = ring[(i + 1) % sides];
        return { points: [[x, y, z0], [nx, ny, z0], [nx, ny, z1], [x, y, z1]], ...pick(mats, "side") };
    });
    if (mats.top !== null) faces.push({ points: ring.map(([x, y]) => [x, y, z1]), ...pick(mats, "top") });
    if (mats.bottom !== null) faces.push({ points: ring.map(([x, y]) => [x, y, z0]).reverse(), ...pick(mats, "bottom") });
    return faces;
}
