import { mesh, entity, mapDocument } from "./world.mjs";
import { box, prism, mat } from "./shapes.mjs";
import { COURT, WALL, PLATFORM, COVER, COVERS, COLUMN_X, COLUMN_Y, PLANTER, WARNING_LINE, EDGE_PANELS, rotate } from "../../src/layout.js";
import * as japanese from "./japanese.mjs";
import { monoSide, monoCourt, toneFaces, tone } from "./mono.mjs";
import { floorWithPit } from "./pit.mjs";
import { BOTS, ATMOSPHERES } from "../../src/settings.js";

const M = {
    paving: mat("stone/ground/stone_ground_clean_01", 192),
    loggiaFloor: mat("cbble/tile_floor_6/tile_floor_6", 192),
    inlay: mat("de_overpass/tile/tile_floor_2a", 96),
    plaster: mat("ar_baggage/baggage_plaster_wall_smooth_01", 192),
    stucco: mat("cs_italy/hpe_plaster_tan_wall", 192),
    beam: mat("de_overpass/concrete/concrete_16", 160),
    concrete: mat("de_overpass/concrete/concrete_16", 160),
    plinth: mat("de_overpass/concrete/concrete_12", 128),
    wood: mat("de_inferno/wood/inferno_wood_floor_01", 128),
    ground: mat("shared_base/grass/grass_001", 256),
    soil: mat("cs_italy/ground/ground_soil_1", 128),
    dark: mat("aim_reflex/metal_dark", 64),
    bronze: mat("aim_reflex/metal_bronze", 64),
    timber: mat("de_inferno/wood/inferno_wood_floor_01_varnished", 96),
    board: mat("de_inferno/wood/inferno_wood_floor_01_varnished", 96, { rotate: 90 }),
    pane: mat("aim_reflex/glass_clean", 128),
    room: mat("aim_reflex/room_dark", 64),
    roomLit: mat("aim_reflex/room_lit", 64),
    curtain: mat("aim_reflex/curtain", 64),
    warm: mat("aim_reflex/light_warm", 64),
    bulb: mat("aim_reflex/bulb", 64),
    accent: mat("aim_reflex/light_accent", 64),
    clip: mat("tools/toolsplayerclip", 64),
};

/** An atmosphere swaps materials, light and planting. Geometry stays the same, so bots and records behave alike everywhere. */
export const THEMES = {
    day: {
        materials: {},
        sky: "materials/skybox/sky_de_overpass_01.vmat",
        // Turned so the painted sun sits where light_environment shines from.
        skyYaw: 112,
        sun: { angles: [46, 62, 0], color: "255 232 200", brightness: "2.5" },
        ambient: { color: "226 232 244", intensity: "1.2" },
        trees: ["olive_tree_01", "olive_tree_02", "olive_tree_03", "olive_tree_01b"].map((t) => ({ model: `props/de_dust/hr_dust/foliage/${t}` })),
        backdrop: ["a", "b", "c"].map((t) => ({ model: `foliage/trees/cypress_02/cypress02_large_${t}`, scale: 1.65 })),
        backdropDistance: 170,
        petals: false,
    },
    sakura: {
        materials: {
            stucco: mat("ar_baggage/baggage_plaster_wall_smooth_01", 192),
            bronze: mat("aim_reflex/wood_dark", 64),
            dark: mat("aim_reflex/wood_dark", 64),
            beam: mat("aim_reflex/wood_dark", 64),
        },
        isJapanese: true,
        sky: "materials/skybox/cs_italy_s2_skybox_2.vmat",
        skyYaw: 0,
        sun: { angles: [34, 62, 0], color: "255 214 188", brightness: "2.1" },
        ambient: { color: "240 222 236", intensity: "1.25" },
        trees: ["01", "02", "03", "01"].map((t) => ({ model: `aim_reflex/sakura_${t}`, scale: 1.05 })),
        backdrop: ["tall_01", "tall_02"].map((t) => ({ model: `aim_reflex/sakura_${t}`, scale: 2.2 })),
        backdropDistance: 460,
        petals: true,
    },
    night: {
        materials: { accent: mat("aim_reflex/accent_glow", 64) },
        sky: "materials/skybox/sky_rain_night_01.vmat",
        skyYaw: 0,
        sun: { angles: [52, 150, 0], color: "150 182 255", brightness: "0.35" },
        ambient: { color: "96 128 210", intensity: "0.35" },
        trees: ["olive_tree_01", "olive_tree_02", "olive_tree_03", "olive_tree_01b"].map((t) => ({ model: `props/de_dust/hr_dust/foliage/${t}` })),
        backdrop: ["a", "b", "c"].map((t) => ({ model: `foliage/trees/cypress_02/cypress02_large_${t}`, scale: 1.65 })),
        backdropDistance: 170,
        petals: false,
        isNight: true,
    },
    // One flat colour everywhere, set by the script. The light only reaches the bots and the hands of the player.
    mono: {
        materials: { plinth: tone(3), concrete: tone(2), inlay: tone(1), dark: tone(3), accent: tone(4) },
        isMono: true,
        // Linear, so the arena shows exactly the colour code that was entered.
        post: "aim_reflex_mono",
        sky: "materials/skybox/sky_de_overpass_01.vmat",
        skyYaw: 112,
        sun: { angles: [60, 62, 0], color: "255 250 244", brightness: "1.4" },
        ambient: { color: "238 240 244", intensity: "1.6" },
    },
};

export const mapName = (theme) => ATMOSPHERES.find((a) => a.id === theme).map;

const WINDOW_X = [-768, -512, -256, 0, 256, 512, 768];
const BAY_X = [-512, -256, 0, 256, 512];
const PORTAL = { half: 40, height: 128, depth: 72 };

const MOVES_DOWN = {
    movedir: "90 0 0", spawnflags: 0, startposition: 0, authoredposition: 0, NoInterpolate: 0, MoveWithoutPushingBlockers: 0, blockdamage: 0,
    rendermode: "kRenderNormal", renderamt: 255, rendercolor: "255 255 255", disableshadows: 0,
};

const turn = (faces, side) => faces.map((f) => ({
    ...f,
    points: f.points.map(([x, y, z]) => {
        const r = rotate({ x, y }, side);
        return [r.x, r.y, z];
    }),
}));

/** Window drawn in front of the wall, so the wall stays one piece and bakes without seams. `variant` (0 to 6) sets the curtains and lights. */
function windowBay(add, x, variant, isNight) {
    const w = 42, z0 = 284, z1 = 404, y = COURT;
    add(box([x - w, y - 1, z0], [x + w, y, z1], { all: (isNight ? variant % 7 < 4 : variant % 3 === 1) ? M.roomLit : M.room, north: null }));

    const drawn = [[12, 20], [22, 12], [34, 34], [14, 14], [28, 10], [10, 26], [18, 18]][variant];
    drawn.forEach((width, k) => {
        for (let s = 0; s < width; s += 4) {
            const left = k ? x + w - s - 4 : x - w + s;
            add(box([left, y - (s % 8 ? 3.5 : 5), z0 + 1], [left + 4, y - 1, z1 - 3], { all: M.curtain, north: null, top: null, bottom: null }));
        }
    });

    // Rail that hides the gap above the curtains
    add(box([x - w, y - 7, z1 - 6], [x + w, y - 1, z1], { all: M.dark, north: null, east: null, west: null }));

    add(box([x - w, y - 9, z0], [x + w, y - 8.5, z1], { south: M.pane, north: null, east: null, west: null, top: null, bottom: null }));
    for (const [x0, x1, za, zb] of [[x - 15, x - 12.5, z0, z1], [x - w, x - 15, z1 - 32, z1 - 29.5], [x - 12.5, x + w, z1 - 32, z1 - 29.5]])
        add(box([x0, y - 11, za], [x1, y - 8, zb], M.dark));

    // Projecting blades: their shadow is what gives the window its depth
    add(box([x - w - 4, y - 15, z0], [x - w, y, z1 + 4], { all: M.dark, north: null }));
    add(box([x + w, y - 15, z0], [x + w + 4, y, z1 + 4], { all: M.dark, north: null }));
    add(box([x - w, y - 15, z1], [x + w, y, z1 + 4], { all: M.dark, north: null, east: null, west: null }));
    add(box([x - w - 8, y - 18, z0 - 6], [x + w + 8, y, z0], { all: M.concrete, north: null }));

    // Timber screen beside it, like a shutter slid open
    const from = x + w + 10, to = from + 38;
    for (const z of [z0 + 6, z1 - 8]) add(box([from, y - 3, z], [to, y, z + 3], { all: M.dark, north: null }));
    for (let s = from; s < to; s += 7) add(box([s, y - 6, z0 - 2], [s + 4, y - 3, z1 + 2], M.board));
}

/** Roof, outer walls and the ground beyond, seen only by someone who flies out with noclip. */
function shell({ isJapanese }) {
    const inner = COURT + 48, outer = WALL + 96, far = 6000, parts = [];
    const add = (faces, options) => parts.push({ faces, options });
    add(box([-outer, outer - 8, -2], [outer - 8, outer, 440], { all: M.stucco, top: null, bottom: null, east: null }));
    add(box([-far, outer - 4, -4], [outer - 4, far, -1], { all: M.ground, side: null, bottom: null }), { castShadows: false });
    if (isJapanese) japanese.outerRoof(add, inner, outer);
    else {
        add(box([-outer, inner, 436], [inner, outer, 448], { all: M.concrete, bottom: null, side: null }));
        add(box([-outer - 6, outer - 10, 436], [outer - 10, outer + 6, 462], { all: M.dark, bottom: null }));
    }
    return parts;
}

/** One side of the courtyard. Spans run from -outer to +inner so four rotated copies tile the corners without overlap. */
function facade(side, { isJapanese, isNight }) {
    const parts = [];
    const add = (faces, options) => parts.push({ faces, options });

    // Portico
    if (isJapanese) japanese.posts(add);
    else for (const x of COLUMN_X) {
        const y = COLUMN_Y;
        add(box([x - 20, y - 20, 14], [x + 20, y + 20, 188], { all: M.concrete, top: null, bottom: null }));
        add(box([x - 27, y - 27, 0], [x + 27, y + 27, 14], { all: M.dark, bottom: null }));
        add(box([x - 25, y - 25, 188], [x + 25, y + 25, 200], { all: M.bronze, top: null }));
    }
    add(box([COURT, COURT, 0], [COURT + 48, COURT + 48, 232], { all: isJapanese ? M.beam : M.concrete, top: null, bottom: null }));
    add(box([-COURT, COURT, 200], [COURT, COURT + 48, 232], { all: M.beam, top: null }));
    add(box([-COURT, COURT + 48, 201], [COURT, COURT + 50, 206], { all: M.warm, north: null }));
    add(box([-WALL, COURT + 48, 208], [COURT + 48, WALL, 232], { all: M.wood, top: null, side: null }));
    add(box([-WALL, COURT + 48, -16], [COURT + 48, WALL, 0], { all: M.loggiaFloor, side: null, bottom: null }));

    // Rear wall with the portals bots walk out of
    const edges = [-WALL, ...BAY_X.flatMap((x) => [x - PORTAL.half, x + PORTAL.half]), WALL];
    for (let i = 0; i < edges.length; i += 2) {
        const x0 = edges[i], x1 = edges[i + 1];
        add(box([x0, WALL, 0], [x1, WALL + 24, PORTAL.height], { all: M.plaster, top: null, bottom: null, north: null }));
        const l = i ? x0 + 6 : x0, r = i + 2 < edges.length ? x1 - 6 : x1;
        add(box([l, WALL - 5, 0], [r, WALL, 18], { all: M.plinth, bottom: null, north: null }));
    }
    // One continuous band above the doors: separate lintels were baked at a different brightness than the wall beside them.
    add(box([-WALL, WALL, PORTAL.height], [WALL, WALL + 24, 232], { all: M.plaster, top: null, bottom: null, side: null, south: M.plaster }));
    add(box([-WALL, WALL - 3, PORTAL.height], [WALL - 3, WALL, PORTAL.height + 6], { all: M.bronze, north: null, east: null, west: null }));
    for (const x of BAY_X) {
        const { half: h, height: t, depth: d } = PORTAL;
        add(box([x - h, WALL, t - 1], [x + h, WALL + 24, t], { all: M.dark, top: null, side: null }));
        add(box([x - h, WALL, -16], [x + h, WALL + d, 0], { all: M.dark, side: null, bottom: null }));
        add(box([x - h - 8, WALL + 24, 0], [x - h, WALL + d, t], { all: M.dark, top: null, bottom: null, west: null, north: null }));
        add(box([x + h, WALL + 24, 0], [x + h + 8, WALL + d, t], { all: M.dark, top: null, bottom: null, east: null, north: null }));
        add(box([x - h, WALL + d, 0], [x + h, WALL + d + 8, t], { all: isJapanese ? M.dark : M.plaster, top: null, bottom: null, north: null, east: null, west: null }));
        if (isJapanese) japanese.passage(add, x, PORTAL);
        else for (let s = x - h + 3; s < x + h - 4; s += 8) add(box([s, WALL + d - 2, 0], [s + 4, WALL + d, t - 8], { all: M.board, north: null, bottom: null }));
        add(box([x - h, WALL + d - 3, t - 8], [x + h, WALL + d, t - 5], { all: M.warm, north: null, east: null, west: null }));
        add(box([x - h, WALL + 24, t], [x + h, WALL + d, t + 8], { all: M.dark, top: null, side: null }));
        for (const s of [-1, 1]) {
            const at = (near, far, y0, z0, y1, z1, mats) => add(box([Math.min(x + s * near, x + s * far), y0, z0], [Math.max(x + s * near, x + s * far), y1, z1], mats));
            // Deep outer blade with a thin bronze reveal inside it
            at(h + 3, h + 7, WALL - 13, 0, WALL, t + 7, { all: M.dark, bottom: null, north: null });
            at(h, h + 3, WALL - 8, 0, WALL + 2, t + 3, { all: M.bronze, bottom: null, north: null });
            // Leaf folded back against the side of the passage
            at(h - 3, h, WALL + 2, 1, WALL + 48, t - 2, { all: M.board, bottom: null });
            for (let y = WALL + 9; y < WALL + 44; y += 7) at(h - 4.5, h - 3, y, 6, y + 4, t - 7, { all: M.board, bottom: null });
            at(h - 7, h - 5.5, WALL + 10, 38, WALL + 11.5, 92, M.bronze);
            for (const z of [44, 84]) at(h - 5.5, h - 3, WALL + 10, z, WALL + 11.5, z + 2, M.bronze);
        }
        add(box([x - h - 3, WALL - 13, t + 3], [x + h + 3, WALL, t + 7], { all: M.dark, north: null, east: null, west: null }));
        add(box([x - h, WALL - 8, t], [x + h, WALL + 2, t + 3], { all: M.bronze, north: null, east: null, west: null }));
        add(box([x - h + 8, WALL - 3, t + 14], [x + h - 8, WALL, t + 17], { all: M.warm, north: null }));
    }

    // Upper storey
    add(box([-COURT - 48, COURT, 232], [COURT, COURT + 48, 440], { all: M.stucco, bottom: null, top: null, north: null }));
    if (isJapanese) {
        japanese.upperStorey(add, WINDOW_X, side);
        japanese.lanterns(add, BAY_X);
        japanese.stoneLantern(add, 566, 566);
        if (side % 2 === 0) japanese.torii(add);
        return parts;
    }
    add(box([-COURT - 48, COURT - 8, 232], [COURT - 8, COURT, 246], { all: M.concrete, north: null }));
    add(box([-COURT - 48, COURT - 18, 440], [COURT - 18, COURT + 48, 456], { all: M.concrete, north: null, top: null }));
    add(box([-COURT - 48, COURT - 22, 456], [COURT - 22, COURT + 48, 462], M.dark));
    WINDOW_X.forEach((x, i) => windowBay(add, x, (i * 5 + side * 3) % 7, isNight));
    return parts;
}

function court() {
    const c = COURT + 48, out = [];
    const add = (faces, options) => out.push({ faces, options });
    for (const faces of floorWithPit(c, M.paving, M.concrete)) add(faces);

    for (const side of [0, 1, 2, 3]) {
        const at = (faces, options) => add(turn(faces, side), options);
        // Thin raised strips stand in for flush inlays: no coplanar faces to fight over.
        at(box([-WARNING_LINE - 8, WARNING_LINE - 8, 0], [WARNING_LINE - 8, WARNING_LINE + 8, 0.5], { all: M.inlay, bottom: null }));
        at(box([-COURT, COURT - 20, 0], [COURT - 20, COURT, 0.5], { all: M.inlay, bottom: null }));
        at(box([-6, 190, 0], [6, WARNING_LINE - 8, 0.5], { all: M.bronze, bottom: null }));

        // Corner planter with a bench wrapped around its inner corner
        const { inner: p, outer: q } = PLANTER;
        at(box([p, p, 0], [q, p + 12, 30], { all: M.concrete, bottom: null }));
        at(box([p, q - 12, 0], [q, q, 30], { all: M.concrete, bottom: null }));
        at(box([p, p + 12, 0], [p + 12, q - 12, 30], { all: M.concrete, bottom: null }));
        at(box([q - 12, p + 12, 0], [q, q - 12, 30], { all: M.concrete, bottom: null }));
        at(box([p + 12, p + 12, 0], [q - 12, q - 12, 24], { all: M.soil, side: null, bottom: null }));
        at(box([p + 16, p - 26, 14], [q - 16, p - 2, 19], M.wood));
        at(box([p + 30, p - 22, 0], [p + 36, p - 4, 14], { all: M.dark, bottom: null }));
        at(box([q - 36, p - 22, 0], [q - 30, p - 4, 14], { all: M.dark, bottom: null }));
    }

    for (const cover of COVERS) {
        const w = COVER.width / 2 + 8, d = COVER.depth / 2 + 8;
        const [sx, sy] = cover.side % 2 ? [d, w] : [w, d];
        add(box([cover.x - sx, cover.y - sy, 0], [cover.x + sx, cover.y + sy, 0.75], { all: M.dark, bottom: null }));
    }
    return out;
}

/** Sinks level with the floor, or below it; see src/platform.js for the stops. */
function movingPlatform() {
    const { radius: r, height: h, pit } = PLATFORM;
    return entity("func_movelinear", {
        origin: [0, 0, h / 2],
        targetname: "platform",
        ...MOVES_DOWN,
        speed: 120,
        movedistance: h + pit,
        meshes: [
            prism(8, r + 48, 0, h / 3, { all: M.plinth, bottom: null }),
            prism(8, r + 24, h / 3, (2 * h) / 3, { all: M.plinth, bottom: null }),
            prism(8, r, (2 * h) / 3, h, { side: M.concrete, top: M.inlay, bottom: null }),
            prism(8, r + 1.5, h - 8, h - 5, M.accent),
            // Line on the tiles where the player is stopped
            ...EDGE_PANELS.map(({ nx, ny }) => {
                const at = (d, s) => [nx * d - ny * d * Math.tan(Math.PI / 8) * s, ny * d + nx * d * Math.tan(Math.PI / 8) * s, h + 0.3], outer = PLATFORM.clip + 1, inner = outer - 2;
                return [{ points: [at(outer, -1), at(outer, 1), at(inner, 1), at(inner, -1)], ...M.accent }];
            }),
        ].map((faces) => mesh(toneFaces(faces))),
    });
}

/** Covers sink into the floor when opened. Drawn raised so the probe lighting is sampled where players see them. */
function movingCovers() {
    const { width, depth, height } = COVER, w = width / 2, d = depth / 2;
    return COVERS.map((cover) => {
        const place = (faces) => {
            const turned = turn(faces, cover.side);
            return mesh(toneFaces(turned.map((f) => ({ ...f, points: f.points.map(([x, y, z]) => [x + cover.x, y + cover.y, z]) }))));
        };
        return entity("func_movelinear", {
            origin: [cover.x, cover.y, height / 2],
            targetname: cover.name,
            ...MOVES_DOWN,
            speed: 260,
            movedistance: height + 6,
            meshes: [
                place(box([-w + 5, -d + 3, 0], [w - 5, d - 3, height - 5], { all: M.concrete, top: null, bottom: null, east: null, west: null })),
                place(box([-w, -d, 0], [-w + 5, d, height - 5], { all: M.dark, bottom: null, top: null })),
                place(box([w - 5, -d, 0], [w, d, height - 5], { all: M.dark, bottom: null, top: null })),
                place(box([-w, -d, height - 5], [w, d, height], M.dark)),
                place(box([-w + 5, -d + 1.5, height - 14], [w - 5, d - 1.5, height - 11], M.accent)),
            ],
        });
    });
}

/** Nothing in the mono map receives light, and without a lit surface the compiler skips the bake that also lights the bots. This floor lies hidden below the real one. */
const bouncePlate = () => mesh(box([-WALL - 80, -WALL - 80, -130], [WALL + 80, WALL + 80, -120], { all: mat("ar_baggage/baggage_plaster_wall_smooth_01", 192), side: null, bottom: null }), { castShadows: false, physics: "none" });

/** What is seen is one entity the script can repaint. What stops bots and bullets is invisible world geometry, which also keeps bullet holes away. */
function monoShell() {
    const parts = [...monoCourt(), ...[0, 1, 2, 3].flatMap((side) => monoSide(BAY_X, PORTAL).map((faces) => turn(faces, side)))];
    return [
        bouncePlate(),
        ...parts.map((faces) => mesh(faces.map((f) => ({ points: f.points, ...mat("tools/toolsnodraw", 64) })), { castShadows: false })),
        entity("func_brush", {
            origin: [0, 0, 0], targetname: "mono_shell", Solidity: 1, StartDisabled: 0, rendermode: "kRenderNormal", renderamt: 255, rendercolor: "142 147 154", disableshadows: 1,
            meshes: parts.map((faces) => mesh(toneFaces(faces), { castShadows: false, physics: "none" })),
        }),
    ];
}

/** Hidden until the script fades them in; see src/edge.js. */
function edgePanels() {
    const r = PLATFORM.clip + 1, half = r * Math.tan(Math.PI / 8), z0 = PLATFORM.height, z1 = z0 + 96;
    return EDGE_PANELS.map(({ name, nx, ny }) => {
        const at = (along, z) => [nx * r - ny * along, ny * r + nx * along, z];
        const points = [at(half, z0), at(-half, z0), at(-half, z1), at(half, z1)];
        return entity("func_brush", {
            origin: [nx * r, ny * r, z0], targetname: name, Solidity: 1, StartDisabled: 0, rendermode: "kRenderTransAlpha", renderamt: 0, rendercolor: "255 138 43", disableshadows: 1,
            meshes: [mesh([{ points, material: "materials/aim_reflex/edge.vmat", size: 96, shift: [0, z1] }], { castShadows: false, physics: "none" })],
        });
    });
}

function platformClip() {
    const inner = PLATFORM.clip, outer = inner + 12, z0 = -PLATFORM.pit - 16, z1 = PLATFORM.height + 200;
    return Array.from({ length: 8 }, (_, i) => {
        const corner = (r, k) => {
            const a = ((k + 0.5) / 8) * 2 * Math.PI, d = r / Math.cos(Math.PI / 8);
            return [Math.cos(a) * d, Math.sin(a) * d];
        };
        const [a, b, c, d] = [corner(inner, i), corner(outer, i), corner(outer, i + 1), corner(inner, i + 1)];
        const low = [a, b, c, d].map((p) => [...p, z0]), high = [a, b, c, d].map((p) => [...p, z1]);
        const faces = [[...low].reverse(), high, ...[0, 1, 2, 3].map((k) => [low[k], low[(k + 1) % 4], high[(k + 1) % 4], high[k]])];
        return mesh(faces.map((points) => ({ points, ...M.clip })));
    });
}

function lighting({ sky, skyYaw, sun, ambient, post = "aim_reflex" }) {
    return [
        entity("env_sky", { origin: [0, 0, 300], angles: [0, skyYaw, 0], targetname: "sky", StartDisabled: 0, skyname: sky, tint_color: "255 255 255", brightnessscale: "1.0" }),
        entity("light_environment", {
            origin: [0, 0, 320], enabled: 1, ...sun, range: 512, castshadows: 1, nearclipplane: 1,
            shadowpriority: -1, style: 0, fademindist: -250, fademaxdist: 1250, rendertocubemaps: 1, bouncescale: "1.0", renderdiffuse: 1, renderspecular: 1,
            rendertransmissive: 1, directlight: 1, indirectlight: 1, angulardiameter: "0.6", cascadecrossfade: "0.1", cascadedistancefade: "0.05",
            skycolor: ambient.color, skyintensity: ambient.intensity, skytexture: "sky", skytexturescale: "1.0", skyambientbounce: "0 0 0", sunlightminbrightness: 32,
            skydirectlight: 1, skybouncescale: "1.0", brightnessscale: "1.0", ambient_occlusion: 0, baked_light_indexing: 1, minroughness: 0, clientSideEntity: 1,
        }),
        // Starts well below the pit: anything lower than the volume falls back to plain sky light and turns blue, most of all at night.
        entity("env_combined_light_probe_volume", {
            origin: [0, 0, 120], StartDisabled: 0, bakenearz: "2.0", bakefarz: "4096.0", moveable: 0, box_mins: "-1130 -1130 -246", box_maxs: "1130 1130 330",
            voxel_size: "48.0", flood_fill: 1, voxelize: 1, light_probe_volume_from_cubemap: 0, storage: -1, indoor_outdoor_level: 0,
            edge_fade_dists: "0 32 0", clientSideEntity: 1,
        }),
        entity("post_processing_volume", {
            origin: [0, 0, 200], StartDisabled: 0, spawnflags: 4097, postprocessing: `postprocess/${post}.vpost`, master: 1,
            minexposure: "1.0", maxexposure: "1.0", enableexposure: 1, fadetime: "1.0", exposurespeedup: 1, exposurespeeddown: 1,
            meshes: [mesh(box([-64, -64, 180], [64, 64, 220], mat("tools_postprocess_volume", 64)))],
        }),
    ];
}

/** Foliage takes its light from the probes: baked per card it turns blotchy. */
const prop = (model, origin, { yaw = 0, scale = 1, solid = 0 } = {}) =>
    entity("prop_static", { origin, angles: [0, yaw, 0], scales: [scale, scale, scale], model: `models/${model}.vmdl`, skin: "default", solid, disableshadows: 0, bakelighting: 0 });

function greenery({ trees, backdrop, backdropDistance, petals }) {
    const out = [];
    for (const side of [0, 1, 2, 3]) {
        const at = (x, y) => rotate({ x, y }, side);
        [-860, -350, -240, 230, 720, 850].forEach((x, i) => {
            const p = at(x, WALL + backdropDistance + (i % 2) * 60), { model, scale } = backdrop[(i + side) % backdrop.length];
            out.push(prop(model, [p.x, p.y, -30], { yaw: side * 50 + i * 77, scale: scale + (i % 3) * 0.2 }));
        });
        [[636, 640], [724, 646], [640, 724], [722, 722]].forEach(([x, y], i) => {
            const p = at(x, y);
            out.push(prop(`de_inferno/imported/imported_viburnum_davidii_bush_0${(i + side) % 3 + 1}`, [p.x, p.y, 24], { yaw: side * 40 + i * 110, scale: 0.6 }));
        });
        const p = at(680, 680), { model, scale } = trees[side];
        out.push(prop(model, [p.x, p.y, 24], { yaw: side * 97, scale }));
        if (petals) out.push(entity("info_particle_system", { origin: [p.x, p.y, 175], effect_name: "particles/aim_reflex/petal_fall.vpcf", start_active: 1 }));
        if (petals) for (const [x, y, half, z] of [[655, 655, 170, 0.9], [560, 470, 95, 0.9], [440, 700, 100, 0.9], [830, 500, 80, 0.9], [680, 680, 74, 24.6]]) {
            const c = at(x, y), sheet = box([c.x - half, c.y - half, z - 1], [c.x + half, c.y + half, z], { top: mat("aim_reflex/sakura_petals", half * 2), side: null, bottom: null });
            // Mapped from its own corner: the texture is one round scatter and must not tile across the edge.
            out.push(mesh(sheet.map((f) => ({ ...f, shift: [half - c.x, c.y + half] })), { castShadows: false, physics: "none" }));
        }
    }
    return out;
}

function porticoLights() {
    // The outer ones have no door below them; they keep the corners of the walkway from going black.
    return [0, 1, 2, 3].flatMap((side) => [-980, -745, ...BAY_X, 745].map((x) => {
        const p = rotate({ x, y: COURT + 104 }, side);
        return entity("light_rect", {
            origin: [p.x, p.y, 206], angles: [90, side * 90, 0], enabled: 1, directlight: 1, brightness_units: 1, brightness_lumens: 1500, colormode: 0,
            color: "255 206 150", range: 420, skirt: "0.1", shape: 0, size_params: "40 6 0", castshadows: 1, bouncelight: 1, bouncescale: "1.0",
        });
    }));
}

/** Festoon lights over the court. They hang above every line of fire and light the bots evenly from all sides. */
function festoons() {
    const parts = [], lights = [], span = COURT - 10, top = 400, sag = 74;
    const height = (t) => top - sag * (1 - (2 * t - 1) ** 2);
    for (const side of [0, 1]) for (const offset of [-560, -190, 190, 560]) {
        const faces = [], bulbs = [], steps = 28, z0 = side * 9;
        const at = (k) => [-span + (2 * span * k) / steps, offset, height(k / steps) + z0];
        for (let k = 0; k < steps; k++) {
            const [xa, y, za] = at(k), [xb, , zb] = at(k + 1), w = 0.7;
            faces.push({ points: [[xa, y - w, za], [xb, y - w, zb], [xb, y, zb + w], [xa, y, za + w]], ...M.dark }, { points: [[xb, y + w, zb], [xa, y + w, za], [xa, y, za + w], [xb, y, zb + w]], ...M.dark }, { points: [[xa, y + w, za], [xb, y + w, zb], [xb, y - w, zb], [xa, y - w, za]], ...M.dark });
            if (k) bulbs.push(prism(6, 1.3, za - 5, za, M.dark, [xa, y]), prism(8, 3.2, za - 12, za - 5, M.bulb, [xa, y]));
        }
        for (const f of [faces, ...bulbs]) parts.push(mesh(turn(f, side), { castShadows: false, physics: "none" }));
    }
    for (const x of [-560, -190, 190, 560]) for (const y of [-560, -190, 190, 560])
        lights.push(entity("light_omni2", {
            origin: [x, y, 318], enabled: 1, directlight: 1, brightness_units: 1, brightness_lumens: 3400, colormode: 0, color: "255 196 128", range: 900, skirt: "0.1",
            shape: 0, size_params: "14 0 0", outer_angle: 180, inner_angle: 180, castshadows: 1, bouncelight: 1, bouncescale: "1.0",
        }));
    return [...parts, ...lights];
}

/** Warm uplights in the planters and a glowing thread along the warning line. */
function nightGlow() {
    return [0, 1, 2, 3].flatMap((side) => {
        const p = rotate({ x: 640, y: 640 }, side), w = WARNING_LINE;
        return [
            mesh(turn(box([-w - 1.5, w - 1.5, 0], [w - 1.5, w + 1.5, 0.9], { all: M.accent, bottom: null }), side), { castShadows: false }),
            mesh(prism(8, 4, 24, 28, M.bulb, [p.x, p.y])),
            entity("light_omni2", {
                origin: [p.x, p.y, 40], enabled: 1, directlight: 1, brightness_units: 1, brightness_lumens: 1300, colormode: 0, color: "255 176 104", range: 340, skirt: "0.1",
                shape: 0, size_params: "4 0 0", outer_angle: 180, inner_angle: 180, castshadows: 1, bouncelight: 1, bouncescale: "1.0",
            }),
        ];
    });
}

/** Lights up the passages, so a bot is a readable silhouette from the moment it appears. */
function portalLights() {
    return [0, 1, 2, 3].flatMap((side) => BAY_X.map((x) => {
        const p = rotate({ x, y: WALL + 40 }, side);
        return entity("light_omni2", {
            origin: [p.x, p.y, PORTAL.height - 12], enabled: 1, directlight: 1, brightness_units: 1, brightness_lumens: 450, colormode: 0, color: "255 206 150",
            range: 200, skirt: "0.1", shape: 0, size_params: "3 0 0", outer_angle: 180, inner_angle: 180, castshadows: 1, bouncelight: 1, bouncescale: "1.0",
        });
    }));
}

function spawns() {
    const out = [];
    // A side seats only as many players as it has spawn points, and either side can be the one with the bots.
    for (let i = 0; i < 4; i++)
        out.push(entity("info_player_counterterrorist", { origin: [(i % 2) * 64 - 32, Math.floor(i / 2) * 64 - 32, PLATFORM.height + 8], angles: [0, 90, 0], priority: 0, enabled: 1 }));
    for (let i = 4; i < BOTS.max; i++)
        out.push(entity("info_player_counterterrorist", { origin: [i * 128 - 832, 50 - WALL, 8], angles: [0, 90, 0], priority: 0, enabled: 1 }));
    // Bots are moved to a lane the moment they appear.
    for (let i = 0; i < BOTS.max; i++)
        out.push(entity("info_player_terrorist", { origin: [i * 128 - 576, WALL - 50, 8], angles: [0, 270, 0], priority: 0, enabled: 1 }));
    return out;
}

export function buildArena(theme = "day") {
    const look = THEMES[theme];
    Object.assign(M, look.materials);
    const parts = look.isMono ? [] : [...court(), ...[0, 1, 2, 3].flatMap((side) => [...facade(side, look), ...shell(look)].map((p) => ({ ...p, faces: turn(p.faces, side) })))];
    return mapDocument([
        ...parts.map((p) => mesh(p.faces, p.options)),
        ...(look.isMono ? monoShell() : []),
        // Spends the lightmap on the court instead of the fields around it.
        mesh(box([-WALL - 90, -WALL - 90, -24], [WALL + 90, WALL + 90, 470], mat("tools/toolslightmapres", 64)), { castShadows: false, physics: "none" }),
        ...platformClip(),
        movingPlatform(),
        ...edgePanels(),
        ...movingCovers(),
        ...(look.isMono ? [] : [...greenery(look), ...porticoLights(), ...portalLights()]),
        ...(look.isNight ? [...festoons(), ...nightGlow()] : []),
        ...spawns(),
        ...lighting(look),
        entity("info_map_parameters", { origin: [0, 0, 64], buying: 3, bombradius: 500, petpopulation: 0, botmaxvisiondistance: -1 }),
        entity("point_nav_walkable", { origin: [260, 0, 16] }),
        ...[["sound_hit", "AimReflex.Hit"], ["sound_head", "AimReflex.Headshot"]].map(([targetname, soundName]) =>
            entity("point_soundevent", { origin: [0, 0, 96], targetname, soundName, startOnSpawn: 0, toLocalPlayer: 1, stopOnNew: 1, saveAndRestore: 0, entityIndexSelection: 0 })),
        entity("point_script", { origin: [0, 0, 128], targetname: "arena_script", cs_script: "maps/scripts/arena.vjs" }),
        entity("custom_hud_layout", { origin: [0, 0, 144], targetname: "arena_hud", layout: "panorama/layout/custom_game/arena.vxml", observable: 0 }),
    ], { position: [-700, -500, 420], lookat: [0, 0, 60] });
}
