const KILL = 100;
const HEADSHOT = 50;
/** Full speed bonus up to this reaction time, none from `SLOW` on. */
const SPEED = 50, FAST = 0.25, SLOW = 1;
const ESCAPE = 75;
const MISS = 3;
const MAX_MULTIPLIER = 2;

/** Points for one kill. Each further kill of a streak is worth 10% more, up to double. */
export function killPoints({ headshot, reaction, streak }) {
    const speed = reaction === undefined ? 0 : SPEED * Math.min(1, Math.max(0, (SLOW - reaction) / (SLOW - FAST)));
    const multiplier = Math.min(MAX_MULTIPLIER, 1 + (Math.max(1, streak) - 1) * 0.1);
    return Math.round((KILL + (headshot ? HEADSHOT : 0) + speed) * multiplier);
}

/** Changes the score without letting it fall below its floor and returns the change that was really applied. */
export function applyPoints(stats, points) {
    const before = stats.score;
    stats.score = Math.max(stats.floor, before + points);
    return stats.score - before;
}

export const penalizeEscape = (stats) => applyPoints(stats, -ESCAPE);
/** Every shot is charged up front and refunded when it lands, so no bullet has to be tracked until it is known to have missed. */
export const chargeShot = (stats) => (stats.shotCharge = applyPoints(stats, -MISS));
export const refundShot = (stats) => {
    applyPoints(stats, -stats.shotCharge);
    stats.shotCharge = 0;
};
