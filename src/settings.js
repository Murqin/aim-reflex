import { HAS_KNIFE_PICKER } from "./release.js";
import { DRILLS } from "./warmup.js";
import { TINTS, isHex } from "./tint.js";
import { formatTime } from "./stats.js";

// Single definition of every option. The menu markup is generated from it and the script validates against it.

/** `isMobile` marks weapons that are meant to be fired on the run. */
export const WEAPONS = [
    { id: "ak47", label: "AK-47", icon: "ak47", item: "weapon_ak47" },
    { id: "m4a1s", label: "M4A1-S", icon: "m4a1_silencer", item: "weapon_m4a1_silencer" },
    { id: "m4a4", label: "M4A4", icon: "m4a1", item: "weapon_m4a1" },
    { id: "awp", label: "AWP", icon: "awp", item: "weapon_awp" },
    { id: "ssg08", label: "SSG 08", icon: "ssg08", item: "weapon_ssg08" },
    { id: "galil", label: "Galil AR", icon: "galilar", item: "weapon_galilar" },
    { id: "famas", label: "FAMAS", icon: "famas", item: "weapon_famas" },
    { id: "deagle", label: "Desert Eagle", icon: "deagle", item: "weapon_deagle" },
    { id: "usps", label: "USP-S", icon: "usp_silencer", item: "weapon_usp_silencer" },
    { id: "glock", label: "Glock-18", icon: "glock", item: "weapon_glock" },
    { id: "p250", label: "P250", icon: "p250", item: "weapon_p250" },
    { id: "mp9", label: "MP9", icon: "mp9", item: "weapon_mp9", isMobile: true },
    { id: "mac10", label: "MAC-10", icon: "mac10", item: "weapon_mac10", isMobile: true },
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
    movement: [
        { id: "rush", label: "Rush", note: "Straight at you" },
        { id: "strafe", label: "Strafe", note: "Side to side" },
        { id: "peek", label: "Peek", note: "In and out of cover" },
        { id: "mixed", label: "Mixed", note: "A bit of everything" },
    ],
    speed: [
        { id: "slow", label: "Slow", value: 150 },
        { id: "normal", label: "Normal", value: 215 },
        { id: "fast", label: "Fast", value: 250 },
    ],
    sector: [
        { id: "quarter", label: "90°", note: "Straight ahead" },
        { id: "front", label: "180°", note: "Front half" },
        { id: "full", label: "360°", note: "Every side" },
    ],
    platform: [
        { id: "raised", label: "Raised", note: "Above them" },
        { id: "flat", label: "Flat", note: "At eye level" },
        { id: "pit", label: "Pit", note: "Below them" },
    ],
    covers: [
        { id: "off", label: "Off", note: "Open court" },
        { id: "static", label: "Static", note: "Always up" },
        { id: "dynamic", label: "Dynamic", note: "Rise and drop" },
    ],
    goal: [
        { id: "free", label: "Free play", note: "No limit" },
        { id: "time", label: "Time", note: "Highest score wins" },
        { id: "kills", label: "Kills", note: "Against the clock" },
        { id: "warmup", label: "Warm-up", note: "Drills in a row" },
        { id: "zen", label: "Zen", note: "No score, no clock" },
    ],
    hud: [
        { id: "full", label: "Full", note: "Every statistic" },
        { id: "minimal", label: "Minimal", note: "Score, time, kills, accuracy" },
        { id: "off", label: "Off", note: "No statistics" },
    ],
    points: [
        { id: "on", label: "On", note: "Under the crosshair" },
        { id: "off", label: "Off", note: "Only the total in the bar" },
    ],
    keys: [
        { id: "on", label: "On", note: "WASD, jump, duck, mouse" },
        { id: "off", label: "Off", note: "Hidden" },
    ],
    hitsound: [
        { id: "on", label: "On", note: "Tick, or a knock for the head" },
        { id: "off", label: "Off", note: "Game sounds only" },
    ],
    team: [
        { id: "ct", label: "CT", note: "Bots are Ts", value: 3, enemy: "t" },
        { id: "t", label: "T", note: "Bots are CTs", value: 2, enemy: "ct" },
    ],
    look: [
        { id: "agents", label: "Agents", note: "Random official characters" },
        { id: "standard", label: "Standard", note: "All the same" },
    ],
    impacts: [
        { id: "off", label: "Off", note: "No marks", value: 0 },
        { id: "brief", label: "1 s", note: "Gone quickly", value: 1 },
        { id: "long", label: "4 s", note: "Shows the spray", value: 4 },
    ],
};

/** What the player can adjust about a goal. `key` is the setting that holds the number; goals without a limit are not listed. */
export const TARGETS = {
    time: { key: "seconds", title: "TIME LIMIT", isTime: true, min: 10, max: 600, step: 1, leap: 10 },
    kills: { key: "kills", title: "KILLS TO REACH", min: 10, max: 500, step: 1, leap: 10 },
    warmup: { key: "drill", title: "TIME PER DRILL", isTime: true, min: 10, max: 300, step: 1, leap: 10 },
};

export const TOGGLES = ["armor", "headshot", "noreload"];
export const PAGES = ["training", "arena", "loadout", "progress", "calendar", "display"];
// The engine seats at most ten players per team.
export const BOTS = { min: 1, max: 10 };

export const DEFAULTS = {
    atmosphere: "day", weapon: "ak47", knife: "own", tint: "8E939A", movement: "mixed", speed: "normal", sector: "front", platform: "raised", covers: "static", goal: "free", hud: "full", hitsound: "on", points: "on", keys: "off", impacts: "off", team: "ct", look: "agents",
    armor: true, headshot: false, noreload: false, bots: 6, seconds: 60, kills: 100, drill: 45, drills: 4,
};

export const knife = (settings) => KNIVES.find((k) => k.id === settings.knife);
export const choice = (settings, key) => CHOICES[key].find((o) => o.id === settings[key]);

/** When a run ends: after `seconds`, after `kills`, or never. */
export const limits = (s) => ({ time: { seconds: s.seconds }, kills: { kills: s.kills }, warmup: { seconds: s.drill * s.drills } })[s.goal] ?? {};
/** The adjustable number as the menu shows it: 45 s, 1:15, or a plain count of kills. */
export function targetText(s) {
    const target = TARGETS[s.goal];
    if (!target) return "-";
    const value = s[target.key];
    if (!target.isTime) return String(value);
    return value < 60 ? `${value} s` : formatTime(value);
}
export const goalTitle = (s) => ({ time: `${s.seconds < 60 ? `${s.seconds} second` : formatTime(s.seconds)} sprint`, kills: `${s.kills} kill race` })[s.goal] ?? choice(s, "goal").label;

const clamp = (value, { min, max }) => Math.min(max, Math.max(min, value));

/** Saved data can predate the current option list, so every field is checked before use. */
export function sanitize(raw) {
    const out = { ...DEFAULTS };
    for (const key of Object.keys(CHOICES)) if (CHOICES[key].some((o) => o.id === raw?.[key])) out[key] = raw[key];
    if (KNIVES.some((k) => k.id === raw?.knife)) out.knife = raw.knife;
    if (isHex(raw?.tint)) out.tint = raw.tint;
    for (const key of TOGGLES) if (typeof raw?.[key] === "boolean") out[key] = raw[key];
    if (Number.isInteger(raw?.bots)) out.bots = clamp(raw.bots, BOTS);
    if (Number.isInteger(raw?.drills)) out.drills = clamp(raw.drills, DRILLS);
    for (const target of Object.values(TARGETS)) if (Number.isInteger(raw?.[target.key])) out[target.key] = clamp(raw[target.key], target);
    return out;
}

/** Applies a menu button to the settings. Returns undefined when the button is not an option. */
export function applyButton(settings, buttonId) {
    const [kind, key, value] = buttonId.split("__");
    if (kind === "set" && CHOICES[key]?.some((o) => o.id === value)) return { ...settings, [key]: value };
    if (kind === "toggle" && TOGGLES.includes(key)) return { ...settings, [key]: !settings[key] };
    if (kind === "bots") return sanitize({ ...settings, bots: settings.bots + (key === "more" ? 1 : -1) });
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
export const COSMETIC = ["atmosphere", "tint", "hud", "knife", "hitsound", "points", "keys", "impacts", "look"];

/** What may be shown and heard right now. Zen silences everything without forgetting what was chosen for the other goals. */
export const feedback = (s) => (s.goal === "zen" ? { hud: "off", points: "off", keys: "off", hitsound: "off", impacts: "off", isCalm: true } : { hud: s.hud, points: s.points, keys: s.keys, hitsound: s.hitsound, impacts: s.impacts, isCalm: false });

/** Personal bests are only comparable between runs with the same difficulty. */
export const bestKey = (s) => {
    const target = TARGETS[s.goal]?.key;
    return [s.goal, s.weapon, s.goal === "warmup" ? "drills" : s.movement, s.speed, s.sector, s.covers, s.bots, s.armor ? "armor" : "bare", s.headshot ? "hs" : "any", s.noreload ? "noreload" : "reload",
        // Only what differs from the first version of the map is added, which keeps the records set back then.
        ...(s.platform === "raised" ? [] : [s.platform]), ...(target && s[target] !== DEFAULTS[target] ? [`${target}${s[target]}`] : []), ...(s.goal === "warmup" && s.drills !== DEFAULTS.drills ? [`drills${s.drills}`] : [])].join("/");
};
