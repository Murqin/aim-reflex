// Plays the map through the game console the way a person would: picks a visible bot, moves the crosshair to its head,
// taps once and lets the recoil settle. Then checks what the script reports.
// usage: playtest.mjs [--shots <prefix>] [seconds] [menu button id]...
// With --shots it saves <prefix>_kill, _escape, _mid and _end screenshots.
// The console serves one client at a time, so screenshots have to be requested from here.
import net from "node:net";
import { collectScreenshot, discardScreenshots } from "./screenshot.mjs";

const args = process.argv.slice(2);
const prefix = args[0] === "--shots" ? args.splice(0, 2)[1] : undefined;
const [seconds = "15", ...buttons] = args;
const socket = net.connect(29000, "127.0.0.1");
socket.on("error", (e) => {
    console.error(`Cannot reach the game console: ${e.message}`);
    process.exit(1);
});
let buffer = "";
const log = [];
socket.on("data", (d) => {
    buffer = (buffer + d.toString("latin1")).slice(-200000);
    log.push(d.toString("latin1"));
});
const send = (command) => {
    const body = Buffer.from(command + "\0"), head = Buffer.alloc(12);
    head.write("CMND", 0, "latin1");
    head.writeUInt32BE(0x00d40000, 4);
    head.writeUInt16BE(body.length + 12, 8);
    socket.write(Buffer.concat([head, body]));
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function status() {
    buffer = "";
    send("arena_status");
    for (let i = 0; i < 100; i++) {
        await sleep(5);
        const m = buffer.match(/\[arena\] (\{.*?"bots":\[.*?\]\})/);
        if (m) return JSON.parse(m[1]);
    }
    throw new Error("The map script did not answer arena_status.");
}

await sleep(800);
log.length = 0;
send("arena_sandbox 1");
for (const b of buttons) send(`arena_click ${b}`);
send("arena_click start");
await sleep(900);

const visited = new Set(), heights = [], taken = new Set();
let samples = 0, moved = 0, last, before, picture;
const begin = Date.now(), end = begin + Number(seconds) * 1000;

async function capture(name) {
    if (!prefix || taken.has(name)) return;
    taken.add(name);
    await picture;
    discardScreenshots();
    send("screenshot");
    picture = collectScreenshot(`${prefix}_${name}.png`, 1);
}

/** Reads the game and keeps the statistics about the bots up to date. */
async function look() {
    const s = await status(), at = Date.now();
    for (const [x, y, z] of s.bots) {
        visited.add(`${Math.round(x / 40)},${Math.round(y / 40)}`);
        heights.push(z);
    }
    if (last) {
        samples++;
        if (s.bots.some((b, i) => last.bots[i] && Math.hypot(b[0] - last.bots[i][0], b[1] - last.bots[i][1]) > 1)) moved++;
        if (s.stats.kills > last.stats.kills) await capture("kill");
        else if (s.stats.escapes > last.stats.escapes) await capture("escape");
    }
    if (at - begin > Number(seconds) * 500) await capture("mid");
    before = last;
    last = { ...s, at };
    return last;
}

/** Yaw and pitch towards a bot, led by the little it moves until the shot is processed. */
function aimAt(slot, lead) {
    const now = last.sighted.find((t) => t[0] === slot), then = before?.sighted.find((t) => t[0] === slot);
    if (!now) return undefined;
    const dt = then ? (last.at - before.at) / 1000 : 0, move = (k) => now[k] + (dt ? ((now[k] - then[k]) / dt) * lead : 0);
    const dx = move(1) - last.eye.x, dy = move(2) - last.eye.y, dz = move(3) - last.eye.z;
    return { yaw: (Math.atan2(dy, dx) * 180) / Math.PI, pitch: (-Math.atan2(dz, Math.hypot(dx, dy)) * 180) / Math.PI };
}
const turnTo = (from, to) => ((to - from + 540) % 360) - 180;
const point = ({ yaw, pitch }) => send(`setang ${pitch.toFixed(3)} ${yaw.toFixed(3)} 0`);

while (Date.now() < end) {
    await look();
    if (last.finished) break;
    // The closest bot is the most urgent one; a small turn beats a slightly closer target.
    const choice = last.sighted.map((t) => ({ slot: t[0], cost: Math.hypot(t[1], t[2]) + Math.abs(turnTo(last.view.yaw, (Math.atan2(t[2], t[1]) * 180) / Math.PI)) * 4 })).sort((a, b) => a.cost - b.cost)[0];
    if (!choice) {
        const near = [...last.bots].sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]))[0];
        if (near) point({ pitch: 2, yaw: last.view.yaw + Math.max(-12, Math.min(12, turnTo(last.view.yaw, (Math.atan2(near[1], near[0]) * 180) / Math.PI))) });
        await sleep(25);
        continue;
    }
    let from = { ...last.view }, target = aimAt(choice.slot, 0.02);
    const steps = 3 + Math.min(5, Math.round(Math.abs(turnTo(from.yaw, target.yaw)) / 14));
    for (let k = 1; k <= steps && target; k++) {
        const t = (1 - Math.cos((k / steps) * Math.PI)) / 2;
        point({ yaw: from.yaw + turnTo(from.yaw, target.yaw) * t, pitch: from.pitch + (target.pitch - from.pitch) * t });
        await sleep(12);
        await look();
        target = aimAt(choice.slot, 0.02);
    }
    if (!target) continue;
    point(target);
    await sleep(15);
    send("+attack");
    await sleep(25);
    send("-attack");
    // Rifles need about this long to become accurate again after a single shot.
    const rested = Date.now() + 330;
    while (Date.now() < rested) {
        await look();
        await sleep(20);
    }
}
send("-attack");
const final = last.finished ? last : await status();
await sleep(400);
await capture("end");
await picture;
const text = log.join("");
console.log(JSON.stringify({
    stats: final.stats, clock: final.clock, finished: final.finished, bots: final.bots.length, cellsVisited: visited.size,
    movingSamples: `${moved}/${samples}`, height: [Math.min(...heights), Math.max(...heights)],
    scriptErrors: [...new Set(text.match(/(TypeError|ReferenceError|RangeError|Exception|Error:)[^\0\n]{0,160}/g) ?? [])],
    suicides: (text.match(/suicide|killed self|Teammate/gi) ?? []).length,
}, null, 1));
send("arena_sandbox 0");
await sleep(300);
process.exit();
