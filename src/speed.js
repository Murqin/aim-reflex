/** Up to this share of its running speed a gun is as accurate as when standing. Players found it, Valve does not document it. Crouched players never move faster. */
const ACCURATE_SHARE = 0.34;
/** What is left of the running speed while walking. Shots are off by a little. */
const WALK_SHARE = 0.52;
/** Crouching and walking end exactly on the limits, so rounding must not push them over. */
const TOLERANCE = 1;

/** Running speed with a weapon of settings.js in hand. Only the AWP slows its owner down further when it is scoped. */
export const topSpeed = ({ speed, scopedSpeed = speed }, isScoped) => (isScoped ? scopedSpeed : speed);

export const isUnsteady = ({ speed, top, isAirborne }) => isAirborne || speed > top * ACCURATE_SHARE + TOLERANCE;

/** Classes of the speed display, from accurate to hopeless. */
export const PACES = ["Steady", "Drifting", "Running"];
export function paceOf({ speed, top, isAirborne }) {
    if (!isUnsteady({ speed, top, isAirborne })) return "Steady";
    return !isAirborne && speed <= top * WALK_SHARE + TOLERANCE ? "Drifting" : "Running";
}
