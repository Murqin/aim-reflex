import { HAS_KNIFE_PICKER } from "./release.js";

// Single definition of every option. The menu markup is generated from it and the script validates against it.

export const WEAPONS = [
    { id: "ak47", label: "AK-47", icon: "ak47", item: "weapon_ak47" },
    { id: "m4a1s", label: "M4A1-S", icon: "m4a1_silencer", item: "weapon_m4a1_silencer" },
    { id: "m4a4", label: "M4A4", icon: "m4a1", item: "weapon_m4a1" },
    { id: "awp", label: "AWP", icon: "awp", item: "weapon_awp" },
    { id: "galil", label: "Galil AR", icon: "galilar", item: "weapon_galilar" },
    { id: "famas", label: "FAMAS", icon: "famas", item: "weapon_famas" },
    { id: "deagle", label: "Desert Eagle", icon: "deagle", item: "weapon_deagle" },
    { id: "usps", label: "USP-S", icon: "usp_silencer", item: "weapon_usp_silencer" },
    { id: "glock", label: "Glock-18", icon: "glock", item: "weapon_glock" },
    { id: "p250", label: "P250", icon: "p250", item: "weapon_p250" },
    { id: "mp9", label: "MP9", icon: "mp9", item: "weapon_mp9" },
    { id: "mac10", label: "MAC-10", icon: "mac10", item: "weapon_mac10" },
];

/** `definition` is the item number in items_game.txt. "own" has none: it stays the knife from the loadout of the player. */
const ALL_KNIVES = [
    { id: "own", label: "My knife", icon: "knife" },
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
        { id: "front", label: "180°", note: "Only in front of you" },
        { id: "full", label: "360°", note: "From every side" },
    ],
    platform: [
        { id: "raised", label: "Raised", note: "You look down on them" },
        { id: "flat", label: "Flat", note: "Same level as the bots" },
    ],
    covers: [
        { id: "off", label: "Off", note: "Open court" },
        { id: "static", label: "Static", note: "Always up" },
        { id: "dynamic", label: "Dynamic", note: "Rise and drop" },
    ],
    goal: [
        { id: "free", label: "Free play", note: "No limit, no pressure" },
        { id: "time", label: "60 seconds", note: "Highest score wins", seconds: 60 },
        { id: "kills", label: "100 kills", note: "Against the clock", kills: 100 },
    ],
    hud: [
        { id: "full", label: "Full", note: "Every statistic" },
        { id: "minimal", label: "Minimal", note: "Time, kills, accuracy" },
        { id: "off", label: "Off", note: "Nothing but the game" },
    ],
    hitsound: [
        { id: "on", label: "On", note: "Tick on hit, knock on headshot" },
        { id: "off", label: "Off", note: "Game sounds only" },
    ],
};

export const TOGGLES = ["armor", "headshot", "noreload"];
export const PAGES = ["training", "arena", "loadout", "progress", "display"];
// The engine seats at most ten players per team.
export const BOTS = { min: 1, max: 10 };

export const DEFAULTS = {
    atmosphere: "day", weapon: "ak47", knife: "own", movement: "mixed", speed: "normal", sector: "front", platform: "raised", covers: "static", goal: "free", hud: "full", hitsound: "on",
    armor: true, headshot: false, noreload: false, bots: 6,
};

export const knife = (settings) => KNIVES.find((k) => k.id === settings.knife);
export const choice = (settings, key) => CHOICES[key].find((o) => o.id === settings[key]);

/** Saved data can predate the current option list, so every field is checked before use. */
export function sanitize(raw) {
    const out = { ...DEFAULTS };
    for (const key of Object.keys(CHOICES)) if (CHOICES[key].some((o) => o.id === raw?.[key])) out[key] = raw[key];
    if (KNIVES.some((k) => k.id === raw?.knife)) out.knife = raw.knife;
    for (const key of TOGGLES) if (typeof raw?.[key] === "boolean") out[key] = raw[key];
    if (Number.isInteger(raw?.bots)) out.bots = Math.min(BOTS.max, Math.max(BOTS.min, raw.bots));
    return out;
}

/** Applies a menu button to the settings. Returns undefined when the button is not an option. */
export function applyButton(settings, buttonId) {
    const [kind, key, value] = buttonId.split("__");
    if (kind === "set" && CHOICES[key]?.some((o) => o.id === value)) return { ...settings, [key]: value };
    if (kind === "toggle" && TOGGLES.includes(key)) return { ...settings, [key]: !settings[key] };
    if (kind === "bots") return sanitize({ ...settings, bots: settings.bots + (key === "more" ? 1 : -1) });
    if (kind === "knife" && KNIVES.some((k) => k.id === key)) return { ...settings, knife: key };
    return undefined;
}

/** Options that only change how things look; switching them must not restart a run. */
export const COSMETIC = ["atmosphere", "hud", "knife", "hitsound"];

/** Personal bests are only comparable between runs with the same difficulty. */
export const bestKey = (s) =>
    [s.goal, s.weapon, s.movement, s.speed, s.sector, s.covers, s.bots, s.armor ? "armor" : "bare", s.headshot ? "hs" : "any", s.noreload ? "noreload" : "reload",
        // Only flat runs are marked, which keeps records set before this option existed.
        ...(s.platform === "flat" ? ["flat"] : [])].join("/");
