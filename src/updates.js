/**
 * What changed in each upload after the public release, newest first: { title, date: "23 Dec 2026", notes: ["One line each"] }.
 * The menu shows it, and the newest entry is also the change note on the Workshop. While it is empty the menu has no such page.
 */
export const UPDATES = [];

/** Heights in the menu, in its own units: a heading with its margins, one line of text, and what fits above START. */
const NOTE_HEADING = 53, NOTE_LINE = 28, NOTE_ROOM = 540;

/** The newest entries that fit on the page. Older ones drop out as a whole. */
export function recentUpdates(updates = UPDATES) {
    let used = 0;
    const end = updates.findIndex(({ notes }) => (used += NOTE_HEADING + notes.length * NOTE_LINE) > NOTE_ROOM);
    return end === -1 ? updates : updates.slice(0, end);
}

export const changeNote = ({ title, notes }) => `${title}\n[list]\n${notes.map((n) => `[*]${n}`).join("\n")}\n[/list]\n`;
