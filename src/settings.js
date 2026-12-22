// Single definition of every option. The menu markup is generated from it and the script validates against it.

export const WEAPONS = [
    { id: "ak47", label: "AK-47", item: "weapon_ak47" },
    { id: "m4a1s", label: "M4A1-S", item: "weapon_m4a1_silencer" },
    { id: "m4a4", label: "M4A4", item: "weapon_m4a1" },
    { id: "awp", label: "AWP", item: "weapon_awp" },
    { id: "galil", label: "Galil AR", item: "weapon_galilar" },
    { id: "famas", label: "FAMAS", item: "weapon_famas" },
    { id: "deagle", label: "Desert Eagle", item: "weapon_deagle" },
    { id: "usps", label: "USP-S", item: "weapon_usp_silencer" },
    { id: "glock", label: "Glock-18", item: "weapon_glock" },
    { id: "p250", label: "P250", item: "weapon_p250" },
    { id: "mp9", label: "MP9", item: "weapon_mp9" },
    { id: "mac10", label: "MAC-10", item: "weapon_mac10" },
];

/** `definition` is the item number in items_game.txt. "own" has none: it stays the knife from the loadout of the player. */
export const KNIVES = [
    { id: "own", label: "My knife" },
    { id: "bayonet", label: "Bayonet", definition: 500 },
    { id: "bowie", label: "Bowie", definition: 514 },
    { id: "butterfly", label: "Butterfly", definition: 515 },
    { id: "classic", label: "Classic", definition: 503 },
    { id: "falchion", label: "Falchion", definition: 512 },
    { id: "flip", label: "Flip", definition: 505 },
    { id: "gut", label: "Gut", definition: 506 },
    { id: "huntsman", label: "Huntsman", definition: 509 },
    { id: "karambit", label: "Karambit", definition: 507 },
    { id: "kukri", label: "Kukri", definition: 526 },
    { id: "m9", label: "M9 Bayonet", definition: 508 },
    { id: "navaja", label: "Navaja", definition: 520 },
    { id: "nomad", label: "Nomad", definition: 521 },
    { id: "paracord", label: "Paracord", definition: 517 },
    { id: "daggers", label: "Shadow Daggers", definition: 516 },
    { id: "skeleton", label: "Skeleton", definition: 525 },
    { id: "stiletto", label: "Stiletto", definition: 522 },
    { id: "survival", label: "Survival", definition: 518 },
    { id: "talon", label: "Talon", definition: 523 },
    { id: "ursus", label: "Ursus", definition: 519 },
];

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
        { id: "rush", label: "Rush" },
        { id: "strafe", label: "Strafe" },
        { id: "peek", label: "Peek" },
        { id: "mixed", label: "Mixed" },
    ],
    speed: [
        { id: "slow", label: "Slow", value: 150 },
        { id: "normal", label: "Normal", value: 215 },
        { id: "fast", label: "Fast", value: 250 },
    ],
    sector: [
        { id: "front", label: "180°" },
        { id: "full", label: "360°" },
    ],
    platform: [
        { id: "raised", label: "Raised" },
        { id: "flat", label: "Flat" },
    ],
    covers: [
        { id: "off", label: "Off" },
        { id: "static", label: "Static" },
        { id: "dynamic", label: "Dynamic" },
    ],
    goal: [
        { id: "free", label: "Free play" },
        { id: "time", label: "60 seconds", seconds: 60 },
        { id: "kills", label: "100 kills", kills: 100 },
    ],
    hud: [
        { id: "full", label: "Full" },
        { id: "minimal", label: "Minimal" },
        { id: "off", label: "Off" },
    ],
    hitsound: [
        { id: "on", label: "On" },
        { id: "off", label: "Off" },
    ],
};

export const TOGGLES = ["armor", "headshot", "noreload"];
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
    if (kind === "knife") {
        const index = KNIVES.indexOf(knife(settings)) + (key === "next" ? 1 : -1);
        return { ...settings, knife: KNIVES[(index + KNIVES.length) % KNIVES.length].id };
    }
    return undefined;
}

/** Options that only change how things look; switching them must not restart a run. */
export const COSMETIC = ["atmosphere", "hud", "knife", "hitsound"];

/** Personal bests are only comparable between runs with the same difficulty. */
export const bestKey = (s) =>
    [s.goal, s.weapon, s.movement, s.speed, s.sector, s.covers, s.bots, s.armor ? "armor" : "bare", s.headshot ? "hs" : "any", s.noreload ? "noreload" : "reload",
        // Only flat runs are marked, which keeps records set before this option existed.
        ...(s.platform === "flat" ? ["flat"] : [])].join("/");
