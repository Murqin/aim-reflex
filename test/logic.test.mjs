import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { createStats, recordShot, settleShot, recordHit, recordKill, recordReaction, breakStreak, summarize, formatTime } from "../src/stats.js";
import { DEFAULTS, CHOICES, KNIVES, TOGGLES, TARGETS, BOTS, GRID_TARGETS, sanitize, applyButton, bestKey, feedback, limits, goalOf, goalTitle, movementText, targetText, isGrid, COSMETIC } from "../src/settings.js";
import { PLATFORM, BAYS, COVERS, COLUMNS, GATES, COURT, COVER, PLANTER, EDGE_PANELS, GATE_POSTS, GATE_POST_RADIUS, BREACH_GAP, WARNING_LINE, HULL, hullReach, rimGap } from "../src/layout.js";
import { BEHAVIORS, createBehavior } from "../src/behaviors.js";
import { isStuck, newTrack, walk } from "../src/motion.js";
import { layoutXml, accentCss } from "../tools/ui.mjs";
import { ACCENTS, ACCENT_CLASSES, accentClass, targetHex } from "../src/accent.js";
import { killPoints, applyPoints, penalizeEscape, chargeShot, refundShot } from "../src/score.js";
import { addRun, chart, CHART_BARS, CHART_STEPS, averageRuns } from "../src/history.js";
import { CAUSES, classifyMiss, explainMisses, addMisses } from "../src/misses.js";
import { isUnsteady, paceOf, topSpeed } from "../src/speed.js";
import { PLACES, WIDGETS, placeClasses, placeOf, placesCss, sanitizePlaces } from "../src/places.js";
import { STAGES, DRILLS, MIXED, stageOf, stageAt, stageTimeLeft } from "../src/warmup.js";
import { TINTS, HEX_KEYS, typeHex, showHex, hexFromChat, hexToColor } from "../src/tint.js";
import { CELLS, WEEKS, addPlay, calendar, dayNumber, describeDay, duration, firstDay, monthLabels, overview } from "../src/activity.js";
import { cellPosition, pickCell, findHit } from "../src/grid.js";
import { CODE, followCode } from "../src/secret.js";
import { bundle } from "../tools/bundle.mjs";
import { UPDATES, recentUpdates, changeNote } from "../src/updates.js";
import { buildMeshData } from "../tools/vmap/mesh.mjs";
import { box, prism, mat } from "../tools/vmap/shapes.mjs";
import { floorWithPit } from "../tools/vmap/pit.mjs";

test("a bullet that hits two bots counts as one accurate shot", () => {
    const s = createStats();
    recordShot(s, 10);
    recordHit(s);
    recordHit(s);
    recordShot(s, 11);
    assert.equal(summarize(s, 12).accuracy, 50);
});

test("clock starts with the first shot, streak expires and breaks", () => {
    const s = createStats();
    assert.equal(summarize(s, 500).elapsed, 0);
    recordShot(s, 100);
    recordKill(s, true, 101);
    recordKill(s, false, 103);
    assert.deepEqual([s.streak, summarize(s, 103).headshots, summarize(s, 103).elapsed], [2, 50, 3]);
    assert.equal(summarize(s, 107).streak, 0);
    recordKill(s, false, 108);
    breakStreak(s);
    assert.deepEqual([s.streak, s.bestStreak], [0, 2]);
});

test("reaction is the median and waits for the previous kill", () => {
    const s = createStats();
    assert.equal(summarize(s, 1).reaction, 0);
    recordReaction(s, 10, 10.3);
    recordKill(s, true, 11);
    recordReaction(s, 10.5, 11.2);
    recordReaction(s, 12, 12.4);
    recordReaction(s, 13, 13.02);
    recordReaction(s, 14, 19);
    assert.equal(summarize(s, 19).reaction, 300);
});

test("points reward precision, speed and streaks", () => {
    assert.equal(killPoints({ headshot: false, reaction: undefined, streak: 1 }), 100);
    assert.equal(killPoints({ headshot: true, reaction: 0.2, streak: 1 }), 200);
    assert.equal(killPoints({ headshot: false, reaction: 1.4, streak: 3 }), 120);
    assert.equal(killPoints({ headshot: true, reaction: 0.25, streak: 40 }), 400);
});

test("escapes and misses cost points, landed shots do not, and the score never goes negative", () => {
    const s = createStats();
    assert.equal(penalizeEscape(s) + 0, 0);
    chargeShot(s);
    refundShot(s);
    assert.equal(s.score, 0);
    applyPoints(s, 200);
    chargeShot(s);
    assert.equal(s.score, 197);
    refundShot(s);
    assert.equal(s.score, 200);
    assert.equal(penalizeEscape(s), -75);
    applyPoints(s, -90);
    assert.equal(penalizeEscape(s), -35);
    assert.equal(s.score, 0);
});

test("run history keeps the latest runs per setup", () => {
    const history = {}, run = (kpm) => ({ kills: 20, kpm, headshots: 50, accuracy: 40, reaction: 250 });
    assert.equal(addRun(history, "a", { ...run(30), kills: 3 }), false);
    for (let i = 1; i <= CHART_BARS + 3; i++) addRun(history, "a", run(i));
    assert.deepEqual([history.a.length, history.a.at(-1).kpm], [CHART_BARS, CHART_BARS + 3]);
    assert.equal(chart(history.a).at(-1), CHART_STEPS);
    assert.deepEqual(chart(undefined), Array(CHART_BARS).fill(0));
    assert.deepEqual([averageRuns(history.a).reaction, averageRuns(history.a).best, averageRuns(undefined).runs], [250, CHART_BARS + 3, 0]);
    for (let i = 0; i < 60; i++) addRun(history, `k${i}`, run(1));
    assert.equal(Object.keys(history).length, 40);
    assert.equal(history.a, undefined);
});

test("kpm is a per-minute rate", () => {
    const s = createStats();
    recordShot(s, 0);
    for (let i = 0; i < 20; i++) recordKill(s, false, i);
    assert.equal(summarize(s, 30).kpm, 40);
    assert.equal(formatTime(65.9), "1:05");
    assert.equal(formatTime(-1), "0:00");
});

test("unknown or corrupt saved settings fall back to defaults", () => {
    assert.deepEqual(sanitize({ weapon: "bfg", bots: 99, armor: "yes", speed: "fast" }), { ...DEFAULTS, bots: BOTS.max, speed: "fast" });
    assert.deepEqual(sanitize(undefined), DEFAULTS);
});

test("every button in the menu is understood by the script", () => {
    const ids = [...layoutXml().matchAll(/<Button id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length);
    const options = ids.filter((id) => !/^(menu|results|tab|hex|day|cell|pick|editor)_/.test(id));
    assert.equal(options.length, Object.values(CHOICES).flat().length + TOGGLES.length * 2 + (KNIVES.length > 1 ? KNIVES.length : 0) + TINTS.length + DRILLS.max + BOTS.max + GRID_TARGETS.max + 1 + 4);
    for (const id of options) assert.ok(applyButton(DEFAULTS, id), id);
    assert.equal(applyButton(DEFAULTS, "set__weapon__nope"), undefined);
});

test("a rushing bot warns before it reaches the player", () => {
    const bot = createBehavior(["rush"], { sector: "front", isRaised: () => true, isTaken: () => false });
    assert.equal(bot.step({ x: 0, y: WARNING_LINE + 5 }, 0).danger, 0);
    assert.equal(bot.step({ x: 0, y: WARNING_LINE - 40 }, 0).danger, 0.5);
    // Straight on and at a corner of its body, up to the very rim.
    const straight = PLATFORM.radius + HULL, diagonal = PLATFORM.radius * Math.SQRT1_2 + HULL;
    for (const [x, y] of [[0, straight], [diagonal, diagonal]]) {
        assert.ok(Math.abs(rimGap({ x, y })) < 0.001);
        assert.equal(bot.step({ x, y: y + 1 }, 0).breached, true);
        assert.equal(bot.step({ x, y: y + 20 }, 0).breached, undefined);
    }
});

test("every knife can be picked and none changes the difficulty", () => {
    for (const k of KNIVES) {
        const s = applyButton(DEFAULTS, `knife__${k.id}`);
        assert.equal(s.knife, k.id);
        assert.equal(bestKey(s), bestKey(DEFAULTS));
    }
    assert.equal(applyButton(DEFAULTS, "knife__spoon"), undefined);
});

test("personal bests are separated by difficulty", () => {
    assert.notEqual(bestKey(DEFAULTS), bestKey({ ...DEFAULTS, headshot: true }));
    assert.equal(bestKey(DEFAULTS), bestKey({ ...DEFAULTS, hud: "off" }));
    assert.notEqual(bestKey(DEFAULTS), bestKey({ ...DEFAULTS, platform: "flat" }));
    const keys = CHOICES.protection.map((o) => bestKey(applyButton(DEFAULTS, `set__protection__${o.id}`)));
    assert.equal(new Set(keys).size, keys.length);
});

const simulate = (movement, sector, raised, seconds, speed = 250) => {
    const b = createBehavior([movement], { sector, isRaised: () => raised, isTaken: () => false });
    const p = { x: b.spawn.x, y: b.spawn.y }, trail = [];
    let velocity = { x: 0, y: 0 };
    for (let now = 1; now < 1 + seconds; now += 1 / 64) {
        const g = b.step(p, now, false);
        if (g.breached) return { trail, breached: true };
        const dx = g.x - p.x, dy = g.y - p.y, d = Math.hypot(dx, dy) || 1, v = Math.min(speed, d * 9);
        velocity = walk(velocity, g.stop ? { x: 0, y: 0 } : { x: (dx / d) * v, y: (dy / d) * v }, 1 / 64);
        p.x += velocity.x / 64;
        p.y += velocity.y / 64;
        trail.push({ ...p });
    }
    return { trail, breached: false };
};
/** Name of the obstacle a bot with the given half-width would touch, if any. */
const obstacle = (p, margin) => {
    const inBox = (c, w, d) => Math.abs(p.x - c.x) < w / 2 + margin && Math.abs(p.y - c.y) < d / 2 + margin;
    if (COVERS.some((c) => (c.side % 2 ? inBox(c, COVER.depth, COVER.width) : inBox(c, COVER.width, COVER.depth)))) return "cover";
    if (COLUMNS.some((c) => inBox(c, 54, 54))) return "column";
    if (GATE_POSTS.some((c) => inBox(c, 2 * GATE_POST_RADIUS, 2 * GATE_POST_RADIUS))) return "gate post";
    const near = (v) => Math.abs(v) > PLANTER.inner - 26 - margin && Math.abs(v) < PLANTER.outer + margin;
    return near(p.x) && near(p.y) ? "planter" : undefined;
};
const assertClear = (trail, margin, movement) => {
    const hit = trail.find((p) => obstacle(p, margin));
    assert.ok(!hit, hit && `${movement} bot hits a ${obstacle(hit, margin)} at ${Math.round(hit.x)},${Math.round(hit.y)}`);
};

test("rushing bots reach the platform without running into raised covers", () => {
    for (let i = 0; i < 300; i++) {
        const { trail, breached } = simulate("rush", "full", true, 12);
        assert.ok(breached);
        assertClear(trail, 15, "rush");
        assert.ok(rimGap(trail.at(-1)) < BREACH_GAP + 5);
    }
});

test("strafing, crouching and peeking bots keep moving, stay in the court and clear of covers", () => {
    for (const movement of ["strafe", "peek", "crouch"])
        for (let i = 0; i < 150; i++) {
            const { trail, breached } = simulate(movement, "full", true, 14);
            assert.ok(!breached);
            assertClear(trail, 15, movement);
            const tail = trail.slice(-400), spread = Math.max(...tail.map((p) => Math.hypot(p.x - tail[0].x, p.y - tail[0].y)));
            assert.ok(spread > 15, `${movement} bot froze`);
        }
});

test("a crouching bot stays down long enough to be seen, however long the engine takes to let it", () => {
    for (let i = 0; i < 50; i++) {
        const b = createBehavior(["crouch"], { sector: "full", isRaised: () => true, isTaken: () => false }), p = { ...b.spawn };
        assert.ok(!b.step(p, 1, false).duck);
        const lengths = [];
        let askedAt, lowAt;
        for (let now = 1, delay = 0; now < 30; now += 1 / 64) {
            const isLow = askedAt !== undefined && now - askedAt >= delay, g = b.step(p, now, isLow);
            if (g.duck) assert.ok(g.inPlace);
            if (isLow && lowAt === undefined) lowAt = now;
            if (!g.stop) {
                const d = Math.hypot(g.x - p.x, g.y - p.y) || 1, v = Math.min(215, d * 9) / 64;
                p.x += ((g.x - p.x) / d) * v;
                p.y += ((g.y - p.y) / d) * v;
            }
            if (g.duck && askedAt === undefined) [askedAt, delay] = [now, Math.random() * 1.5];
            if (!g.duck && askedAt !== undefined) {
                lengths.push(now - lowAt);
                askedAt = lowAt = undefined;
            }
        }
        assert.ok(lengths.length > 3 && lengths.every((s) => s > 0.7 && s < 1.7), String(lengths));
    }
});

test("the behaviour tree looks at the slot in which the script puts its signal to crouch", () => {
    const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8"), tree = read("addon/game/scripts/ai/aim_reflex.kv3");
    const [, slot] = tree.match(/slot = "(\w+)"/), [, path] = read("src/main.js").match(/"mp_bot_ai_bt", "([^"]+)"/);
    assert.ok(fs.existsSync(new URL(`../addon/game/${path}`, import.meta.url)));
    assert.match(read("src/bots.js"), new RegExp(`FindWeaponBySlot\\(CSGearSlot\\.${slot}\\)`));
    assert.ok(tree.indexOf("action_standup") > tree.indexOf("condition_is_inv_slot_empty") && tree.indexOf("action_crouch") > tree.indexOf("action_standup"));
});

test("a bot that dodges on the spot is not stuck, one that stands against a wall is", () => {
    for (const movement of ["crouch", "strafe", "peek"])
        for (let i = 0; i < 60; i++) {
            // As slow as it gets: the lowest speed, crouched all the time.
            const b = createBehavior([movement], { sector: "full", isRaised: () => true, isTaken: () => false }), p = { ...b.spawn }, track = newTrack(p, 0);
            let velocity = { x: 0, y: 0 };
            for (let now = 0; now < 40; now += 1 / 64) {
                const g = b.step(p, now, true), dx = g.x - p.x, dy = g.y - p.y, d = Math.hypot(dx, dy) || 1, v = Math.min(51, d * 9);
                velocity = walk(velocity, g.stop ? { x: 0, y: 0 } : { x: (dx / d) * v, y: (dy / d) * v }, 1 / 64);
                p.x += velocity.x / 64;
                p.y += velocity.y / 64;
                assert.ok(!isStuck(track, p, g.stop === true, now), `${movement} bot at ${Math.round(p.x)},${Math.round(p.y)}`);
            }
        }
    const wall = { x: 5, y: 5 }, track = newTrack(wall, 0);
    assert.deepEqual([1, 1.9, 2.1].map((now) => isStuck(track, wall, false, now)), [false, false, true]);
    assert.equal(isStuck(track, wall, true, 9), false);
});

test("bots gain and lose speed like a player", () => {
    const time = (from, wanted, isDone) => {
        let v = { x: from, y: 0 }, ticks = 0;
        while (!isDone(v.x) && ticks < 200) [v, ticks] = [walk(v, { x: wanted, y: 0 }, 1 / 64), ticks + 1];
        return ticks / 64;
    };
    const toFull = time(0, 215, (x) => x > 204), toStop = time(215, 0, (x) => x < 1), back = time(-215, 215, (x) => x > 204);
    assert.ok(toFull > 0.2 && toFull < 0.4 && toStop < 0.13 && back > 0.3 && back < 0.5, [toFull, toStop, back].join(" "));
    let v = { x: 0, y: 0 };
    for (let i = 0; i < 300; i++) v = walk(v, { x: 90, y: -120 }, 1 / 64);
    assert.ok(Math.abs(v.x - 90) < 0.01 && Math.abs(v.y + 120) < 0.01);
});

test("still bots stand anywhere on free floor, in sight of the player and apart from each other", () => {
    const quarters = new Set(), reach = { near: 0, far: 0 };
    const isHidden = (p, margin) => Array.from({ length: 200 }, (_, i) => ({ x: (p.x * i) / 200, y: (p.y * i) / 200 })).some((q) => obstacle(q, margin));
    for (let run = 0; run < 200; run++) {
        const spots = [], isTaken = (s) => spots.some((t) => Math.hypot(t.x - s.x, t.y - s.y) < 90);
        for (let i = 0; i < BOTS.max; i++) {
            const { spawn, step } = createBehavior(["still"], { sector: "full", isRaised: () => true, isTaken });
            assert.ok(!isTaken(spawn) && !obstacle(spawn, HULL) && rimGap(spawn) > 60 && Math.max(Math.abs(spawn.x), Math.abs(spawn.y)) < COURT - HULL);
            assert.ok(!isHidden(spawn, HULL - 1), `hidden at ${Math.round(spawn.x)},${Math.round(spawn.y)}`);
            if (Math.hypot(spawn.x, spawn.y) < 400) reach.near++;
            if (Math.max(Math.abs(spawn.x), Math.abs(spawn.y)) > 700) reach.far++;
            assert.deepEqual(step(spawn, 5), { stop: true });
            spots.push(spawn);
            quarters.add(Math.floor((Math.atan2(spawn.y, spawn.x) + Math.PI) / (Math.PI / 2)));
        }
    }
    assert.ok([0, 1, 2, 3].every((q) => quarters.has(q)));
    assert.ok(reach.near > 100 && reach.far > 100, JSON.stringify(reach));
    // Without raised covers their shadow is free as well, but not the plates they come out of.
    for (let i = 0; i < 500; i++) assert.ok(!obstacle(createBehavior(["still"], { sector: "front", isRaised: () => false, isTaken: () => false }).spawn, HULL));
});

test("a gun is steady up to a third of its own speed, which includes crouching but not walking", () => {
    const pace = (weapon, speed, more = {}) => paceOf({ speed, top: topSpeed(CHOICES.weapon.find((w) => w.id === weapon), more.isScoped), isAirborne: false, ...more });
    assert.ok(CHOICES.weapon.every((w) => w.speed >= 200 && w.speed <= 240));
    for (const { id, speed } of CHOICES.weapon) assert.deepEqual([0, 0.34, 0.4, 0.52, 0.6, 1].map((share) => pace(id, speed * share)), ["Steady", "Steady", "Drifting", "Drifting", "Running", "Running"], id);
    assert.deepEqual([pace("awp", 60), pace("awp", 60, { isScoped: true }), pace("ssg08", 60, { isScoped: true })], ["Steady", "Running", "Steady"]);
    assert.equal(pace("ak47", 0, { isAirborne: true }), "Running");
    assert.deepEqual([70, 90].map((speed) => isUnsteady({ speed, top: 215, isAirborne: false })), [false, true]);
});

test("panels can be moved to every place, anything else stays where the style sheet puts it", () => {
    const xml = layoutXml(), css = placesCss();
    assert.deepEqual([placeOf("cell__0__0"), placeOf("cell__20__12"), placeOf("cell__21__0"), placeOf("cell__1"), placeOf("set__hud__off")], [[0, 0], [20, 12], undefined, undefined, undefined]);
    for (const { id } of WIDGETS) for (const part of [`id="${id}"`, `id="frame_${id}"`, `id="pick__${id}"`]) assert.equal(xml.split(part).length, 2, part);
    assert.equal([...xml.matchAll(/id="(cell__\d+__\d+)"/g)].filter(([, id]) => placeOf(id)).length, PLACES.columns * PLACES.rows);
    // The middle spans the whole screen, the outermost ones a single place at either edge.
    assert.match(css, /\.Column_10 \{ width: 100\.000%; horizontal-align: left; \}/);
    assert.match(css, /\.Column_20 \{ width: 4\.762%; horizontal-align: right; \}/);
    assert.match(css, /\.Line_0 \{ height: 7\.692%; vertical-align: top; \}/);
    // What does not fit around its place goes to the edge, and only then.
    assert.deepEqual([["gauge", [10, 7]], ["stats", [10, 1]], ["stats", [2, 0]], ["stats", [19, 6]], ["keys", [20, 12]]].map(([id, place]) => placeClasses(id, place)), [["Column_10", "Line_7"], ["Column_10", "Line_1"], ["AtLeft", "Line_0"], ["AtRight", "Line_6"], ["AtRight", "AtBottom"]]);
    const style = css + fs.readFileSync(new URL("../addon/content/panorama/styles/custom_game/arena.css", import.meta.url), "utf8");
    for (const { id } of WIDGETS) for (let c = 0; c < PLACES.columns; c++) for (let r = 0; r < PLACES.rows; r++) for (const name of placeClasses(id, [c, r])) assert.ok(style.includes(`.${name} `), name);
    assert.deepEqual(sanitizePlaces({ stats: [3, 4], keys: [99, 0], points: "x", gauge: [1.5, 2], hack: [1, 1] }), { stats: [3, 4] });
    const moved = { ...DEFAULTS, places: { keys: [2, 9] } };
    assert.deepEqual([sanitize(JSON.parse(JSON.stringify(moved))), bestKey(moved), COSMETIC.includes("places")], [moved, bestKey(DEFAULTS), true]);
});

test("movements can be combined, the last one stays, and what was saved before keeps its records", () => {
    const press = (s, ...ids) => ids.reduce((now, id) => applyButton(now, `set__movement__${id}`), s);
    assert.deepEqual(press(DEFAULTS, "still", "rush").movement, ["strafe", "peek", "still"]);
    assert.deepEqual(press(DEFAULTS, "rush", "strafe", "peek").movement, ["peek"]);
    assert.deepEqual(DEFAULTS.movement, MIXED);
    assert.deepEqual(press(DEFAULTS, "rush", "rush"), DEFAULTS);
    assert.deepEqual(["mixed", "rush", "fly", [], ["still", "rush", "x"], 7, null].map((movement) => sanitize({ movement }).movement), [MIXED, ["rush"], MIXED, MIXED, ["rush", "still"], MIXED, MIXED]);
    assert.match(bestKey(press(DEFAULTS, "rush", "strafe")), /^free\/ak47\/peek\//);
    const keys = [DEFAULTS, press(DEFAULTS, "crouch"), press(DEFAULTS, "peek"), press(DEFAULTS, "peek", "crouch")].map(bestKey);
    assert.equal(new Set(keys).size, keys.length);
    assert.deepEqual([DEFAULTS, press(DEFAULTS, "peek"), press(DEFAULTS, "peek", "rush")].map(movementText), ["mixed", "rush + strafe", "strafe"]);
});

test("front sector never spawns bots behind the player", () => {
    for (const movement of Object.keys(BEHAVIORS))
        for (const raised of [true, false])
            for (let i = 0; i < 100; i++) assert.ok(simulate(movement, "front", raised, 0.1).trail[0].y > 40);
});

test("the 90 degree sector keeps every bot on the screen, also with all spots taken", () => {
    for (const movement of Object.keys(BEHAVIORS))
        for (const raised of [true, false])
            for (let i = 0; i < 100; i++) {
                const { trail } = simulate(movement, "quarter", raised, 6);
                const out = trail.find((p) => Math.hypot(p.x, p.y) > 230 && Math.abs(Math.atan2(p.x, p.y)) > (50 * Math.PI) / 180);
                assert.ok(!out, out && `${movement} bot at ${Math.round(out.x)},${Math.round(out.y)}`);
            }
    const crowded = createBehavior(["peek"], { sector: "quarter", isRaised: () => true, isTaken: () => true });
    assert.ok(crowded.spawn.y > Math.abs(crowded.spawn.x));
});

test("a shot fired while moving is blamed on the movement, unless a cover stopped it", () => {
    const eye = { x: 0, y: 0, z: 112 }, bot = { head: { x: 0, y: 500, z: 64 }, feet: { x: 0, y: 500, z: 0 }, velocity: { x: 200, y: 0, z: 0 } };
    const cause = (impact) => classifyMiss({ eye, impact, targets: [bot], headOnly: false, isMoving: true });
    assert.equal(cause({ x: -40, y: 1000, z: -12 }), "moving");
    assert.equal(cause({ x: 2, y: 400, z: 54 }), "cover");
    assert.equal(cause({ x: 600, y: 1000, z: -12 }), undefined);
    // Runs saved before this cause existed have one number less.
    assert.equal(addMisses([[6, 0, 2, 0, 0, 0], [0, 0, 0, 0, 0, 0, 3]]).at(-1), 3);
});

test("the player can take either side and the bots take the other one", () => {
    for (const { id, value, enemy } of CHOICES.team) {
        const other = CHOICES.team.find((t) => t.id === enemy);
        assert.ok(other.id !== id && other.enemy === id && value + other.value === 5);
    }
    // Neither the side nor the look changes the difficulty, so records are shared.
    assert.equal(bestKey(DEFAULTS), bestKey({ ...DEFAULTS, team: "t", look: "standard" }));
    assert.deepEqual([sanitize({}).team, sanitize({ team: "x" }).team, sanitize({ team: "t" }).team], ["ct", "ct", "t"]);
});

test("bots look like different official characters of their own side, and never like one that is not loaded", () => {
    const code = fs.readFileSync(new URL("../src/looks.js", import.meta.url), "utf8").replace(/^import .*$/m, "").replace(/^export /gm, "");
    const loaded = new Set(), released = [];
    const Instance = { Precache: ({ resources: [m] }) => ({ IsLoadedForAll: () => loaded.has(m), Release: () => released.push(m) }) };
    const { AGENTS, STANDARD, castAgents, nextLook } = new Function("Instance", `${code}; return { AGENTS, STANDARD, castAgents, nextLook };`)(Instance);
    assert.deepEqual([AGENTS.ct.length, AGENTS.t.length, new Set([...AGENTS.ct, ...AGENTS.t]).size], [35, 44, 79]);
    assert.ok(AGENTS.ct.includes(STANDARD.ct) && AGENTS.t.includes(STANDARD.t));
    castAgents("t", "agents", 10);
    assert.equal(nextLook("t"), STANDARD.t);
    for (const m of [...AGENTS.ct, ...AGENTS.t]) loaded.add(m);
    assert.equal(new Set(Array.from({ length: 10 }, () => nextLook("t"))).size, 10);
    for (let run = 0; run < 20; run++) castAgents("t", "agents", 10);
    assert.ok(released.length > 0);
    const seen = Array.from({ length: 10 }, () => nextLook("t"));
    assert.equal(new Set(seen).size, 10);
    castAgents("ct", "agents", 10);
    for (let i = 0; i < 40; i++) assert.ok(AGENTS.ct.includes(nextLook("ct")));
    castAgents("ct", "standard", 10);
    assert.equal(nextLook("ct"), STANDARD.ct);
});

test("layout has the full set of rotated points", () => {
    assert.deepEqual([BAYS.length, COVERS.length, COLUMNS.length, GATES.length], [20, 12, 24, 16]);
    assert.ok(COVERS.every((c) => Math.max(Math.abs(c.x), Math.abs(c.y)) < COURT));
});

test("meshes are closed, outward facing half-edge structures", () => {
    const m = mat("x", 64);
    for (const faces of [box([0, 0, 0], [10, 20, 30], m), prism(8, 50, 0, 10, m)]) {
        const a = buildMeshData(faces).attrs, next = a.edgeNextIndices.value;
        assert.ok(a.edgeFaceIndices.value.every((f) => f >= 0));
        assert.ok(next.every((n) => n >= 0 && n < next.length));
        const center = faces.flatMap((f) => f.points).reduce((s, p) => s.map((c, i) => c + p[i]), [0, 0, 0]).map((c) => c / faces.flatMap((f) => f.points).length);
        const normals = a.faceVertexData.attrs.streams.value.find((s) => s.attrs.semanticName.value === "normal").attrs.data.value;
        a.faceEdgeIndices.value.forEach((e, i) => {
            const p = faces[i].points[0], n = normals[e];
            assert.ok(n.reduce((s, c, k) => s + c * (p[k] - center[k]), 0) > 0);
        });
    }
});

test("bundle is one module with a single engine import", () => {
    const code = bundle(new URL("../src/main.js", import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/, ""));
    assert.equal(code.match(/^import /gm).length, 1);
    assert.ok(!/from "\.\//.test(code));
    // Parsing as a module catches syntax errors and duplicate declarations before the game does.
    assert.doesNotThrow(() => new Function(code.replace(/^import .*$/m, "")));
});

test("a miss is explained by where the bullet passed the bot", () => {
    const eye = { x: 0, y: 0, z: 112 };
    // Looking north, so east (+x) is to the right.
    const bot = (vx) => ({ head: { x: 0, y: 500, z: 64 }, feet: { x: 0, y: 500, z: 0 }, velocity: { x: vx, y: 0, z: 0 } });
    /** The wall hit by a bullet that passes the bot at this offset and height. */
    const through = (x, z, k = 2) => ({ x: x * k, y: 500 * k, z: eye.z + (z - eye.z) * k });
    const cause = (impact, vx, headOnly = false) => classifyMiss({ eye, impact, targets: [bot(vx)], headOnly });
    assert.equal(cause(through(-20, 50), 200), "behind");
    assert.equal(cause(through(20, 50), 200), "ahead");
    assert.equal(cause(through(20, 50), -200), "behind");
    assert.equal(cause(through(20, 50), 0), "beside");
    assert.equal(cause(through(3, 90), 200), "high");
    assert.equal(cause(through(3, -20, 0.9), 200), "low");
    assert.equal(cause(through(3, 40, 0.8), 200), "cover");
    assert.equal(cause(through(3, 40), 200, true), "low");
    assert.equal(cause(through(300, 50), 200), undefined);
    assert.equal(cause({ x: 0, y: -500, z: 60 }, 200), undefined);
    assert.equal(classifyMiss({ eye, impact: through(20, 50), targets: [], headOnly: false }), undefined);
    const other = { head: { x: 60, y: 500, z: 64 }, feet: { x: 60, y: 500, z: 0 }, velocity: { x: 200, y: 0, z: 0 } };
    assert.equal(classifyMiss({ eye, impact: through(45, 50), targets: [bot(200), other], headOnly: false }), "behind");
});

test("only bullets that hit nothing count as misses", () => {
    const s = createStats();
    recordShot(s, 1);
    s.missCause = "behind";
    recordHit(s, "head");
    recordShot(s, 2);
    s.missCause = "high";
    recordShot(s, 3);
    settleShot(s);
    settleShot(s);
    assert.deepEqual(s.misses, CAUSES.map((c) => (c.id === "high" ? 1 : 0)));
    assert.deepEqual(summarize(s, 4).zones, { head: 100, body: 0, limbs: 0 });
});

test("miss advice names the biggest cause and tolerates runs saved without misses", () => {
    const total = addMisses([undefined, [6, 0, 2, 0, 0, 0], [0, 0, 2, 0, 0, 0]]);
    assert.deepEqual([explainMisses(total).shares.behind, explainMisses(total).tip], [60, CAUSES[0].tip]);
    assert.notEqual(explainMisses(addMisses([])).tip, CAUSES[0].tip);
});

test("the warm-up plays every drill once and ignores the chosen movement", () => {
    assert.ok(STAGES.every((s) => s.movement.every((id) => BEHAVIORS[id])));
    assert.deepEqual([0, 119.9, 120].map((t) => stageAt(t, { drill: 30, drills: 4 })), [0, 3, 3]);
    assert.equal(stageTimeLeft(120, { drill: 30, drills: 4 }), 0);
    const warmup = { ...DEFAULTS, goal: "warmup" };
    assert.equal(bestKey(warmup), bestKey({ ...warmup, movement: ["rush"] }));
});

test("every accent the menu can ask for has its colours, and the default follows the arena", () => {
    const css = accentCss();
    for (const name of ACCENT_CLASSES) assert.ok(css.includes(`.${name} .Primary {`) || css.includes(`.${name} .Primary,`), name);
    for (const { id } of CHOICES.atmosphere) assert.ok(ACCENT_CLASSES.includes(accentClass({ ...DEFAULTS, atmosphere: id })));
    for (const { id } of ACCENTS) assert.ok(ACCENT_CLASSES.includes(accentClass({ ...DEFAULTS, accent: id })));
    assert.equal(accentClass({ ...DEFAULTS, accent: "pink" }), "Accent_pink");
    for (const { id } of CHOICES.atmosphere) assert.match(targetHex({ ...DEFAULTS, atmosphere: id }), /^[0-9a-f]{6}$/);
    assert.equal(targetHex({ ...DEFAULTS, accent: "pink" }), "ff9ccd");
});

test("zen is a switch above the goal: it silences everything, ends no run and gives all choices back", () => {
    const timed = { ...DEFAULTS, goal: "time", keys: "on" }, on = applyButton(timed, "zen");
    assert.deepEqual([on.zen, on.goal, limits(on), goalOf(on), goalTitle(on)], [true, "time", {}, "free", "Zen"]);
    assert.deepEqual(applyButton(on, "zen"), timed);
    assert.deepEqual([sanitize({ goal: "zen" }).zen, sanitize({ goal: "zen" }).goal, sanitize({ goal: "time" }).zen], [true, "free", false]);
    const zen = on;
    assert.deepEqual(feedback(zen), { hud: "off", points: "off", keys: "off", gauge: "off", reminder: "off", hitsound: "off", impacts: "off", isCalm: true });
    assert.equal(feedback(applyButton(zen, "zen")).keys, "on");
    for (const key of COSMETIC) if (CHOICES[key]) assert.equal(bestKey({ ...DEFAULTS, [key]: CHOICES[key].at(-1).id }), bestKey(DEFAULTS));
});

test("time, kills and drill length are adjustable within their limits", () => {
    const press = (s, ...ids) => ids.reduce((now, id) => applyButton(now, `target__${id}`), s);
    const time = { ...DEFAULTS, goal: "time" }, kills = { ...DEFAULTS, goal: "kills" }, warmup = { ...DEFAULTS, goal: "warmup" };
    assert.deepEqual(limits(press(time, "muchmore", "less")), { seconds: 69 });
    assert.deepEqual(limits(press(kills, "muchless", "more")), { kills: 91 });
    assert.deepEqual(limits(press(warmup, "less")), { seconds: 44 * 4 });
    assert.deepEqual(limits(press(DEFAULTS, "more")), {});
    assert.equal(press(time, ...Array(60).fill("muchmore")).seconds, TARGETS.time.max);
    assert.equal(sanitize({ seconds: 5000, kills: -3, drill: "x" }).seconds, TARGETS.time.max);
    assert.equal(sanitize({ kills: -3 }).kills, TARGETS.kills.min);
});

test("records depend on the target of the goal, and those set before it was adjustable stay valid", () => {
    const time = { ...DEFAULTS, goal: "time" };
    assert.equal(bestKey(time), "time/ak47/mixed/normal/front/static/6/armor/any/reload");
    assert.notEqual(bestKey(time), bestKey({ ...time, seconds: 90 }));
    assert.equal(bestKey(time), bestKey({ ...time, kills: 50 }));
});

test("a hex code can be typed, corrected, pasted into the chat and survives saving", () => {
    const type = (from, keys) => keys.reduce(typeHex, from);
    assert.equal(type("8E939A", [..."5C80A8"]), "5C80A8");
    assert.equal(showHex(type("8E939A", ["5", "C", "F", "back"])), "#5C____");
    assert.equal(type("8E939A", ["back", "B"]), "8E939B");
    assert.deepEqual(["#5c80a8", " #5C80A8 ", "decade", "#12345", "hi #5c80a8"].map(hexFromChat), ["5C80A8", "5C80A8", undefined, undefined, undefined]);
    assert.deepEqual(hexToColor("5C80A8"), { r: 92, g: 128, b: 168 });
    assert.equal(sanitize({ tint: "5C80A8" }).tint, "5C80A8");
    assert.equal(sanitize({ tint: "grey" }).tint, DEFAULTS.tint);
    for (const k of [...HEX_KEYS, "back"]) assert.ok(layoutXml().includes(`id="hex__${k}"`));
});

test("menu swatches show the colour they set", () => {
    const css = fs.readFileSync(new URL("../addon/content/panorama/styles/custom_game/arena.css", import.meta.url), "utf8");
    for (const t of TINTS) assert.ok(css.includes(`.Tint_${t.id} { background-color: #${t.hex.toLowerCase()}; }`), t.id);
});

test("times from one minute on are shown as minutes and seconds", () => {
    const time = (seconds) => targetText({ ...DEFAULTS, goal: "time", seconds });
    assert.deepEqual([45, 59, 60, 75, 90, 330, 600].map(time), ["45 s", "59 s", "1:00", "1:15", "1:30", "5:30", "10:00"]);
    assert.equal(targetText({ ...DEFAULTS, goal: "warmup", drill: 65 }), "1:05");
    assert.equal(targetText({ ...DEFAULTS, goal: "kills", kills: 90 }), "90");
    assert.equal(targetText(DEFAULTS), "-");
    assert.deepEqual([45, 90].map((seconds) => goalTitle({ ...DEFAULTS, goal: "time", seconds })), ["45 second sprint", "1:30 sprint"]);
});

test("the calendar ends with the current week and starts on a Monday", () => {
    // Tuesday, 22 December 2026
    const today = Date.UTC(2026, 11, 22) / 86400000;
    assert.equal(new Date(firstDay(today) * 86400000).getUTCDay(), 1);
    const cells = calendar({ [today]: [60, 1], [today - 1]: [45 * 60, 9], [today - 7]: [600, 3] }, today);
    assert.equal(cells.length, CELLS);
    assert.deepEqual(cells.slice(-7), [4, 1, -1, -1, -1, -1, -1]);
    assert.equal(cells.at(-13), 2);
    const months = monthLabels(today);
    assert.equal(months.length, WEEKS);
    assert.deepEqual(months.filter(Boolean).slice(-3), ["Oct", "Nov", "Dec"]);
    assert.equal(describeDay({ [today]: [3900, 120] }, today), "Tue, 22 Dec 2026: 1 h 5 min, 120 kills");
    assert.equal(describeDay({}, today), "Tue, 22 Dec 2026: no training");
});

test("a day changes at the local midnight of the player", () => {
    const at = (iso, offset) => dayNumber({ getTime: () => Date.parse(iso), getTimezoneOffset: () => offset });
    assert.equal(at("2026-12-22T20:59:00Z", -180) + 1, at("2026-12-22T21:01:00Z", -180));
    assert.equal(at("2026-12-22T04:00:00Z", 300), at("2026-12-21T12:00:00Z", 300));
});

test("play adds up per day, old days are dropped and streaks survive until tomorrow", () => {
    const days = {}, today = 20809;
    addPlay(days, today - 400, 100, 5);
    for (const back of [9, 8, 7, 2, 1]) addPlay(days, today - back, 1800, 10);
    addPlay(days, today - 1, 60, 2);
    assert.deepEqual(days[today - 1], [1860, 12]);
    assert.deepEqual(overview(days, today), { active: 5, time: "2 h 31 min", frags: 52, current: 2, longest: 3 });
    assert.equal(overview(days, today + 1).current, 0);
    assert.deepEqual(overview({}, today), { active: 0, time: "0 min", frags: 0, current: 0, longest: 0 });
    assert.deepEqual([0, 30, 60].map(duration), ["0 min", "<1 min", "1 min"]);
});

test("the number of warm-up drills is adjustable and the order starts over after the last kind", () => {
    const warmup = { ...DEFAULTS, goal: "warmup" }, six = applyButton(warmup, "drills__6");
    assert.deepEqual(limits(six), { seconds: 6 * DEFAULTS.drill });
    assert.deepEqual([4, 5].map((i) => stageOf(i).movement), [STAGES[0].movement, STAGES[1].movement]);
    assert.equal(stageAt(10000, six), 5);
    assert.equal(limits(applyButton(warmup, "drills__1")).seconds, DEFAULTS.drill);
    assert.deepEqual([0, 99, "x"].map((drills) => sanitize({ drills }).drills), [DRILLS.min, DRILLS.max, DEFAULTS.drills]);
    // Records from when there were always four drills stay valid.
    assert.ok(!bestKey(warmup).includes("drills4"));
    assert.notEqual(bestKey(six), bestKey(warmup));
    assert.equal(bestKey({ ...DEFAULTS, drills: 6 }), bestKey(DEFAULTS));
});

test("shooting the cover of a hidden bot counts, a bot nobody can see is never missed any other way", () => {
    const eye = { x: 0, y: 0, z: 112 };
    const hidden = { head: { x: 0, y: 600, z: 64 }, feet: { x: 0, y: 600, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, isHidden: true };
    const visible = { head: { x: 80, y: 500, z: 64 }, feet: { x: 80, y: 500, z: 0 }, velocity: { x: 200, y: 0, z: 0 }, isHidden: false };
    const cover = { x: 0, y: 540, z: eye.z + ((40 - eye.z) * 540) / 600 };
    assert.equal(classifyMiss({ eye, impact: cover, targets: [hidden], headOnly: false }), "cover");
    assert.equal(classifyMiss({ eye, impact: { ...cover, x: 60 }, targets: [hidden], headOnly: false }), undefined);
    assert.equal(classifyMiss({ eye, impact: cover, targets: [hidden, visible], headOnly: false }), "behind");
});

test("averages count runs without a single headshot or hit", () => {
    const run = (headshots, reaction) => ({ kpm: 30, headshots, accuracy: 50, reaction });
    const average = averageRuns([run(100, 300), run(0, 0)]);
    assert.deepEqual([average.headshots, average.reaction], [50, 300]);
});

test("a warm-up drill cannot lose points earned in the drill before it", () => {
    const s = createStats();
    applyPoints(s, 150);
    s.floor = s.score;
    assert.equal(penalizeEscape(s) + 0, 0);
    applyPoints(s, 100);
    assert.equal(penalizeEscape(s), -75);
    assert.equal(s.score, 175);
});

test("days that left the calendar are not part of its totals", () => {
    const today = 20809;
    assert.equal(overview({ [today - 500]: [3600, 40], [today]: [60, 2] }, today).frags, 2);
});

test("an unknown step button is not an option", () => {
    assert.equal(applyButton({ ...DEFAULTS, goal: "time" }, "target__huge"), undefined);
});

test("the floor closes around the shaft of the platform without gaps or overlaps", () => {
    const area = (points) => Math.abs(points.reduce((sum, [x, y], i) => { const [nx, ny] = points[(i + 1) % points.length]; return sum + x * ny - nx * y; }, 0)) / 2;
    const top = floorWithPit(944, mat("floor"), mat("wall")).flat().filter((f) => f.points.every((p) => p[2] === 0));
    const hole = 8 * Math.tan(Math.PI / 8) * (PLATFORM.radius + 2) ** 2;
    assert.ok(Math.abs(top.reduce((sum, f) => sum + area(f.points), 0) - (1888 ** 2 - hole)) < 1);
});

test("the secret code opens only when it is entered in order, also after a false start or with two keys in one tick", () => {
    const enter = (...ticks) => ticks.reduce((progress, keys) => followCode(progress, [keys].flat()), 0);
    assert.equal(enter(...CODE), CODE.length);
    assert.equal(enter("FORWARD", ...CODE), CODE.length);
    assert.equal(enter("LEFT", "RIGHT", [], ...CODE.slice(0, 4), [], ...CODE.slice(4)), CODE.length);
    assert.equal(enter("FORWARD", "FORWARD", "BACK", "BACK", ["RIGHT", "LEFT"], "LEFT", "RIGHT", "ATTACK2", "ATTACK"), CODE.length);
    assert.equal(enter(...CODE.slice(0, 5), "LEFT", ...CODE.slice(5)), 0);
    assert.equal(enter(...CODE.slice(0, 4), "FORWARD"), 1);
});

test("a target is hit wherever the bullet passes through its ball, and it moves to a free cell", () => {
    const eye = { x: 20, y: -30, z: 112 };
    for (const { value: side } of CHOICES.grid) {
        const centers = Array.from({ length: side * side }, (_, i) => cellPosition(i, side)), radius = Math.max(...CHOICES.ball.map((b) => b.value));
        assert.ok(centers.every((c) => c.z - radius > 0));
        assert.ok(Math.hypot(centers[1].x - centers[0].x) > radius * 2, "balls overlap");
        centers.forEach((c, i) => {
            const wall = (dx) => ({ x: eye.x + (c.x + dx - eye.x) * 2, y: eye.y + (c.y - eye.y) * 2, z: eye.z + (c.z - eye.z) * 2 });
            assert.equal(findHit({ eye, impact: wall(0), centers, radius: 8 }), i);
            assert.equal(findHit({ eye, impact: wall(7), centers, radius: 8 }), i);
            assert.equal(findHit({ eye, impact: wall(12), centers, radius: 8 }), -1);
        });
        const behind = { x: eye.x, y: -900, z: eye.z };
        assert.equal(findHit({ eye, impact: behind, centers, radius }), -1);
        assert.equal(findHit({ eye, impact: { ...eye, y: 100 }, centers, radius: 60 }), -1);
    }
    for (let i = 0; i < 50; i++) assert.ok(![0, 1, 2, 3, 4, 5].includes(pickCell([0, 1, 2, 3, 4, 5], 3)));
});

test("the grid is a goal with its own time and records, and Zen only takes its end away", () => {
    const grid = { ...DEFAULTS, goal: "grid" }, press = (id) => applyButton(grid, id);
    assert.deepEqual([isGrid(grid), limits(grid), targetText(grid), goalTitle(grid)], [true, { seconds: 60 }, "1:00", "Gridshot"]);
    assert.deepEqual([isGrid(press("zen")), limits(press("zen"))], [true, {}]);
    assert.deepEqual(limits(press("target__muchless")), { seconds: 50 });
    assert.equal(press("target__muchless").seconds, DEFAULTS.seconds);
    for (const id of ["targets__5", "set__grid__g5", "set__ball__small", "target__more", "set__weapon__awp"]) assert.notEqual(bestKey(press(id)), bestKey(grid), id);
    for (const id of ["bots__9", "set__movement__rush", "set__covers__off", "rule__armor__off"]) assert.equal(bestKey(press(id)), bestKey(grid), id);
    assert.equal(sanitize({ gridTargets: 99 }).gridTargets, GRID_TARGETS.max);
    assert.ok(!/gridshot|set__goal__grid/i.test(layoutXml()), "the menu gives the easter egg away");
    assert.equal(applyButton(DEFAULTS, "set__goal__grid"), undefined);
    assert.ok(isGrid(press("bots__9")) && !isGrid(press("set__goal__time")));
    assert.deepEqual(sanitize(grid), grid);
});

test("the menu shows the newest updates that fit, and none of them gives the easter egg away", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ title: String(i), notes: ["a", "b", "c"] }));
    assert.deepEqual(recentUpdates(many).map((u) => u.title), ["0", "1", "2", "3"].slice(0, recentUpdates(many).length));
    assert.ok(recentUpdates(many).length < 5);
    for (const { title, date, notes } of UPDATES) for (const text of [title, date, ...notes]) assert.ok(text.length <= 100 && !/["<>&{}]|grid ?shot|konami|secret|hidden|easter/i.test(text), text);
    assert.ok(changeNote(many[0]).includes("[*]a\n"));
    assert.ok(layoutXml(many.slice(0, 1)).includes('id="tab__updates"') && layoutXml(many.slice(0, 1)).includes('id="page_updates"'));
    assert.ok(!layoutXml([]).includes("updates"), "an empty page is not offered");
});

test("a body meets every side of the platform with the part that is closest to it", () => {
    const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => [x * HULL, y * HULL]);
    for (const side of EDGE_PANELS) assert.ok(Math.abs(hullReach(side) - Math.max(...corners.map(([x, y]) => x * side.nx + y * side.ny))) < 1e-9);
});

test("an emptied colour code stays empty and the next digit starts a new one", () => {
    let typed = DEFAULTS.tint;
    for (let i = 0; i < 9; i++) typed = typeHex(typed, "back");
    assert.equal(typed, "");
    assert.equal(typeHex(typed, "A"), "A");
});
