const STREAK_WINDOW = 3;

/** Counters for one run. The clock starts with the first shot so reading the menu never costs time. */
export function createStats() {
    return { startedAt: undefined, shots: 0, hits: 0, kills: 0, headshots: 0, streak: 0, bestStreak: 0, lastKillAt: -Infinity, shotLanded: true };
}

export function recordShot(stats, now) {
    stats.startedAt ??= now;
    stats.shots++;
    stats.shotLanded = false;
}

/** One bullet can hit several bots; it still counts as one accurate shot. */
export function recordHit(stats) {
    if (stats.shotLanded) return;
    stats.shotLanded = true;
    stats.hits++;
}

export function recordKill(stats, headshot, now) {
    stats.startedAt ??= now;
    stats.kills++;
    if (headshot) stats.headshots++;
    stats.streak = now - stats.lastKillAt <= STREAK_WINDOW ? stats.streak + 1 : 1;
    stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
    stats.lastKillAt = now;
}

export const breakStreak = (stats) => (stats.streak = 0);

export function summarize(stats, now) {
    if (now - stats.lastKillAt > STREAK_WINDOW) stats.streak = 0;
    const elapsed = stats.startedAt === undefined ? 0 : now - stats.startedAt;
    const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
    return {
        elapsed,
        kills: stats.kills,
        // A minute-rate over the first few seconds is noise, so it is damped until 5 s have passed.
        kpm: elapsed ? Math.round((stats.kills / Math.max(elapsed, 5)) * 60) : 0,
        headshots: percent(stats.headshots, stats.kills),
        accuracy: percent(stats.hits, stats.shots),
        streak: stats.streak,
        bestStreak: stats.bestStreak,
    };
}

export function formatTime(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
