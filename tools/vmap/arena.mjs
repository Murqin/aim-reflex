import { mesh, entity, mapDocument } from "./world.mjs";
import { box, prism, mat } from "./shapes.mjs";
import { COURT, WALL, PLATFORM, COVER, COVERS, COLUMN_X, COLUMN_Y, PLANTER, WARNING_LINE, rotate } from "../../src/layout.js";
import { BOTS } from "../../src/settings.js";

const M = {
    paving: mat("stone/ground/stone_ground_clean_01", 192),
    loggiaFloor: mat("cbble/tile_floor_6/tile_floor_6", 192),
    inlay: mat("de_overpass/tile/tile_floor_2a", 96),
    plaster: mat("ar_baggage/baggage_plaster_wall_smooth_01", 192),
    stucco: mat("cs_italy/hpe_plaster_tan_wall", 192),
    concrete: mat("de_overpass/concrete/concrete_16", 160),
    plinth: mat("de_overpass/concrete/concrete_12", 128),
    wood: mat("de_inferno/wood/inferno_wood_floor_01", 128),
    soil: mat("cs_italy/ground/ground_soil_1", 128),
    dark: mat("aim_reflex/metal_dark", 64),
    bronze: mat("aim_reflex/metal_bronze", 64),
    timber: mat("de_inferno/wood/inferno_wood_floor_01_varnished", 96),
    pane: mat("aim_reflex/glass_clean", 128),
    room: mat("aim_reflex/room_dark", 64),
    roomLit: mat("aim_reflex/room_lit", 64),
    curtain: mat("aim_reflex/curtain", 64),
    warm: mat("aim_reflex/light_warm", 64),
    accent: mat("aim_reflex/light_accent", 64),
    clip: mat("tools/toolsplayerclip", 64),
};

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
function windowBay(add, x, variant) {
    const w = 42, z0 = 284, z1 = 404, y = COURT;
    add(box([x - w, y - 1, z0], [x + w, y, z1], { all: variant % 3 === 1 ? M.roomLit : M.room, north: null }));

    const drawn = [[12, 20], [22, 12], [34, 34], [14, 14], [28, 10], [10, 26], [18, 18]][variant];
    drawn.forEach((width, k) => {
        for (let s = 0; s < width; s += 4) {
            const left = k ? x + w - s - 4 : x - w + s;
            add(box([left, y - (s % 8 ? 3.5 : 5), z0 + 1], [left + 4, y - 1, z1 - 3], { all: M.curtain, north: null, top: null, bottom: null }));
        }
    });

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
    for (let s = from; s < to; s += 7) add(box([s, y - 6, z0 - 2], [s + 4, y - 3, z1 + 2], M.timber));
}

/** One side of the courtyard. Spans run from -outer to +inner so four rotated copies tile the corners without overlap. */
function facade(side) {
    const parts = [];
    const add = (faces, options) => parts.push({ faces, options });

    // Portico
    for (const x of COLUMN_X) {
        const y = COLUMN_Y;
        add(box([x - 20, y - 20, 14], [x + 20, y + 20, 188], { all: M.concrete, top: null, bottom: null }));
        add(box([x - 27, y - 27, 0], [x + 27, y + 27, 14], { all: M.dark, bottom: null }));
        add(box([x - 25, y - 25, 188], [x + 25, y + 25, 200], { all: M.bronze, top: null }));
    }
    add(box([COURT, COURT, 0], [COURT + 48, COURT + 48, 232], { all: M.concrete, top: null, bottom: null }));
    add(box([-COURT, COURT, 200], [COURT, COURT + 48, 232], { all: M.concrete, top: null }));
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
        add(box([x - h, WALL + d, 0], [x + h, WALL + d + 8, t], { all: M.plaster, top: null, bottom: null, north: null, east: null, west: null }));
        for (let s = x - h + 3; s < x + h - 4; s += 8) add(box([s, WALL + d - 2, 0], [s + 4, WALL + d, t - 8], { all: M.timber, north: null, bottom: null }));
        add(box([x - h, WALL + d - 3, t - 8], [x + h, WALL + d, t - 5], { all: M.warm, north: null, east: null, west: null }));
        add(box([x - h, WALL + 24, t], [x + h, WALL + d, t + 8], { all: M.dark, top: null, side: null }));
        for (const s of [-1, 1]) {
            const at = (near, far, y0, z0, y1, z1, mats) => add(box([Math.min(x + s * near, x + s * far), y0, z0], [Math.max(x + s * near, x + s * far), y1, z1], mats));
            // Deep outer blade with a thin bronze reveal inside it
            at(h + 3, h + 7, WALL - 13, 0, WALL, t + 7, { all: M.dark, bottom: null, north: null });
            at(h, h + 3, WALL - 8, 0, WALL + 2, t + 3, { all: M.bronze, bottom: null, north: null });
            // Leaf folded back against the side of the passage
            at(h - 3, h, WALL + 6, 1, WALL + 48, t - 2, { all: M.timber, bottom: null });
            for (let y = WALL + 9; y < WALL + 44; y += 7) at(h - 4.5, h - 3, y, 6, y + 4, t - 7, { all: M.timber, bottom: null });
            at(h - 7, h - 5.5, WALL + 10, 38, WALL + 11.5, 92, M.bronze);
            for (const z of [44, 84]) at(h - 5.5, h - 3, WALL + 10, z, WALL + 11.5, z + 2, M.bronze);
        }
        add(box([x - h - 3, WALL - 13, t + 3], [x + h + 3, WALL, t + 7], { all: M.dark, north: null, east: null, west: null }));
        add(box([x - h, WALL - 8, t], [x + h, WALL + 2, t + 3], { all: M.bronze, north: null, east: null, west: null }));
        add(box([x - h + 8, WALL - 3, t + 14], [x + h - 8, WALL, t + 17], { all: M.warm, north: null }));
    }

    // Upper storey
    add(box([-COURT - 48, COURT, 232], [COURT, COURT + 48, 440], { all: M.stucco, bottom: null, top: null, north: null }));
    add(box([-COURT - 48, COURT - 8, 232], [COURT - 8, COURT, 246], { all: M.concrete, north: null }));
    add(box([-COURT - 48, COURT - 18, 440], [COURT - 18, COURT + 48, 456], { all: M.concrete, north: null, top: null }));
    add(box([-COURT - 48, COURT - 22, 456], [COURT - 22, COURT + 48, 462], M.dark));
    WINDOW_X.forEach((x, i) => windowBay(add, x, (i * 5 + side * 3) % 7));
    return parts;
}

function court() {
    const c = COURT + 48, out = [];
    const add = (faces, options) => out.push({ faces, options });
    add(box([-c, -c, -16], [c, c, 0], { all: M.paving, side: null, bottom: null }));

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

/** Sinks into the floor for training on level ground. */
function movingPlatform() {
    const { radius: r, height: h, lip } = PLATFORM;
    return entity("func_movelinear", {
        origin: [0, 0, h / 2],
        targetname: "platform",
        ...MOVES_DOWN,
        speed: 120,
        movedistance: h - lip,
        meshes: [
            prism(8, r + 48, 0, h / 3, { all: M.plinth, bottom: null }),
            prism(8, r + 24, h / 3, (2 * h) / 3, { all: M.plinth, bottom: null }),
            prism(8, r, (2 * h) / 3, h, { side: M.concrete, top: M.inlay, bottom: null }),
            prism(8, r + 1.5, h - 8, h - 5, M.accent),
        ].map((faces) => mesh(faces)),
    });
}

/** Covers sink into the floor when opened. Drawn raised so the probe lighting is sampled where players see them. */
function movingCovers() {
    const { width, depth, height } = COVER, w = width / 2, d = depth / 2;
    return COVERS.map((cover) => {
        const place = (faces) => {
            const turned = turn(faces, cover.side);
            return mesh(turned.map((f) => ({ ...f, points: f.points.map(([x, y, z]) => [x + cover.x, y + cover.y, z]) })));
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

function platformClip() {
    const inner = PLATFORM.clip, outer = inner + 12, z0 = 0, z1 = PLATFORM.height + 200;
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

function lighting() {
    return [
        // Turned so the painted sun sits where light_environment shines from.
        entity("env_sky", { origin: [0, 0, 300], angles: [0, 112, 0], targetname: "sky", StartDisabled: 0, skyname: "materials/skybox/sky_de_overpass_01.vmat", tint_color: "255 255 255", brightnessscale: "1.0" }),
        entity("light_environment", {
            origin: [0, 0, 320], angles: [46, 62, 0], enabled: 1, color: "255 232 200", brightness: "2.5", range: 512, castshadows: 1, nearclipplane: 1,
            shadowpriority: -1, style: 0, fademindist: -250, fademaxdist: 1250, rendertocubemaps: 1, bouncescale: "1.0", renderdiffuse: 1, renderspecular: 1,
            rendertransmissive: 1, directlight: 1, indirectlight: 1, angulardiameter: "0.6", cascadecrossfade: "0.1", cascadedistancefade: "0.05",
            skycolor: "226 232 244", skyintensity: "1.2", skytexture: "sky", skytexturescale: "1.0", skyambientbounce: "0 0 0", sunlightminbrightness: 32,
            skydirectlight: 1, skybouncescale: "1.0", brightnessscale: "1.0", ambient_occlusion: 0, baked_light_indexing: 1, minroughness: 0, clientSideEntity: 1,
        }),
        entity("env_combined_light_probe_volume", {
            origin: [0, 0, 120], StartDisabled: 0, bakenearz: "2.0", bakefarz: "4096.0", moveable: 0, box_mins: "-1130 -1130 -118", box_maxs: "1130 1130 340",
            voxel_size: "48.0", flood_fill: 1, voxelize: 1, light_probe_volume_from_cubemap: 0, storage: -1, indoor_outdoor_level: 0,
            edge_fade_dists: "0 32 0", clientSideEntity: 1,
        }),
        entity("post_processing_volume", {
            origin: [0, 0, 200], StartDisabled: 0, spawnflags: 4097, postprocessing: "postprocess/aim_reflex.vpost", master: 1,
            minexposure: "1.0", maxexposure: "1.0", enableexposure: 1, fadetime: "1.0", exposurespeedup: 1, exposurespeeddown: 1,
            meshes: [mesh(box([-64, -64, 180], [64, 64, 220], mat("tools_postprocess_volume", 64)))],
        }),
    ];
}

const prop = (model, origin, { yaw = 0, scale = 1, solid = 0 } = {}) =>
    entity("prop_static", { origin, angles: [0, yaw, 0], scales: [scale, scale, scale], model: `models/${model}.vmdl`, skin: "default", solid, disableshadows: 0, bakelighting: 1 });

function greenery() {
    const trees = ["props/de_dust/hr_dust/foliage/olive_tree_01", "props/de_dust/hr_dust/foliage/olive_tree_02", "props/de_dust/hr_dust/foliage/olive_tree_03", "props/de_dust/hr_dust/foliage/olive_tree_01b"];
    const cypress = [0, 1, 2, 3].flatMap((side) => [-860, -350, -240, 230, 720, 850].map((x, i) => {
        const p = rotate({ x, y: WALL + 170 + (i % 2) * 60 }, side);
        return prop(`foliage/trees/cypress_02/cypress02_large_${"abc"[(i + side) % 3]}`, [p.x, p.y, -30], { yaw: side * 50 + i * 77, scale: 1.65 + (i % 3) * 0.2 });
    }));
    const shrubs = [0, 1, 2, 3].flatMap((side) => [[636, 640], [724, 646], [640, 724], [722, 722]].map(([x, y], i) => {
        const p = rotate({ x, y }, side);
        return prop(`de_inferno/imported/imported_viburnum_davidii_bush_0${(i + side) % 3 + 1}`, [p.x, p.y, 24], { yaw: side * 40 + i * 110, scale: 0.6 });
    }));
    return [...cypress, ...shrubs, ...[0, 1, 2, 3].map((side) => {
        const p = rotate({ x: 680, y: 680 }, side);
        return prop(trees[side], [p.x, p.y, 24], { yaw: side * 97 });
    })];
}

function porticoLights() {
    return [0, 1, 2, 3].flatMap((side) => BAY_X.map((x) => {
        const p = rotate({ x, y: COURT + 104 }, side);
        return entity("light_rect", {
            origin: [p.x, p.y, 206], angles: [90, side * 90, 0], enabled: 1, directlight: 1, brightness_units: 1, brightness_lumens: 1500, colormode: 0,
            color: "255 206 150", range: 420, skirt: "0.1", shape: 0, size_params: "40 6 0", castshadows: 1, bouncelight: 1, bouncescale: "1.0",
        });
    }));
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
    for (let i = 0; i < 4; i++)
        out.push(entity("info_player_counterterrorist", { origin: [(i % 2) * 64 - 32, Math.floor(i / 2) * 64 - 32, PLATFORM.height + 8], angles: [0, 90, 0], priority: 0, enabled: 1 }));
    // Bots are moved to a lane the moment they appear.
    for (let i = 0; i < BOTS.max; i++)
        out.push(entity("info_player_terrorist", { origin: [i * 128 - 576, WALL - 50, 8], angles: [0, 270, 0], priority: 0, enabled: 1 }));
    return out;
}

export function buildArena() {
    const parts = [...court(), ...[0, 1, 2, 3].flatMap((side) => facade(side).map((p) => ({ ...p, faces: turn(p.faces, side) })))];
    return mapDocument([
        ...parts.map((p) => mesh(p.faces, p.options)),
        ...platformClip(),
        movingPlatform(),
        ...movingCovers(),
        ...greenery(),
        ...porticoLights(),
        ...portalLights(),
        ...spawns(),
        ...lighting(),
        entity("info_map_parameters", { origin: [0, 0, 64], buying: 3, bombradius: 500, petpopulation: 0, botmaxvisiondistance: -1 }),
        entity("point_nav_walkable", { origin: [260, 0, 16] }),
        ...[["sound_hit", "AimReflex.Hit"], ["sound_head", "AimReflex.Headshot"]].map(([targetname, soundName]) =>
            entity("point_soundevent", { origin: [0, 0, 96], targetname, soundName, startOnSpawn: 0, toLocalPlayer: 1, stopOnNew: 1, saveAndRestore: 0, entityIndexSelection: 0 })),
        entity("point_script", { origin: [0, 0, 128], targetname: "arena_script", cs_script: "maps/scripts/arena.vjs" }),
        entity("custom_hud_layout", { origin: [0, 0, 144], targetname: "arena_hud", layout: "panorama/layout/custom_game/arena.vxml", observable: 0 }),
    ], { position: [-700, -500, 420], lookat: [0, 0, 60] });
}
