import { HAS_KNIFE_PICKER } from "./release.js";
import { DRILLS, MIXED } from "./warmup.js";
import { TINTS, isHex } from "./tint.js";
import { formatTime } from "./stats.js";
import { ACCENTS } from "./accent.js";
import { UPDATES } from "./updates.js";
import { sanitizePlaces } from "./places.js";

// Single definition of every option. The menu markup is generated from it and the script validates against it.

/** `speed` is m_flMaxSpeed in scripts/weapons.vdata of the game, which scripts cannot read. `isMobile` marks weapons that are meant to be fired on the run. */
export const WEAPONS = [
    { id: "ak47", label: "AK-47", icon: "ak47", item: "weapon_ak47", speed: 215 },
    { id: "m4a1s", label: "M4A1-S", icon: "m4a1_silencer", item: "weapon_m4a1_silencer", speed: 225 },
    { id: "m4a4", label: "M4A4", icon: "m4a1", item: "weapon_m4a1", speed: 225 },
    { id: "awp", label: "AWP", icon: "awp", item: "weapon_awp", speed: 200, scopedSpeed: 100 },
    { id: "ssg08", label: "SSG 08", icon: "ssg08", item: "weapon_ssg08", speed: 230 },
    { id: "galil", label: "Galil AR", icon: "galilar", item: "weapon_galilar", speed: 215 },
    { id: "famas", label: "FAMAS", icon: "famas", item: "weapon_famas", speed: 220 },
    { id: "deagle", label: "Desert Eagle", icon: "deagle", item: "weapon_deagle", speed: 230 },
    { id: "p2000", label: "P2000", icon: "hkp2000", item: "weapon_hkp2000", speed: 240 },
    { id: "usps", label: "USP-S", icon: "usp_silencer", item: "weapon_usp_silencer", speed: 240 },
    { id: "glock", label: "Glock-18", icon: "glock", item: "weapon_glock", speed: 240 },
    { id: "p250", label: "P250", icon: "p250", item: "weapon_p250", speed: 240 },
    { id: "mp9", label: "MP9", icon: "mp9", item: "weapon_mp9", speed: 240, isMobile: true },
    { id: "mac10", label: "MAC-10", icon: "mac10", item: "weapon_mac10", speed: 240, isMobile: true },
];

/** `definition` is the item number in items_game.txt. "own" has none: it stays the knife from the loadout of the player. */
const ALL_KNIVES = [
    { id: "own", label: "Your knife", icon: "knife" },
    { id: "bayonet", label: "Bayonet", icon: "bayonet", definition: 500 },
    { id: "bowie", label: "Bowie", icon: "knife_survival_bowie", definition: 514 },
    { id: "butterfly", label: "Butterfly", icon: "knife_butterfly", definition: 515 },
    { id: "classic", label: "Classic", icon: "knife_css", definition: 503 },
    { id: "falchion", label: "Falchion", icon: "knife_falchion", definition: 512 },
    { id: "flip", label: "Flip", icon: "knife_flip", definition: 505 },
    { id: "gut", label: "Gut", icon: "knife_gut", definition: 506 },
    { id: "huntsman", label: "Huntsman", icon: "knife_tactical", definition: 509 },
    { id: "karambit", label: "Karambit", icon: "knife_karambit", definition: 507 },
    { id: "kukri", label: "Kukri", icon: "knife_kukri", definition: 526 },
    { id: "m9", label: "M9 Bayonet", icon: "knife_m9_bayonet", definition: 508 },
    { id: "navaja", label: "Navaja", icon: "knife_gypsy_jackknife", definition: 520 },
    { id: "nomad", label: "Nomad", icon: "knife_outdoor", definition: 521 },
    { id: "paracord", label: "Paracord", icon: "knife_cord", definition: 517 },
    { id: "daggers", label: "Shadow Daggers", icon: "knife_push", definition: 516 },
    { id: "skeleton", label: "Skeleton", icon: "knife_skeleton", definition: 525 },
    { id: "stiletto", label: "Stiletto", icon: "knife_stiletto", definition: 522 },
    { id: "survival", label: "Survival", icon: "knife_canis", definition: 518 },
    { id: "talon", label: "Talon", icon: "knife_widowmaker", definition: 523 },
    { id: "ursus", label: "Ursus", icon: "knife_ursus", definition: 519 },
];
export const KNIVES = HAS_KNIFE_PICKER ? ALL_KNIVES : ALL_KNIVES.slice(0, 1);

/** Each atmosphere is a map of its own because light and sky are baked into the file. */
export const ATMOSPHERES = [
    { id: "day", label: "Day", map: "aim_reflex_modern" },
    { id: "sakura", label: "Sakura", map: "aim_reflex_sakura" },
    { id: "night", label: "Night", map: "aim_reflex_night" },
    { id: "mono", label: "Mono", map: "aim_reflex_mono" },
];

export const CHOICES = {
    atmosphere: ATMOSPHERES,
    weapon: WEAPONS,
    /** The only one that holds a list: every bot picks one of the chosen movements each time it appears. */
    movement: [
        { id: "rush", label: "Rush" },
        { id: "strafe", label: "Strafe" },
        { id: "peek", label: "Peek" },
        { id: "crouch", label: "Crouch" },
        { id: "still", label: "Still" },
    ],
    speed: [
        { id: "slow", label: "Slow", value: 150 },
        { id: "normal", label: "Normal", value: 215 },
        { id: "fast", label: "Fast", value: 250 },
    ],
    /** Seconds a bot cannot be hurt after it appears. */
    protection: [
        { id: "off", label: "Off", value: 0 },
        { id: "half", label: "0.5 s", value: 0.5 },
        { id: "one", label: "1 s", value: 1 },
        { id: "two", label: "2 s", value: 2 },
    ],
    sector: [
        { id: "quarter", label: "90°" },
        { id: "front", label: "180°" },
        { id: "full", label: "360°" },
    ],
    platform: [
        { id: "raised", label: "Raised" },
        { id: "flat", label: "Flat" },
        { id: "pit", label: "Pit" },
    ],
    covers: [
        { id: "off", label: "Off" },
        { id: "static", label: "Static" },
        { id: "dynamic", label: "Dynamic" },
    ],
    goal: [
        { id: "free", label: "Free play" },
        { id: "time", label: "Time" },
        { id: "kills", label: "Kills" },
        { id: "warmup", label: "Warm-up" },
    ],
    grid: [
        { id: "g3", label: "3x3", value: 3 },
        { id: "g4", label: "4x4", value: 4 },
        { id: "g5", label: "5x5", value: 5 },
    ],
    /** `value` is the radius in units. */
    ball: [
        { id: "small", label: "Small", value: 8 },
        { id: "normal", label: "Normal", value: 13 },
        { id: "large", label: "Large", value: 18 },
    ],
    hud: [
        { id: "full", label: "Full" },
        { id: "minimal", label: "Minimal" },
        { id: "off", label: "Off" },
    ],
    points: [
        { id: "on", label: "On" },
        { id: "off", label: "Off" },
    ],
    keys: [
        { id: "on", label: "On" },
        { id: "off", label: "Off" },
    ],
    gauge: [
        { id: "on", label: "On" },
        { id: "off", label: "Off" },
    ],
    reminder: [
        { id: "on", label: "On" },
        { id: "off", label: "Off" },
    ],
    hitsound: [
        { id: "on", label: "On" },
        { id: "off", label: "Off" },
    ],
    team: [
        { id: "ct", label: "CT", value: 3, enemy: "t" },
        { id: "t", label: "T", value: 2, enemy: "ct" },
    ],
    look: [
        { id: "agents", label: "Agents" },
        { id: "standard", label: "Standard" },
    ],
    accent: ACCENTS,
    impacts: [
        { id: "off", label: "Off", value: 0 },
        { id: "brief", label: "1 s", value: 1 },
        { id: "long", label: "4 s", value: 4 },
    ],
};

/** What the player can adjust about a goal. `key` is the setting that holds the number; goals without a limit are not listed. */
export const TARGETS = {
    time: { key: "seconds", title: "Time limit", isTime: true, min: 10, max: 600, step: 1, leap: 10 },
    kills: { key: "kills", title: "Kills to reach", min: 10, max: 500, step: 1, leap: 10 },
    warmup: { key: "drill", title: "Time per drill", isTime: true, min: 10, max: 300, step: 1, leap: 10 },
    grid: { key: "gridSeconds", title: "Time limit", isTime: true, min: 10, max: 600, step: 1, leap: 10 },
};

export const TOGGLES = ["armor", "headshot", "noreload"];
export const PAGES = ["training", "arena", "loadout", "progress", "calendar", "display", ...(UPDATES.length ? ["updates"] : [])];
// The engine seats at most ten players per team.
export const BOTS = { min: 1, max: 10 };
/** Even the smallest grid needs a free cell for the target that was just hit. */
export const GRID_TARGETS = { min: 1, max: 6 };

export const DEFAULTS = {
    atmosphere: "day", weapon: "ak47", knife: "own", tint: "8E939A", movement: MIXED, speed: "normal", protection: "off", sector: "front", platform: "raised", covers: "static", goal: "free", hud: "full", hitsound: "on", points: "on", keys: "off", gauge: "off", reminder: "on", impacts: "off", team: "ct", look: "agents", accent: "auto", zen: false,
    armor: true, headshot: false, noreload: false, bots: 6, seconds: 60, kills: 100, drill: 45, drills: 4,
    grid: "g3", ball: "normal", gridTargets: 3, gridSeconds: 60,
    /** Panels the player has moved, see places.js. The others are not listed. */
    places: {},
};

export const knife = (settings) => KNIVES.find((k) => k.id === settings.knife);
export const choice = (settings, key) => CHOICES[key].find((o) => o.id === settings[key]);

/** What is really being played. Zen is a switch above everything else: while it is on, nothing is counted and no run ends. */
export const goalOf = (s) => (s.zen ? "free" : s.goal);
/** Targets on a grid instead of bots, with or without Zen. An easter egg: the menu does not list this goal, only the code in secret.js leads to it. */
export const isGrid = (s) => s.goal === "grid";
/** When a run ends: after `seconds`, after `kills`, or never. */
export const limits = (s) => ({ time: { seconds: s.seconds }, kills: { kills: s.kills }, warmup: { seconds: s.drill * s.drills }, grid: { seconds: s.gridSeconds } })[goalOf(s)] ?? {};
/** The adjustable number as the menu shows it: 45 s, 1:15, or a plain count of kills. */
export function targetText(s) {
    const target = TARGETS[s.goal];
    if (!target) return "-";
    const value = s[target.key];
    if (!target.isTime) return String(value);
    return value < 60 ? `${value} s` : formatTime(value);
}
export const goalTitle = (s) => ({ time: `${s.seconds < 60 ? `${s.seconds} second` : formatTime(s.seconds)} sprint`, kills: `${s.kills} kill race`, grid: "Gridshot" })[goalOf(s)] ?? (s.zen ? "Zen" : choice(s, "goal").label);

/** In the order of the menu, whatever order they were chosen in. */
const orderMovements = (chosen) => CHOICES.movement.map((m) => m.id).filter((id) => chosen.includes(id));
const isMixed = (movement) => movement.length === MIXED.length && MIXED.every((id) => movement.includes(id));
export const movementText = ({ movement }) => (movement.length > 2 ? "mixed" : movement.map((id) => CHOICES.movement.find((m) => m.id === id).label.toLowerCase()).join(" + "));

const clamp = (value, { min, max }) => Math.min(max, Math.max(min, value));

/** Saved data can predate the current option list, so every field is checked before use. */
export function sanitize(raw) {
    const out = { ...DEFAULTS };
    for (const key of Object.keys(CHOICES)) if (CHOICES[key].some((o) => o.id === raw?.[key])) out[key] = raw[key];
    // It used to be a single choice.
    const movement = orderMovements(raw?.movement === "mixed" ? MIXED : [raw?.movement ?? []].flat());
    out.movement = movement.length ? movement : DEFAULTS.movement;
    if (KNIVES.some((k) => k.id === raw?.knife)) out.knife = raw.knife;
    if (isHex(raw?.tint)) out.tint = raw.tint;
    out.places = sanitizePlaces(raw?.places);
    for (const key of TOGGLES) if (typeof raw?.[key] === "boolean") out[key] = raw[key];
    // Zen used to be one of the goals.
    out.zen = raw?.zen === true || raw?.goal === "zen";
    if (Number.isInteger(raw?.bots)) out.bots = clamp(raw.bots, BOTS);
    if (isGrid({ ...raw })) out.goal = raw.goal;
    if (Number.isInteger(raw?.gridTargets)) out.gridTargets = clamp(raw.gridTargets, GRID_TARGETS);
    if (Number.isInteger(raw?.drills)) out.drills = clamp(raw.drills, DRILLS);
    for (const target of Object.values(TARGETS)) if (Number.isInteger(raw?.[target.key])) out[target.key] = clamp(raw[target.key], target);
    return out;
}

/** Applies a menu button to the settings. Returns undefined when the button is not an option. */
export function applyButton(settings, buttonId) {
    const [kind, key, value] = buttonId.split("__");
    if (kind === "set" && key === "movement" && CHOICES.movement.some((o) => o.id === value)) {
        const { movement } = settings, next = movement.includes(value) ? movement.filter((id) => id !== value) : orderMovements([...movement, value]);
        // The last one stays: bots have to do something.
        return next.length ? { ...settings, movement: next } : settings;
    }
    if (kind === "set" && CHOICES[key]?.some((o) => o.id === value)) return { ...settings, [key]: value };
    if (kind === "zen") return { ...settings, zen: !settings.zen };
    if (kind === "rule" && TOGGLES.includes(key)) return { ...settings, [key]: value === "on" };
    if (kind === "bots") return sanitize({ ...settings, bots: Number(key) });
    if (kind === "targets") return sanitize({ ...settings, gridTargets: Number(key) });
    if (kind === "drills") return sanitize({ ...settings, drills: Number(key) });
    if (kind === "target") {
        const target = TARGETS[settings.goal], change = { less: -target?.step, more: target?.step, muchless: -target?.leap, muchmore: target?.leap }[key];
        if (!target) return settings;
        return change && { ...settings, [target.key]: clamp(settings[target.key] + change, target) };
    }
    if (kind === "tint" && TINTS.some((t) => t.id === key)) return { ...settings, tint: TINTS.find((t) => t.id === key).hex };
    if (kind === "knife" && KNIVES.some((k) => k.id === key)) return { ...settings, knife: key };
    return undefined;
}

/** Options that only change how things look; switching them must not restart a run. */
export const COSMETIC = ["atmosphere", "tint", "hud", "knife", "hitsound", "points", "keys", "gauge", "reminder", "places", "impacts", "look", "accent"];

/** What may be shown and heard right now. Zen silences everything without forgetting what was chosen for the other goals. */
export const feedback = (s) => (s.zen ? { hud: "off", points: "off", keys: "off", gauge: "off", reminder: "off", hitsound: "off", impacts: "off", isCalm: true } : { hud: s.hud, points: s.points, keys: s.keys, gauge: s.gauge, reminder: s.reminder, hitsound: s.hitsound, impacts: s.impacts, isCalm: false });

/** Personal bests are only comparable between runs with the same difficulty. */
export const bestKey = (s) => {
    const target = TARGETS[s.goal]?.key;
    if (isGrid(s)) return [s.goal, s.weapon, s.grid, s.ball, s.gridTargets, s.noreload ? "noreload" : "reload", ...(s[target] === DEFAULTS[target] ? [] : [`${target}${s[target]}`])].join("/");
    return [s.goal, s.weapon, s.goal === "warmup" ? "drills" : isMixed(s.movement) ? "mixed" : s.movement.join("+"), s.speed, s.sector, s.covers, s.bots, s.armor ? "armor" : "bare", s.headshot ? "hs" : "any", s.noreload ? "noreload" : "reload",
        // Only what differs from the first version of the map is added, which keeps the records set back then.
        ...(s.platform === "raised" ? [] : [s.platform]), ...(s.protection === "off" ? [] : [`protection-${s.protection}`]), ...(target && s[target] !== DEFAULTS[target] ? [`${target}${s[target]}`] : []), ...(s.goal === "warmup" && s.drills !== DEFAULTS.drills ? [`drills${s.drills}`] : [])].join("/");
};
