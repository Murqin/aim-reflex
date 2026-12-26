/** What "Mixed" meant when it was an option of its own. Saved settings and records from then still refer to it. */
export const MIXED = ["rush", "strafe", "peek"];
/** One drill after the other, from calm to hectic. Each `movement` lists options of settings.js. */
export const STAGES = [
    { movement: ["strafe"], label: "Strafe" },
    { movement: ["peek"], label: "Peek" },
    { movement: ["rush"], label: "Rush" },
    { movement: MIXED, label: "Mixed" },
];
/** The order starts over when more drills are played than there are kinds. */
export const DRILLS = { min: 1, max: 8 };
export const stageOf = (index) => STAGES[index % STAGES.length];

/** `drill` is the length of one drill in seconds, `drills` how many are played. */
export const stageAt = (elapsed, { drill, drills }) => Math.min(drills - 1, Math.floor(elapsed / drill));
export const stageTimeLeft = (elapsed, settings) => (stageAt(elapsed, settings) + 1) * settings.drill - elapsed;
