/** Ready-made colours of the mono arena. The setting itself is always a hex code, so any other colour works the same way. */
export const TINTS = [
    { id: "white", label: "White", hex: "E2E4E6" },
    { id: "grey", label: "Grey", hex: "8E939A" },
    { id: "dark", label: "Dark", hex: "3A3D44" },
    { id: "blue", label: "Blue", hex: "5C80A8" },
    { id: "green", label: "Green", hex: "689278" },
    { id: "sand", label: "Sand", hex: "C6B28E" },
];
export const HEX_KEYS = [..."0123456789ABCDEF"];
const DIGITS = 6;

export const isHex = (text) => typeof text === "string" && /^[0-9A-F]{6}$/.test(text);

/** One press on the keypad. Typing after a finished code starts a new one. */
export function typeHex(typed, key) {
    if (key === "back") return typed.slice(0, -1);
    if (!HEX_KEYS.includes(key)) return typed;
    return typed.length >= DIGITS ? key : typed + key;
}
export const showHex = (typed) => `#${typed.padEnd(DIGITS, "_")}`;

/** The hash is required: words like "decade" are valid codes too. */
export const hexFromChat = (text) => text.trim().match(/^#([0-9a-f]{6})$/i)?.[1].toUpperCase();

export function hexToColor(hex) {
    const n = parseInt(hex, 16);
    return { r: n >> 16, g: (n >> 8) & 255, b: n & 255 };
}
