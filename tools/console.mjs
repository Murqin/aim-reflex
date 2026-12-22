// Sends console commands to a CS2 instance running with -tools and prints what the game logged in response.
// usage: console.mjs [--wait "<text>"] [--timeout <seconds>] <command>...
import net from "node:net";
import fs from "node:fs";

const CS2 = process.env.CS2_PATH ?? "C:/Program Files (x86)/Steam/steamapps/common/Counter-Strike Global Offensive";
const LOG = `${CS2}/game/csgo/console.log`;
const args = process.argv.slice(2);
const option = (name, fallback) => {
    const i = args.indexOf(name);
    return i === -1 ? fallback : args.splice(i, 2)[1];
};
const wait = option("--wait");
const timeout = Number(option("--timeout", "20")) * 1000;
const marker = `__done_${Date.now()}`;

// VConsole2 framing: 4-byte type, u32 version, u16 total length, u16 handle, NUL-terminated payload.
const packet = (command) => {
    const body = Buffer.from(command + "\0", "utf8"), head = Buffer.alloc(12);
    head.write("CMND", 0, "latin1");
    head.writeUInt32BE(0x00d40000, 4);
    head.writeUInt16BE(body.length + 12, 8);
    return Buffer.concat([head, body]);
};

const start = fs.statSync(LOG).size;
const socket = net.connect(29000, "127.0.0.1");
socket.on("error", (e) => {
    console.error(`Cannot reach the game console: ${e.message}`);
    process.exit(1);
});
// The log file is flushed lazily, so completion is detected on the socket. Only a tail is kept
// because the game streams every convar on connect.
let tail = "", finished = false;
socket.on("data", (d) => {
    tail = (tail + d.toString("latin1")).slice(-65536);
    finished ||= tail.includes(marker);
});
socket.on("connect", () => {
    for (const command of args) socket.write(packet(command));
    socket.write(packet(`echo ${marker}`));
});

const read = () => {
    const fd = fs.openSync(LOG, "r"), size = fs.fstatSync(fd).size;
    const buffer = Buffer.alloc(Math.max(0, size - start));
    fs.readSync(fd, buffer, 0, buffer.length, start);
    fs.closeSync(fd);
    return buffer.toString("utf8");
};
const deadline = Date.now() + timeout;
const timer = setInterval(() => {
    const text = read();
    const done = finished && (!wait || text.includes(wait));
    const failed = /invalid map name|Unknown command|Failed to load map|Host_Error/i.test(text);
    if (!done && !failed && Date.now() < deadline) return;
    clearInterval(timer);
    console.log(text.split(/\r?\n/).filter((l) => l && !l.includes(marker) && !l.includes("RenderPipelineCsgo")).join("\n"));
    if (!done && !failed) console.log(`(timed out after ${timeout / 1000}s)`);
    process.exit(done && !failed ? 0 : 1);
}, 100);
