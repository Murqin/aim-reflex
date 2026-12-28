/** Movement rules of the game: sv_friction, sv_stopspeed, sv_accelerate, and the speed its acceleration refers to. */
const FRICTION = 5.2, STOP_SPEED = 80, ACCELERATION = 5.5, REFERENCE_SPEED = 250;

/**
 * One tick of walking, as the game moves a player: quick to stop with the opposite key, but a third of a second to full speed.
 * Without it a bot would be back at full speed the moment it turns around, which no player can do and nobody can practise against.
 * A `wanted` speed of zero brakes with the opposite key instead of sliding to a halt.
 */
export function walk(velocity, wanted, dt) {
    const speed = Math.hypot(velocity.x, velocity.y), kept = speed ? Math.max(0, speed - Math.max(speed, STOP_SPEED) * FRICTION * dt) / speed : 0;
    const now = { x: velocity.x * kept, y: velocity.y * kept }, target = Math.hypot(wanted.x, wanted.y), push = ACCELERATION * REFERENCE_SPEED * dt;
    if (!target) {
        const left = Math.hypot(now.x, now.y), share = left > push ? 1 - push / left : 0;
        return { x: now.x * share, y: now.y * share };
    }
    const way = { x: wanted.x / target, y: wanted.y / target }, gain = Math.min(push, Math.max(0, target - (now.x * way.x + now.y * way.y)));
    return { x: now.x + way.x * gain, y: now.y + way.y * gain };
}

/** A bot that covers less ground than this in that time has run into something. */
const STUCK_WAY = 20, STUCK_TIME = 2;
export const newTrack = ({ x, y }, now) => ({ x, y, way: 0, since: now });
/** The way is added up, because a crouching bot that dodges to and fro stays near one spot for a long time without being stuck. */
export function isStuck(track, { x, y }, isResting, now) {
    track.way += Math.hypot(x - track.x, y - track.y);
    [track.x, track.y] = [x, y];
    if (isResting || track.way > STUCK_WAY) [track.way, track.since] = [0, now];
    return now - track.since > STUCK_TIME;
}
