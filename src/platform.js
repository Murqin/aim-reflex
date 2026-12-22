import { Entities } from "cs_script/point_script";
import { PLATFORM } from "./layout.js";

const TRAVEL_TIME = 0.5;

/** Undefined until the first command: after a script reload the platform may be in either position. */
let isFlat, settledAt = 0;

export function setPlatform(mode, now) {
    const flat = mode === "flat";
    if (flat === isFlat) return;
    isFlat = flat;
    settledAt = now + TRAVEL_TIME;
    Entities.FireInput({ name: "platform", input: flat ? "Open" : "Close" });
}

/** Height that is safe to stand on. While the platform travels this stays at the top, so nobody is placed inside it. */
export const standingHeight = (now) => (isFlat && now >= settledAt ? 0 : PLATFORM.height);
/** The lowest a player can legitimately be right now. */
export const lowestHeight = (now) => (isFlat || now < settledAt ? 0 : PLATFORM.height);
