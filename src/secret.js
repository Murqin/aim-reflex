/** The Konami code. A pawn has no A and B button, so strafing and the two mouse buttons stand in for them. Entries are names of CSInputs. */
export const CODE = ["FORWARD", "FORWARD", "BACK", "BACK", "LEFT", "RIGHT", "LEFT", "RIGHT", "ATTACK2", "ATTACK"];
export const CODE_KEYS = [...new Set(CODE)];

/** How many keys of the code are entered after this tick. `pressed` has no order, so within one tick the expected key comes first. */
export function followCode(progress, pressed) {
    const left = [...pressed];
    while (left.length && progress < CODE.length) {
        const [key] = left.splice(Math.max(0, left.indexOf(CODE[progress])), 1);
        if (key === CODE[progress]) progress++;
        // A third press forward still leaves the two that the code starts with.
        else progress = key !== CODE[0] ? 0 : progress === 2 ? 2 : 1;
    }
    return progress;
}
