// Takes an in-engine screenshot and saves it as PNG.
// usage: shot.mjs <out.png> [--scale 2] [--settle 0.5] [console command]...
// The engine command is used because capturing the window returns stale frames of its flip-model swapchain.
import path from "node:path";
import { spawnSync } from "node:child_process";
import { collectScreenshot, discardScreenshots } from "./screenshot.mjs";

const args = process.argv.slice(2);
const option = (name, fallback) => {
    const i = args.indexOf(name);
    return Number(i === -1 ? fallback : args.splice(i, 2)[1]);
};
const scale = option("--scale", 2), settle = option("--settle", 0.5);
const [out, ...commands] = args;
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
const send = (...c) => {
    const r = spawnSync(process.execPath, [path.join(import.meta.dirname, "console.mjs"), "--timeout", "1", ...c], { encoding: "utf8" });
    // Completion is judged by the file below: another console client can swallow the reply.
    if (/Cannot reach/.test(r.stderr)) throw new Error(r.stderr);
};

if (commands.length) {
    send(...commands);
    await sleep(settle);
}
discardScreenshots();
send("screenshot");
await collectScreenshot(out, scale);
console.log(out);
