/** Colour of everything selected in the menu. The game does not tell a map the HUD colour of the player, so its colours are offered here under the same names. */
export const ACCENTS = [
    { id: "auto", label: "Atmosphere" },
    { id: "white", label: "White", hex: "e8e8e8" },
    { id: "lightblue", label: "Light blue", hex: "96c8ff" },
    { id: "blue", label: "Blue", hex: "2478ff" },
    { id: "purple", label: "Purple", hex: "c864ff" },
    { id: "red", label: "Red", hex: "ff2924" },
    { id: "orange", label: "Orange", hex: "ff7124" },
    { id: "yellow", label: "Yellow", hex: "fff724" },
    { id: "green", label: "Green", hex: "3eff24" },
    { id: "aqua", label: "Aqua", hex: "70ffdb" },
    { id: "pink", label: "Pink", hex: "ff9ccd" },
];
/** What "Atmosphere" stands for: the sky, the blossoms, the light bulbs, and a signal colour where there is no other. */
export const ATMOSPHERE_ACCENTS = { day: "8fd0ff", sakura: "ff9cc4", night: "ffc04a", mono: "d7ff3e" };

/** The colours above belong to their arena and would blend into its walls, so the targets of the grid get the opposite. */
const TARGET_COLORS = { day: "ff4a2e", sakura: "2478ff", night: "38c6ff", mono: "d7ff3e" };
export const targetHex = ({ accent, atmosphere }) => ACCENTS.find((a) => a.id === accent).hex ?? TARGET_COLORS[atmosphere];

/** Name of the style class that carries the colour. */
export const accentClass = ({ accent, atmosphere }) => `Accent_${accent === "auto" ? atmosphere : accent}`;
export const ACCENT_CLASSES = [...Object.keys(ATMOSPHERE_ACCENTS), ...ACCENTS.filter((a) => a.hex).map((a) => a.id)].map((id) => `Accent_${id}`);
