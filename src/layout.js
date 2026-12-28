// Arena geometry shared by the map generator and the game script.
// Everything is described for the north side and rotated around the platform for the other three.

export const COURT = 896;
export const WALL = 1056;
/** `lip` is how much of the platform stays above the floor when it is lowered, so its top never fights with the paving. `pit` is how far it can sink below the floor. */
export const PLATFORM = { radius: 136, height: 48, clip: 116, lip: 0.5, pit: 40 };
/** Glowing panels that reveal the invisible wall around the platform, one per side, with their outward normal. */
export const EDGE_PANELS = Array.from({ length: 8 }, (_, i) => ({ name: `edge_${i}`, nx: Math.cos((i / 8) * 2 * Math.PI), ny: Math.sin((i / 8) * 2 * Math.PI) }));
/** Half the width of the box a player or bot collides with. */
export const HULL = 16;
/** How far that box reaches towards one of the eight sides. It never turns, so at a diagonal one its corner comes first. */
export const hullReach = ({ nx, ny }) => HULL * (Math.abs(nx) + Math.abs(ny));
/** Free floor between the body of a bot and the rim of the platform or its pit. */
export const rimGap = ({ x, y }) => Math.max(...EDGE_PANELS.map((side) => x * side.nx + y * side.ny - hullReach(side))) - PLATFORM.radius;
/** Bots with less than this left have reached the player: one more step and they would stand over the pit. Not zero, because collisions keep bodies a hair apart. */
export const BREACH_GAP = 2;
/** Half-width of the square drawn on the floor. A rushing bot that crosses it turns orange: the last chance to shoot it. */
export const WARNING_LINE = 364;

/** Where the wooden bench around a planter starts, or the stone lantern in front of it on Sakura. */
export const PLANTER_RIM = 540;

/** The posts of the gate on the north and south side of Sakura. The bots keep clear of them on every map, the others have nothing there. */
export const GATE_POSTS = [[-110, 836], [110, 836], [-110, -836], [110, -836]].map(([x, y]) => ({ x, y }));
export const GATE_POST_RADIUS = 11;

export const COVER = { width: 112, depth: 32, height: 84 };
export const COLUMN_X = [-640, -384, -128, 128, 384, 640];
export const COLUMN_Y = 920;

/** Corner planters, as [inner, outer] on both axes. */
export const PLANTER = { inner: 592, outer: 768 };

const BAY_X = [-512, -256, 0, 256, 512];
const COVER_X = [-288, 0, 288];
const COVER_Y = 576;
const GATE_X = [-432, -144, 144, 432];
const SIDES = [0, 1, 2, 3];

export function rotate({ x, y }, side) {
    for (let i = 0; i < side; i++) [x, y] = [-y, x];
    return { x, y };
}

const onAllSides = (points) => SIDES.flatMap((side) => points.map((p) => ({ side, ...rotate(p, side) })));

const DOORS = onAllSides(BAY_X.map((x) => ({ x, y: COURT - 36 })));
/** Spawn portals. `door` lies past the portico so bots leave it without clipping a column. */
export const BAYS = onAllSides(BAY_X.map((x) => ({ x, y: WALL + 36 }))).map((b, i) => ({ ...b, door: DOORS[i] }));
export const COVERS = onAllSides(COVER_X.map((x) => ({ x, y: COVER_Y }))).map((c, i) => ({ ...c, name: `cover_${i}` }));
export const COLUMNS = onAllSides(COLUMN_X.map((x) => ({ x, y: COLUMN_Y })));
/** Gaps between covers that rushing bots run through. */
export const GATES = onAllSides(GATE_X.map((x) => ({ x, y: COVER_Y })));
