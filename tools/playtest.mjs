// Plays the map through the game console: aims at bots, shoots, and checks what the script reports.
// usage: playtest.mjs [--shot <out.png>] [seconds] [menu button id]...
// The console serves one client at a time, so the screenshot has to be requested from here.
import net from "node:net";
import { collectScreenshot, discardScreenshots } from "./screenshot.mjs";

const args = process.argv.slice(2);
const shot = args[0] === "--shot" ? args.splice(0, 2)[1] : undefined;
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
// Without recoil and spread the shots land where the test aims, so misses point at real problems.
for (const c of ["weapon_accuracy_nospread 1", "weapon_recoil_scale 0"]) send(c);
send("arena_sandbox 1");
for (const b of buttons) send(`arena_click ${b}`);
send("arena_click start");
await sleep(700);

const seen = new Set(), heights = [];
let lastSeen, previous, moved = 0, samples = 0, last;
const begin = Date.now(), end = begin + Number(seconds) * 1000;
let picture;
discardScreenshots();
while (Date.now() < end) {
    const s = (last = await status());
    if (s.finished) break;
    for (const [x, y, z] of s.bots) {
        seen.add(`${Math.round(x / 40)},${Math.round(y / 40)}`);
        heights.push(z);
    }
    if (previous) {
        samples++;
        if (s.bots.some((b, i) => previous[i] && Math.hypot(b[0] - previous[i][0], b[1] - previous[i][1]) > 3)) moved++;
    }
    previous = s.bots;
    lastSeen = [s.view, s.eye];
    const target = s.bots.filter(([x, y]) => y > 0 && Math.hypot(x, y) < 1000).sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]))[0];
    if (target) {
        const [x, y, z] = target, d = Math.hypot(x, y);
        send(`setang ${(Math.atan2(s.eye.z - (z + 44), d) * 180) / Math.PI} ${(Math.atan2(y, x) * 180) / Math.PI} 0`);
        // The view has to settle on the target before firing: the server rewinds bots to what the client saw.
        await sleep(30);
        send("+attack");
        await sleep(60);
        send("-attack");
    }
    await sleep(40);
    if (shot && !picture && Date.now() - begin > Number(seconds) * 500) {
        send("screenshot");
        picture = collectScreenshot(shot, 1);
    }
}
await picture;
for (const c of ["-attack", "weapon_accuracy_nospread 0", "weapon_recoil_scale 2"]) send(c);
const final = last?.finished ? last : await status();
const text = log.join("");
console.log(JSON.stringify({
    lastSeen, stats: final.stats, clock: final.clock, finished: final.finished, bots: final.bots.length, cellsVisited: seen.size,
    movingSamples: `${moved}/${samples}`, height: [Math.min(...heights), Math.max(...heights)],
    scriptErrors: [...new Set(text.match(/(TypeError|ReferenceError|RangeError|Exception|Error:)[^\0\n]{0,160}/g) ?? [])],
    suicides: (text.match(/suicide|killed self|Teammate/gi) ?? []).length,
}, null, 1));
send("arena_sandbox 0");
await sleep(300);
process.exit();
