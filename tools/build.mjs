import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { serialize } from "./vmap/dmx.mjs";
import { bundle } from "./bundle.mjs";
import { layoutXml } from "./ui.mjs";
import { buildArena, mapName, THEMES } from "./vmap/arena.mjs";

const ADDON = "aim_reflex_modern";
const CS2 = process.env.CS2_PATH ?? "C:/Program Files (x86)/Steam/steamapps/common/Counter-Strike Global Offensive";
const ROOT = path.resolve(import.meta.dirname, "..");
const BIN = `${CS2}/game/bin/win64`;
const CONTENT = `${CS2}/content/csgo_addons/${ADDON}`;
const GAME = `${CS2}/game/csgo_addons/${ADDON}`;

const SCRIPT = `${CONTENT}/maps/scripts/arena.js`;
const LAYOUT = `${CONTENT}/panorama/layout/custom_game/arena.xml`;

// Visibility changes nothing visually, so only the final build computes it. 4096 with VRad quality 2 took 57 minutes on an RTX 3060.
const QUALITY = {
    none: ["-nolightcalculations"],
    fast: ["-bakelighting", "-lightmapMaxResolution", "1024", "-lightmapVRadQuality", "0"],
    final: ["-bakelighting", "-lightmapMaxResolution", "2048", "-lightmapVRadQuality", "1", "-vis"],
};

async function run(label, exe, args) {
    const started = Date.now();
    const child = spawn(`${BIN}/${exe}`, args, { cwd: BIN });
    let log = "";
    child.stdout.on("data", (d) => (log += d));
    child.stderr.on("data", (d) => (log += d));
    const status = await new Promise((resolve, reject) => child.on("error", reject).on("close", resolve));
    fs.writeFileSync(`${ROOT}/build/${label}.log`, log);
    const problems = log.split(/\r?\n/).filter((l) => /error|fail|warning|missing/i.test(l) && !/\b0 (failed|errors?|warnings?)/i.test(l));
    if (problems.length) console.log([...new Set(problems)].slice(0, 40).join("\n"));
    console.log(`${label}: exit ${status} in ${((Date.now() - started) / 1000).toFixed(1)}s`);
    if (status !== 0) {
        console.log(log.split(/\r?\n/).slice(-30).join("\n"));
        process.exit(1);
    }
}

function sync(isRelease) {
    fs.cpSync(`${ROOT}/addon/content`, CONTENT, { recursive: true });
    fs.cpSync(`${ROOT}/addon/game`, GAME, { recursive: true });
    for (const f of [SCRIPT, LAYOUT]) fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(LAYOUT, layoutXml());
    const script = bundle(`${ROOT}/src/main.js`);
    fs.writeFileSync(SCRIPT, isRelease ? script.replace("const IS_RELEASE = false", "const IS_RELEASE = true") : script);
}

async function compileAssets() {
    const list = fs.readdirSync(`${ROOT}/addon/content`, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile() && /\.(js|xml|css|vmat|wav|vsndevts|vmdl|vpcf|vpost)$/.test(d.name))
        .map((d) => path.join(CONTENT, path.relative(`${ROOT}/addon/content`, d.parentPath), d.name));
    fs.writeFileSync(`${ROOT}/build/assets.txt`, [SCRIPT, LAYOUT, ...list].join("\n"));
    await run("assets", "resourcecompiler.exe", ["-nop4", "-game", `${CS2}/game/csgo`, "-filelist", path.normalize(`${ROOT}/build/assets.txt`)]);
}

async function compileMap(quality, theme) {
    const name = mapName(theme), text = `${ROOT}/build/${name}.kv2.vmap`, vmap = `${CONTENT}/maps/${name}.vmap`;
    fs.mkdirSync(path.dirname(vmap), { recursive: true });
    fs.writeFileSync(text, serialize("vmap", 40, buildArena(theme)));
    await run("dmxconvert", "dmxconvert.exe", ["-i", text, "-o", vmap, "-oe", "binary"]);
    await run("map", "resourcecompiler.exe", [
        "-threads", "14", "-fshallow", "-maxtextureres", "256", "-dxlevel", "110", "-quiet", "-unbufferedio", "-noassert",
        "-i", path.normalize(vmap), "-world", ...QUALITY[quality], "-phys", "-nav", "-gridnav",
        "-breakpad", "-nop4", "-retail", "-outroot", path.normalize(`${CS2}/game`),
    ]);
}

const isRelease = process.argv.includes("--release");
const [target = "all", quality = "fast", theme = "day"] = process.argv.slice(2).filter((a) => a !== "--release");
if (!["all", "assets", "map"].includes(target) || !QUALITY[quality] || !THEMES[theme]) {
    console.error("usage: build.mjs [all|assets|map] [none|fast|final] [day|sakura|night|mono] [--release]");
    process.exit(2);
}
fs.mkdirSync(`${ROOT}/build`, { recursive: true });
sync(isRelease);
await Promise.all([target !== "map" && compileAssets(), target !== "assets" && compileMap(quality, theme)]);
