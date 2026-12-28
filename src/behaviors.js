import { BAYS, COLUMNS, COURT, COVER, COVERS, GATES, GATE_POSTS, GATE_POST_RADIUS, BREACH_GAP, HULL, PLANTER, PLANTER_RIM, WARNING_LINE, rimGap } from "./layout.js";

const between = (a, b) => a + Math.random() * (b - a);
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** The quarter ends before the corners of the court, so that a strafing bot stays on the screen as well. */
const inSector = (p, sector) => sector === "full" || (sector === "quarter" ? Math.abs(p.x) < p.y * 0.8 : p.y > 60);
/** Unit vector pointing sideways as seen from the platform. */
const sideways = (p) => {
    const r = Math.hypot(p.x, p.y);
    return { x: -p.y / r, y: p.x / r };
};
const nearest = (list, p) => list.reduce((best, q) => (distance(q, p) < distance(best, p) ? q : best));

/*
 * A behaviour is { spawn, step }. `step(position, now, isLow)` returns the point to walk to, or
 * { stop: true } to stand still, or { breached: true } once the bot has reached the player.
 * `duck` on any of them makes the bot crouch as soon as it can, and `isLow` tells when it does. `inPlace` says that it has arrived where it is going to dodge.
 * `danger` (0 to 1) on a point tells how close the bot is to getting away.
 * To add a new movement mode, add a factory here and an entry in settings.js.
 */

function rush(world) {
    const bay = pickOne(BAYS.filter((b) => inSector(b, world.sector)));
    const gates = [...GATES].sort((a, b) => distance(a, bay) - distance(b, bay)).slice(0, 2);
    const route = [bay.door, pickOne(gates), { x: 0, y: 0 }];
    return {
        spawn: bay,
        step(position) {
            if (rimGap(position) < BREACH_GAP) return { breached: true };
            if (route.length > 1 && distance(position, route[0]) < 28) route.shift();
            return { ...route[0], danger: Math.min(1, Math.max(0, (WARNING_LINE - Math.max(Math.abs(position.x), Math.abs(position.y))) / 80)) };
        },
    };
}

function strafe(world) {
    const gate = pickOne(GATES.filter((g) => inSector(g, world.sector)));
    // Two open bands exist: in front of the covers, and behind them. The far one is only free of planters near the middle.
    const far = Math.min(Math.abs(gate.x), Math.abs(gate.y)) < 200 && Math.random() < 0.4;
    const depth = far ? between(1.22, 1.34) : between(0.66, 0.8);
    const anchor = { x: gate.x * depth, y: gate.y * depth };
    const bay = nearest(BAYS, gate);
    const route = far ? [bay.door, anchor] : [bay.door, gate, anchor];
    const side = sideways(anchor);
    let direction = Math.random() < 0.5 ? 1 : -1, until = 0, resting = false;
    return {
        spawn: bay,
        step(position, now) {
            if (route.length) {
                if (distance(position, route[0]) < 28) route.shift();
                if (route.length) return route[0];
            }
            const offset = (position.x - anchor.x) * side.x + (position.y - anchor.y) * side.y;
            if (now >= until) {
                // Counter-strafe: a short stop now and then rewards shooting at the turn.
                resting = !resting && Math.random() < 0.35;
                direction = -direction;
                until = now + (resting ? between(0.12, 0.3) : between(0.3, 0.85));
            }
            if (Math.abs(offset) > 90) direction = -Math.sign(offset);
            if (resting) return { stop: true, inPlace: true };
            return { x: anchor.x + side.x * direction * 400, y: anchor.y + side.y * direction * 400, inPlace: true };
        },
    };
}

/** Strafes, but drops into a crouch and gets up again, so the head never stays at one height. */
function crouch(world) {
    const legs = strafe(world);
    let isDown = false, until;
    return {
        spawn: legs.spawn,
        step(position, now, isLow) {
            const goal = legs.step(position, now);
            if (!goal.inPlace) return goal;
            until ??= now + between(0, 0.8);
            if (isDown && until === Infinity && isLow) until = now + between(0.8, 1.6);
            if (now >= until) {
                isDown = !isDown;
                // It can take a while until the engine lets it crouch, so the time only starts once it does.
                until = isDown ? Infinity : now + between(0.7, 1.6);
            }
            return { ...goal, duck: isDown };
        },
    };
}

/** What stands on the court, as boxes. The planters and posts are tall enough to hide a bot, and so is a cover while it is raised. */
const PLANTER_BOXES = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => {
    const middle = (PLANTER_RIM + PLANTER.outer) / 2, half = (PLANTER.outer - PLANTER_RIM) / 2;
    return { x: sx * middle, y: sy * middle, halfX: half, halfY: half };
});
const POST_BOXES = GATE_POSTS.map((p) => ({ ...p, halfX: GATE_POST_RADIUS, halfY: GATE_POST_RADIUS }));
const COVER_BOXES = COVERS.map(({ name, x, y, side }) => ({ name, x, y, halfX: (side % 2 ? COVER.depth : COVER.width) / 2, halfY: (side % 2 ? COVER.width : COVER.depth) / 2 }));

/** Whether a body on its straight way from the middle of the platform to `p` would touch the box. With `p` inside the box it always does. */
function isBehind(p, { x, y, halfX, halfY }) {
    let from = 0, to = 1;
    for (const [end, middle, half] of [[p.x, x, halfX + HULL], [p.y, y, halfY + HULL]]) {
        if (Math.abs(end) < 0.001) {
            if (Math.abs(middle) >= half) return false;
            continue;
        }
        const a = (middle - half) / end, b = (middle + half) / end;
        from = Math.max(from, Math.min(a, b));
        to = Math.min(to, Math.max(a, b));
    }
    return from <= to;
}
const isInside = (p, { x, y, halfX, halfY }) => Math.abs(p.x - x) < halfX + HULL && Math.abs(p.y - y) < halfY + HULL;

/** Closer than this a bot that does not move is no challenge, and it would stand in front of all the others. */
const STILL_GAP = 120;
/** Up to the columns, which begin right behind the edge of the court. */
const STILL_REACH = COURT - HULL - 4;

/** Stands where it appears until it is shot, anywhere on the open floor. Never where it could not be seen, because it would stay there for good. */
function still(world) {
    let spot;
    for (let tries = 0; tries < 200 && (!spot || world.isTaken(spot)); tries++) {
        const p = { x: between(-STILL_REACH, STILL_REACH), y: between(-STILL_REACH, STILL_REACH) };
        if (rimGap(p) < STILL_GAP || !inSector(p, world.sector) || [...PLANTER_BOXES, ...POST_BOXES].some((box) => isBehind(p, box))) continue;
        // A lowered cover can come up again, so nobody may stand on top of it either.
        if (COVER_BOXES.some((box) => (world.isRaised(box.name) ? isBehind(p, box) : isInside(p, box)))) continue;
        spot = p;
    }
    spot ??= { x: 0, y: 400 };
    return { spawn: spot, spot, step: () => ({ stop: true }) };
}

function peek(world) {
    const raised = COVERS.filter((c) => world.isRaised(c.name));
    const spots = [
        ...raised.map((c) => ({ ...c, half: COVER.width / 2, back: COVER.depth / 2 + 24, cover: c.name })),
        ...COLUMNS.map((c) => ({ ...c, half: 27, back: 27 + 22 })),
    ].filter((s) => inSector(s, world.sector) && !world.isTaken(s));
    if (!spots.length) return strafe(world);
    // Covers are the interesting spots; columns fill in when they are lowered or occupied.
    const spot = pickOne(spots.some((s) => s.cover) && Math.random() < 0.75 ? spots.filter((s) => s.cover) : spots);
    // Hide square behind the spot and slide along its long axis; a radial path would cut its corner.
    const alongY = spot.side % 2 === 1, side = alongY ? { x: 0, y: 1 } : { x: 1, y: 0 };
    const hide = alongY ? { x: spot.x + Math.sign(spot.x) * spot.back, y: spot.y } : { x: spot.x, y: spot.y + Math.sign(spot.y) * spot.back };
    let phase = "hidden", until = 0, target = hide, fallback;
    return {
        spawn: hide,
        spot,
        step(position, now) {
            if (spot.cover && !world.isRaised(spot.cover)) {
                fallback ??= holdGround(position);
                return fallback.step(position, now);
            }
            until ||= now + between(0.15, 1.1);
            if (phase === "hidden" && now >= until) {
                const direction = Math.random() < 0.5 ? 1 : -1, reach = spot.half + between(26, 46);
                target = { x: hide.x + side.x * direction * reach, y: hide.y + side.y * direction * reach };
                phase = "out";
            } else if (phase === "out" && distance(position, target) < 10) {
                phase = "holding";
                until = now + between(0.35, 1.0);
            } else if (phase === "holding" && now >= until) {
                target = hide;
                phase = "back";
            } else if (phase === "back" && distance(position, hide) < 10) {
                phase = "hidden";
                until = now + between(0.4, 1.3);
            }
            return phase === "out" || phase === "back" ? target : { stop: true };
        },
    };
}

/** Used when a bot loses its cover: dodge around the current position. */
function holdGround(position) {
    const anchor = { ...position }, side = sideways(anchor);
    let direction = 1, until = 0;
    return {
        step(_, now) {
            if (now >= until) {
                direction = -direction;
                until = now + between(0.3, 0.7);
            }
            return { x: anchor.x + side.x * direction * 70, y: anchor.y + side.y * direction * 70 };
        },
    };
}

export const BEHAVIORS = { rush, strafe, peek, crouch, still };

/** `movements` lists what the player has chosen. */
export const createBehavior = (movements, world) => BEHAVIORS[pickOne(movements)](world);
