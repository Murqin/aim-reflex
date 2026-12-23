/** Every way to miss, with the advice shown when it is the most common one. The order is also the storage order in the save file. */
export const CAUSES = [
    { id: "behind", label: "BEHIND", tip: "You trail moving bots. Let the crosshair catch up before you shoot." },
    { id: "ahead", label: "AHEAD", tip: "You overtake moving bots. End the swing a little earlier." },
    { id: "high", label: "TOO HIGH", tip: "You shoot over them. Tap instead of spraying, or aim a little lower." },
    { id: "low", label: "TOO LOW", tip: "You shoot under them. Keep the crosshair at head height." },
    { id: "beside", label: "BESIDE", tip: "You miss bots that stand still. Let the mouse settle before you shoot." },
    { id: "cover", label: "COVER", tip: "You hit what they hide behind. Wait until they have stepped out." },
    { id: "moving", label: "MOVING", tip: "You shoot while you are still moving. Stop first, then shoot." },
];
const MIN_MISSES = 5;
/** Rifles get inaccurate above roughly a third of their running speed. The API does not tell the speed of a weapon; a scope halves it at least. */
const STEADY = 75, STEADY_SCOPED = 35;
/** Half the width and height of what has to be hit, in units. */
const BODY_HALF = 10, HEAD_HALF = 5, HEAD_RADIUS = 6;
/** A bullet that passes a bot further away than this share of the distance (about 11 degrees) was not meant for it. */
const RELATED = 0.2;
const STANDING = 40;

/** Where the line of the bullet passes a target, measured in the upright plane through that target. */
function passing(eye, impact, { head }) {
    const dx = head.x - eye.x, dy = head.y - eye.y, range = Math.hypot(dx, dy);
    const forward = { x: dx / range, y: dy / range }, right = { x: forward.y, y: -forward.x };
    const bullet = { x: impact.x - eye.x, y: impact.y - eye.y, z: impact.z - eye.z };
    const along = bullet.x * forward.x + bullet.y * forward.y;
    if (along <= 0) return undefined;
    return { range, right, reached: along, side: ((bullet.x * right.x + bullet.y * right.y) * range) / along, z: eye.z + (bullet.z * range) / along };
}

function sideMiss({ target: { velocity }, right, side }) {
    const speed = velocity.x * right.x + velocity.y * right.y;
    if (Math.abs(speed) < STANDING) return "beside";
    return Math.sign(speed) === Math.sign(side) ? "ahead" : "behind";
}

/**
 * Names the reason a bullet missed the closest of the visible targets, or undefined when it was not aimed at any.
 * A target is { head, feet, velocity, isHidden }. A hidden one can only be missed by hitting what it hides behind. `impact` is the first surface the bullet hit, so spread and recoil are included.
 * With `isMoving` the direction of the miss was mostly chance, so the movement is named instead.
 */
export function classifyMiss({ eye, impact, targets, headOnly, isMoving = false }) {
    let best, isBlocked = false;
    for (const target of targets) {
        const p = passing(eye, impact, target);
        if (!p) continue;
        const beside = Math.abs(p.side) - (headOnly ? HEAD_HALF : BODY_HALF);
        const above = p.z - target.head.z - HEAD_RADIUS;
        const below = (headOnly ? target.head.z - HEAD_RADIUS : target.feet.z) - p.z;
        const gap = Math.max(beside, above, below);
        if (gap <= 0 && p.reached < p.range - 40) isBlocked = true;
        if (!target.isHidden && gap < p.range * RELATED && !(best?.gap <= gap)) best = { ...p, target, beside, above, below, gap };
    }
    if (isBlocked && !(best?.gap > 0)) return "cover";
    if (!best) return undefined;
    if (isMoving) return "moving";
    if (best.gap <= 0) return sideMiss(best);
    if (best.gap === best.above) return "high";
    if (best.gap === best.below) return "low";
    return sideMiss(best);
}

export const isUnsteady = ({ speed, isScoped, isAirborne }) => isAirborne || speed > (isScoped ? STEADY_SCOPED : STEADY);

export const noMisses = () => CAUSES.map(() => 0);
export const countMiss = (misses, cause) => misses[CAUSES.findIndex((c) => c.id === cause)]++;
export const addMisses = (lists) => lists.filter(Boolean).reduce((sum, list) => sum.map((n, i) => n + (list[i] ?? 0)), noMisses());

/** Share of each cause in percent, and advice for the biggest one. */
export function explainMisses(misses) {
    const total = misses.reduce((a, b) => a + b, 0);
    const shares = Object.fromEntries(CAUSES.map((c, i) => [c.id, total ? Math.round((misses[i] / total) * 100) : 0]));
    const tip = total < MIN_MISSES ? "Too few misses to say anything useful yet." : CAUSES[misses.indexOf(Math.max(...misses))].tip;
    return { shares, tip };
}
