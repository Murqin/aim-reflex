import { Entities } from "cs_script/point_script";
import { PLATFORM } from "./layout.js";

/** Long enough for the whole way from the top to the bottom of the pit. */
const TRAVEL_TIME = 0.8;
const TRAVEL = PLATFORM.height + PLATFORM.pit;
/** `height` is where the player stands, `position` how far along its way the mover is. */
const STOPS = {
    raised: { height: PLATFORM.height, position: 0 },
    flat: { height: 0, position: (PLATFORM.height - PLATFORM.lip) / TRAVEL },
    pit: { height: -PLATFORM.pit, position: 1 },
};

/** Undefined until the first command: after a script reload the platform may be anywhere. */
let current, previous, settledAt = 0;

export function setPlatform(mode, now) {
    const next = STOPS[mode];
    if (next === current) return;
    previous = current;
    current = next;
    settledAt = now + TRAVEL_TIME;
    Entities.FireInput({ name: "platform", input: "SetPosition", value: String(next.position) });
}

const heights = (now) => (now >= settledAt && current ? [current.height] : [current?.height ?? PLATFORM.height, previous?.height ?? PLATFORM.height]);
/** Height that is safe to stand on. While the platform travels this is the higher end, so nobody is placed inside it. */
export const standingHeight = (now) => Math.max(...heights(now));
/** The lowest a player can legitimately be right now. */
export const lowestHeight = (now) => Math.min(...heights(now));
