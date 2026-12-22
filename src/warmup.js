/** One drill after the other, from calm to hectic. Each `movement` is an option of settings.js. */
export const STAGES = [
    { movement: "strafe", label: "STRAFE" },
    { movement: "peek", label: "PEEK" },
    { movement: "rush", label: "RUSH" },
    { movement: "mixed", label: "MIXED" },
];

/** `drill` is the length of one drill in seconds. */
export const stageAt = (elapsed, drill) => Math.min(STAGES.length - 1, Math.floor(elapsed / drill));
export const stageTimeLeft = (elapsed, drill) => (stageAt(elapsed, drill) + 1) * drill - elapsed;
