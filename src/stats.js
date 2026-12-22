import { noMisses, countMiss } from "./misses.js";

const STREAK_WINDOW = 3;
/** Faster hits were aimed before the bot appeared, slower ones mean the player was busy elsewhere. */
const REACTION_RANGE = [0.1, 2];

/** Counters for one run. The clock starts with the first shot so reading the menu never costs time. */
export function createStats() {
    return { startedAt: undefined, shots: 0, hits: 0, kills: 0, headshots: 0, streak: 0, bestStreak: 0, lastKillAt: -Infinity, shotLanded: true, impactSeen: true, reactions: [], score: 0, floor: 0, shotCharge: 0, escapes: 0, missCause: undefined, misses: noMisses(), zones: { head: 0, body: 0, limbs: 0 } };
}

export function recordShot(stats, now) {
    settleShot(stats);
    stats.startedAt ??= now;
    stats.shots++;
    stats.shotLanded = false;
    stats.impactSeen = false;
}

/** Whether a bullet missed is only certain once the next one is fired or the run is over. */
export function settleShot(stats) {
    if (!stats.shotLanded && stats.missCause) countMiss(stats.misses, stats.missCause);
    stats.missCause = undefined;
}

/** One bullet can hit several bots; it still counts as one accurate shot. `zone` is head, body or limbs. */
export function recordHit(stats, zone = "body") {
    if (stats.shotLanded) return;
    stats.shotLanded = true;
    stats.hits++;
    stats.zones[zone]++;
}

export function recordKill(stats, headshot, now) {
    stats.startedAt ??= now;
    stats.kills++;
    if (headshot) stats.headshots++;
    stats.streak = now - stats.lastKillAt <= STREAK_WINDOW ? stats.streak + 1 : 1;
    stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
    stats.lastKillAt = now;
}

/** Time from a bot coming into view to the first hit on it. While another bot is being fought, the clock waits. */
export function recordReaction(stats, visibleSince, now) {
    const time = now - Math.max(visibleSince, stats.lastKillAt);
    if (time < REACTION_RANGE[0] || time > REACTION_RANGE[1]) return undefined;
    stats.reactions.push(time);
    return time;
}

function median(values) {
    const sorted = [...values].sort((a, b) => a - b), middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export const breakStreak = (stats) => (stats.streak = 0);

export function summarize(stats, now) {
    if (now - stats.lastKillAt > STREAK_WINDOW) stats.streak = 0;
    const elapsed = stats.startedAt === undefined ? 0 : now - stats.startedAt;
    const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
    return {
        elapsed,
        score: stats.score,
        escapes: stats.escapes,
        kills: stats.kills,
        // A minute-rate over the first few seconds is noise, so it is damped until 5 s have passed.
        kpm: elapsed ? Math.round((stats.kills / Math.max(elapsed, 5)) * 60) : 0,
        headshots: percent(stats.headshots, stats.kills),
        accuracy: percent(stats.hits, stats.shots),
        reaction: stats.reactions.length ? Math.round(median(stats.reactions) * 1000) : 0,
        streak: stats.streak,
        bestStreak: stats.bestStreak,
        misses: stats.misses,
        zones: { head: percent(stats.zones.head, stats.hits), body: percent(stats.zones.body, stats.hits), limbs: percent(stats.zones.limbs, stats.hits) },
    };
}

export function formatTime(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
