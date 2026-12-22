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

export const CHOICES = {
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
};

export const TOGGLES = ["armor", "headshot", "noreload"];
// The engine seats at most ten players per team.
export const BOTS = { min: 1, max: 10 };

export const DEFAULTS = {
    weapon: "ak47", movement: "mixed", speed: "normal", sector: "front", platform: "raised", covers: "static", goal: "free", hud: "full",
    armor: true, headshot: false, noreload: false, bots: 6,
};

export const choice = (settings, key) => CHOICES[key].find((o) => o.id === settings[key]);

/** Saved data can predate the current option list, so every field is checked before use. */
export function sanitize(raw) {
    const out = { ...DEFAULTS };
    for (const key of Object.keys(CHOICES)) if (CHOICES[key].some((o) => o.id === raw?.[key])) out[key] = raw[key];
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
    return undefined;
}

/** Personal bests are only comparable between runs with the same difficulty. */
export const bestKey = (s) =>
    [s.goal, s.weapon, s.movement, s.speed, s.sector, s.covers, s.bots, s.armor ? "armor" : "bare", s.headshot ? "hs" : "any", s.noreload ? "noreload" : "reload",
        // Only flat runs are marked, which keeps records set before this option existed.
        ...(s.platform === "flat" ? ["flat"] : [])].join("/");
