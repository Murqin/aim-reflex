const KEPT_RUNS = 12;
const KEPT_SETUPS = 40;
const MIN_KILLS = 10;

/** Adds a run to the list of its setup. Very short runs say nothing about progress and are left out. */
export function addRun(history, key, { kills, kpm, headshots, accuracy, reaction }) {
    if (kills < MIN_KILLS) return false;
    const runs = [...(history[key] ?? []), { kpm, headshots, accuracy, reaction }].slice(-KEPT_RUNS);
    // Re-inserting keeps the most recently played setups at the end, so the oldest one is dropped.
    delete history[key];
    history[key] = runs;
    const keys = Object.keys(history);
    if (keys.length > KEPT_SETUPS) delete history[keys[0]];
    return true;
}

export const CHART_BARS = KEPT_RUNS;
export const CHART_STEPS = 10;

/** Bar heights from 0 (no run) to CHART_STEPS, newest run last. */
export function chart(runs = []) {
    const top = Math.max(1, ...runs.map((r) => r.kpm));
    const bars = runs.map((r) => Math.max(1, Math.round((r.kpm / top) * CHART_STEPS)));
    return [...Array(CHART_BARS - bars.length).fill(0), ...bars];
}

export function describeRuns(runs = []) {
    if (!runs.length) return "Your runs with these settings will show up here";
    const mean = (key) => {
        const values = runs.map((r) => r[key]).filter(Boolean);
        return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;
    };
    const reaction = mean("reaction");
    return `Last ${runs.at(-1).kpm} KPM, average ${mean("kpm")} KPM${reaction ? `, ${reaction} ms` : ""}`;
}
