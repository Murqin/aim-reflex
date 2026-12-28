/**
 * What changed in each upload after the public release, newest first: { title, date: "23 Dec 2026", notes: ["One line each"] }.
 * The menu shows it, and the newest entry is also the change note on the Workshop. While it is empty the menu has no such page.
 */
export const UPDATES = [
    {
        title: "Speed display, movable screen and calmer bots",
        date: "28 Dec 2026",
        notes: [
            "New display: your speed, green while the gun is accurate, yellow when walking, red above",
            "Everything on the screen can be moved, see Positions on the Display page",
            "Crouching bots no longer tremble, they get down and up like a player",
            "Bots pick up speed like a player, so their turns can be read",
            "Still bots stand anywhere in the court, not only close to you",
            "The miss analysis knows the speed of every weapon, also when scoped",
            "Fixed: after lowering the number of bots, raising it again did not bring them back",
        ],
    },
    {
        title: "Crouching and still bots, movements to combine",
        date: "26 Dec 2026",
        notes: [
            "New movement: Crouch, bots that strafe, drop down and get up again",
            "New movement: Still, bots that stand all around you until you shoot them",
            "Movements can be combined, pick as many as you like",
            "A small reminder on the screen says which key opens the menu, see Display to hide it",
        ],
    },
    {
        title: "Countdown music, P2000 and spawn protection",
        date: "24 Dec 2026",
        notes: [
            "The ten second countdown music no longer plays during training",
            "The map switches to Casual by itself when it is started in Deathmatch",
            "New pistol: P2000",
            "New setting: spawn protection for the bots, off or up to 2 seconds",
        ],
    },
];

/** Heights in the menu, in its own units: a heading with its margins, one line of text, and what fits above START. */
const NOTE_HEADING = 53, NOTE_LINE = 28, NOTE_ROOM = 540;

/** The newest entries that fit on the page. Older ones drop out as a whole. */
export function recentUpdates(updates = UPDATES) {
    let used = 0;
    const end = updates.findIndex(({ notes }) => (used += NOTE_HEADING + notes.length * NOTE_LINE) > NOTE_ROOM);
    return end === -1 ? updates : updates.slice(0, end);
}

export const changeNote = ({ title, notes }) => `${title}\n[list]\n${notes.map((n) => `[*]${n}`).join("\n")}\n[/list]\n`;
