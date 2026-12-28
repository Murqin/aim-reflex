/** Everything on the screen that the player can move. `id` is the panel, `width` and `height` the room it needs, `sample` what it shows while it is being placed. */
export const WIDGETS = [
    { id: "stats", label: "Statistics", width: 850, height: 70 },
    { id: "points", label: "Points", width: 260, height: 50, sample: "+150  HEADSHOT" },
    { id: "banner", label: "Drill name", width: 340, height: 74, sample: "2 / 4   PEEK" },
    { id: "keys", label: "Pressed keys", width: 214, height: 166 },
    { id: "gauge", label: "Your speed", width: 140, height: 54 },
    { id: "reminder", label: "Menu reminder", width: 190, height: 54 },
];
/** The screen is divided into places, because a map can only move a panel by giving it a class. Odd numbers, so that one of them is the middle. */
export const PLACES = { columns: 21, rows: 13 };

const isWithin = (n, count) => Number.isInteger(n) && n >= 0 && n < count;

/** Whatever has no valid place stays where the style sheet puts it. */
export function sanitizePlaces(raw) {
    const out = {};
    for (const { id } of WIDGETS) {
        const place = raw?.[id];
        if (Array.isArray(place) && place.length === 2 && isWithin(place[0], PLACES.columns) && isWithin(place[1], PLACES.rows)) out[id] = [place[0], place[1]];
    }
    return out;
}

/** The place a button of the editor stands for, or undefined. */
export function placeOf(buttonId) {
    const [, column, row] = buttonId.match(/^cell__(\d+)__(\d+)$/)?.map(Number) ?? [];
    return isWithin(column, PLACES.columns) && isWithin(row, PLACES.rows) ? [column, row] : undefined;
}

/** Panorama scales every screen to this height. The width is that of the narrowest format, 4:3. */
const SCREEN = { width: 1440, height: 1080 };
/** Share of the screen that a frame around the place covers when it starts at the closer edge. */
const shareOf = (i, count) => (2 * Math.min(i, count - 1 - i) + 1) / count;

/** The classes that put a panel at its place. One that would be cut off by the edge of the screen is put right next to that edge instead. */
export function placeClasses(id, [column, row]) {
    const { width, height } = WIDGETS.find((w) => w.id === id);
    const pick = (i, count, room, name, [near, far]) => (shareOf(i, count) * room[0] >= room[1] ? `${name}_${i}` : i < count / 2 ? near : far);
    return [pick(column, PLACES.columns, [SCREEN.width, width], "Column", ["AtLeft", "AtRight"]), pick(row, PLACES.rows, [SCREEN.height, height], "Line", ["AtTop", "AtBottom"])];
}

const percent = (share) => `${(share * 100).toFixed(3)}%`;
/**
 * One class per column and row. Each panel sits in the middle of a frame that reaches from the closer edge of the screen just as far beyond the place,
 * which puts it right there on every screen format.
 */
export function placesCss() {
    const rules = (count, name, size, align, [near, far]) => Array.from({ length: count }, (_, i) => {
        return `.${name}_${i} { ${size}: ${percent(shareOf(i, count))}; ${align}: ${i < count / 2 ? near : far}; }`;
    });
    return `${[...rules(PLACES.columns, "Column", "width", "horizontal-align", ["left", "right"]), ...rules(PLACES.rows, "Line", "height", "vertical-align", ["top", "bottom"])].join("\n")}\n`;
}
