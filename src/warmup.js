/** One drill after the other, from calm to hectic. Each `movement` is an option of settings.js. */
export const STAGES = [
    { movement: "strafe", label: "STRAFE" },
    { movement: "peek", label: "PEEK" },
    { movement: "rush", label: "RUSH" },
    { movement: "mixed", label: "MIXED" },
];
/** The order starts over when more drills are played than there are kinds. */
export const DRILLS = { min: 1, max: 8 };
export const stageOf = (index) => STAGES[index % STAGES.length];

/** `drill` is the length of one drill in seconds, `drills` how many are played. */
export const stageAt = (elapsed, { drill, drills }) => Math.min(drills - 1, Math.floor(elapsed / drill));
export const stageTimeLeft = (elapsed, settings) => (stageAt(elapsed, settings) + 1) * settings.drill - elapsed;
