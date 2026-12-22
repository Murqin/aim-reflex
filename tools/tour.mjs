// Flies a camera through fixed viewpoints and saves one screenshot per view, for checking a map from every angle.
// usage: tour.mjs [--full] <output folder> [view name]...
import net from "node:net";
import { collectScreenshot, discardScreenshots } from "./screenshot.mjs";

/** name: [x, y, z (eye height), pitch, yaw] */
const VIEWS = {
    overview: [-1150, -1150, 900, 32, 45], top: [0, 0, 1700, 89, 90], roof: [640, 640, 540, 22, 45], eaves: [620, 620, 330, -12, 45],
    corridor: [-1000, 1000, 70, 0, 0], corner: [800, 800, 80, -6, 45], ceiling: [190, 850, 90, -48, 75], door: [70, 850, 74, -4, 108],
    passage: [18, 1062, 70, 0, 100], reveal: [30, 1000, 70, -30, 120], window: [60, 770, 340, 0, 100], windowside: [150, 850, 345, 0, 150],
    planter: [500, 520, 110, 14, 45], tree: [420, 560, 260, 6, 25], undertree: [590, 590, 70, -30, 45], cover: [130, 420, 90, 14, 105],
    covertop: [200, 520, 150, 45, 35], platform: [300, -300, 90, 14, 135], steps: [215, -120, 40, 8, 160], floor: [330, 300, 70, 35, 45],
    gate: [-90, 640, 110, -2, 70], lantern: [30, 790, 180, -8, 75], stone: [490, 500, 60, 4, 42], rooftop: [300, 560, 620, 30, 80], sky: [0, 0, 112, -42, 60],
    card: [-330, -200, 112, -4, 52], hero: [-560, -420, 170, 0, 42], low: [330, -330, 58, -9, 128], tree2: [300, 430, 84, -10, 40], base: [215, -60, 24, 22, 175], coverbase: [205, 500, 30, 14, 60],
};

const args = process.argv.slice(2), scale = args[0] === "--full" ? (args.shift(), 1) : 2;
const [folder, ...names] = args;
const socket = net.connect(29000, "127.0.0.1");
socket.on("error", (e) => {
    console.error(`Cannot reach the game console: ${e.message}`);
    process.exit(1);
});
socket.resume();
const send = (command) => {
    const body = Buffer.from(command + "\0"), head = Buffer.alloc(12);
    head.write("CMND", 0, "latin1");
    head.writeUInt32BE(0x00d40000, 4);
    head.writeUInt16BE(body.length + 12, 8);
    socket.write(Buffer.concat([head, body]));
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await sleep(800);
for (const c of ["arena_sandbox 1", "arena_click set__covers__static", "arena_click set__platform__raised", "arena_click start", "bot_quota 0", "cl_drawhud 0", "cl_showfps 0", "cq_netgraph 0", "r_drawviewmodel 0", "noclip 1"]) send(c);
await sleep(1200);
for (const name of names.length ? names : Object.keys(VIEWS)) {
    const [x, y, z, pitch, yaw] = VIEWS[name];
    // setpos places the feet, the views are given for the eyes.
    send(`setpos_exact ${x} ${y} ${z - 64}`);
    send(`setang ${pitch} ${yaw} 0`);
    await sleep(450);
    discardScreenshots();
    send("screenshot");
    await collectScreenshot(`${folder}/${name}.png`, scale);
}
for (const c of ["noclip 0", "cl_drawhud 1", "r_drawviewmodel 1", "arena_sandbox 0"]) send(c);
await sleep(300);
process.exit();
