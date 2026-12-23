/** Where the grid hangs: in front of the platform. Its centre lies a little above the eyes, so that the lowest row clears the floor. */
const DISTANCE = 420, SPAN = 200, CENTER = 125;

/** Cells are counted row by row from the lower left. `side` is how many there are per row; more of them move closer together. */
export function cellPosition(cell, side) {
    const at = (i) => (i / (side - 1) - 0.5) * SPAN;
    return { x: at(cell % side), y: DISTANCE, z: CENTER + at(Math.floor(cell / side)) };
}

/** A random cell that is not in `taken`. */
export function pickCell(taken, side) {
    const free = Array.from({ length: side * side }, (_, i) => i).filter((i) => !taken.includes(i));
    return free[Math.floor(Math.random() * free.length)];
}

/**
 * Index of the target a bullet went through, or -1. `impact` is the first surface it hit, which lies behind the targets because they are not solid.
 * Doing this on paper keeps the result exact for every size and does not depend on the collision of a spawned model.
 */
export function findHit({ eye, impact, centers, radius }) {
    const path = { x: impact.x - eye.x, y: impact.y - eye.y, z: impact.z - eye.z }, length = Math.hypot(path.x, path.y, path.z);
    let best = -1, closest = radius;
    centers.forEach((c, i) => {
        const to = { x: c.x - eye.x, y: c.y - eye.y, z: c.z - eye.z };
        const along = (to.x * path.x + to.y * path.y + to.z * path.z) / length;
        if (along <= 0 || along > length + radius) return;
        const off = Math.sqrt(Math.max(0, to.x ** 2 + to.y ** 2 + to.z ** 2 - along ** 2));
        if (off > closest) return;
        best = i;
        closest = off;
    });
    return best;
}
