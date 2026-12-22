import test from "node:test";
import assert from "node:assert/strict";
import { createStats, recordShot, recordHit, recordKill, recordReaction, breakStreak, summarize, formatTime } from "../src/stats.js";
import { DEFAULTS, CHOICES, KNIVES, TOGGLES, BOTS, sanitize, applyButton, bestKey } from "../src/settings.js";
import { BAYS, COVERS, COLUMNS, GATES, COURT, COVER, PLANTER, BREACH_RADIUS, WARNING_LINE } from "../src/layout.js";
import { BEHAVIORS, createBehavior } from "../src/behaviors.js";
import { layoutXml } from "../tools/ui.mjs";
import { killPoints, applyPoints, penalizeEscape, chargeShot, refundShot } from "../src/score.js";
import { addRun, chart, describeRuns, CHART_BARS, CHART_STEPS } from "../src/history.js";
import { bundle } from "../tools/bundle.mjs";
import { buildMeshData } from "../tools/vmap/mesh.mjs";
import { box, prism, mat } from "../tools/vmap/shapes.mjs";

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
    assert.match(describeRuns(history.a), /250 ms/);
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
    const options = ids.filter((id) => !/^(menu|results)_/.test(id));
    assert.equal(options.length, Object.values(CHOICES).flat().length + TOGGLES.length + 4);
    for (const id of options) assert.ok(applyButton(DEFAULTS, id), id);
    assert.equal(applyButton(DEFAULTS, "set__weapon__nope"), undefined);
});

test("a rushing bot warns before it reaches the player", () => {
    const bot = createBehavior("rush", { sector: "front", isRaised: () => true, isTaken: () => false });
    assert.equal(bot.step({ x: 0, y: WARNING_LINE + 5 }, 0).danger, 0);
    assert.equal(bot.step({ x: 0, y: WARNING_LINE - 40 }, 0).danger, 0.5);
    assert.equal(bot.step({ x: 0, y: BREACH_RADIUS - 1 }, 0).breached, true);
});

test("the knife stepper walks through every knife and wraps around", () => {
    const seen = new Set();
    let s = DEFAULTS;
    for (const _ of KNIVES) seen.add((s = applyButton(s, "knife__next")).knife);
    assert.equal(seen.size, KNIVES.length);
    assert.equal(s.knife, DEFAULTS.knife);
    assert.equal(applyButton(DEFAULTS, "knife__previous").knife, KNIVES.at(-1).id);
    assert.equal(bestKey(DEFAULTS), bestKey({ ...DEFAULTS, knife: "karambit" }));
});

test("personal bests are separated by difficulty", () => {
    assert.notEqual(bestKey(DEFAULTS), bestKey({ ...DEFAULTS, headshot: true }));
    assert.equal(bestKey(DEFAULTS), bestKey({ ...DEFAULTS, hud: "off" }));
    assert.notEqual(bestKey(DEFAULTS), bestKey({ ...DEFAULTS, platform: "flat" }));
});

const simulate = (movement, sector, raised, seconds) => {
    const b = createBehavior(movement, { sector, isRaised: () => raised, isTaken: () => false });
    const p = { x: b.spawn.x, y: b.spawn.y }, trail = [];
    for (let now = 1; now < 1 + seconds; now += 1 / 64) {
        const g = b.step(p, now);
        if (g.breached) return { trail, breached: true };
        if (!g.stop) {
            const dx = g.x - p.x, dy = g.y - p.y, d = Math.hypot(dx, dy) || 1, v = Math.min(215, d * 9) / 64;
            p.x += (dx / d) * v;
            p.y += (dy / d) * v;
        }
        trail.push({ ...p });
    }
    return { trail, breached: false };
};
/** Name of the obstacle a bot with the given half-width would touch, if any. */
const obstacle = (p, margin) => {
    const inBox = (c, w, d) => Math.abs(p.x - c.x) < w / 2 + margin && Math.abs(p.y - c.y) < d / 2 + margin;
    if (COVERS.some((c) => (c.side % 2 ? inBox(c, COVER.depth, COVER.width) : inBox(c, COVER.width, COVER.depth)))) return "cover";
    if (COLUMNS.some((c) => inBox(c, 54, 54))) return "column";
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
        assert.ok(Math.hypot(trail.at(-1).x, trail.at(-1).y) < BREACH_RADIUS + 5);
    }
});

test("strafing and peeking bots keep moving, stay in the court and clear of covers", () => {
    for (const movement of ["strafe", "peek"])
        for (let i = 0; i < 150; i++) {
            const { trail, breached } = simulate(movement, "full", true, 14);
            assert.ok(!breached);
            assertClear(trail, 15, movement);
            const tail = trail.slice(-400), spread = Math.max(...tail.map((p) => Math.hypot(p.x - tail[0].x, p.y - tail[0].y)));
            assert.ok(spread > 15, `${movement} bot froze`);
        }
});

test("front sector never spawns bots behind the player", () => {
    for (const movement of Object.keys(BEHAVIORS))
        for (const raised of [true, false])
            for (let i = 0; i < 100; i++) assert.ok(simulate(movement, "front", raised, 0.1).trail[0].y > 40);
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
