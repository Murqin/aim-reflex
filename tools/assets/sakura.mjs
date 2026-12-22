// Grows cherry trees and paints their blossoms. CS2 ships no such tree, and scanned or AI-made meshes turn foliage into heavy blobs.
import fs from "node:fs";
import path from "node:path";
import { canvas, random } from "./images.mjs";

const CONTENT = path.resolve(import.meta.dirname, "../../addon/content");
const PINK = [246, 196, 212];

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Five notched petals around a dark pink heart. `light` dims flowers that lie deeper in the cluster. */
function flower(r, radius, light) {
    const turn = r.between(0, Math.PI * 2), squash = r.between(0.62, 1), tilt = r.between(0, Math.PI), pale = r.between(0, 1);
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    return (dx, dy) => {
        const u = dx * cos + dy * sin, v = (-dx * sin + dy * cos) / squash;
        const d = Math.hypot(u, v) / radius, angle = Math.atan2(v, u) + turn;
        const sector = ((angle / (Math.PI * 2)) * 5 + 50) % 1, off = Math.abs(sector - 0.5) * 2;
        const edge = 0.98 - 0.42 * off ** 3 - (off < 0.16 ? 0.13 * (1 - off / 0.16) : 0);
        if (d > edge) return undefined;
        let c = mix([238, 150, 180], mix([252, 214, 226], [255, 238, 242], pale), Math.min(1, d * 1.35));
        if (d < 0.17) c = [186, 62, 98];
        else if (d < 0.42 && Math.abs(((angle * 15) / Math.PI) % 2) < 0.35) c = [214, 120, 120];
        const vein = 1 - 0.12 * off ** 2;
        return c.map((x) => x * light * vein);
    };
}

function paintBlossoms() {
    const cell = 512, sheet = canvas(cell * 2, PINK), r = random(7);
    for (let k = 0; k < 4; k++) {
        const ox = (k % 2) * cell + cell / 2, oy = Math.floor(k / 2) * cell + cell / 2;
        for (let twig = 0; twig < 6; twig++) {
            const a = r.between(0, Math.PI * 2), length = r.between(90, 190);
            for (let t = 0; t < length; t += 2) sheet.stamp(ox + Math.cos(a) * t, oy + Math.sin(a) * t, 3, (x, y) => (Math.hypot(x, y) < 2.6 ? [84, 58, 52] : undefined));
        }
        const count = 95;
        for (let i = 0; i < count; i++) {
            const a = r.between(0, Math.PI * 2), radius = r.between(26, 40), reach = Math.sqrt(r.next()) * (cell / 2 - radius - 6);
            sheet.stamp(ox + Math.cos(a) * reach, oy + Math.sin(a) * reach, radius, flower(r, radius, 0.7 + 0.32 * (i / count)));
        }
    }
    sheet.save(`${CONTENT}/materials/aim_reflex/sakura_blossom`);
}

/** Fallen petals, dense in the middle and thinning out towards the edge. */
function paintPetals() {
    const size = 1024, sheet = canvas(size, PINK), r = random(11);
    for (let i = 0; i < 1500; i++) {
        const a = r.between(0, Math.PI * 2), reach = r.next() ** 0.75 * (size / 2 - 16), turn = r.between(0, Math.PI * 2), length = r.between(7, 12), light = r.between(0.86, 1);
        const cos = Math.cos(turn), sin = Math.sin(turn), pale = r.between(0, 1);
        sheet.stamp(size / 2 + Math.cos(a) * reach, size / 2 + Math.sin(a) * reach, length, (dx, dy) => {
            const u = (dx * cos + dy * sin) / length, v = (-dx * sin + dy * cos) / (length * 0.62);
            if (u * u + v * v > 1 || (u > 0.62 && Math.abs(v) < (u - 0.62) * 1.4)) return undefined;
            return mix([240, 160, 188], mix([250, 206, 220], [255, 234, 240], pale), (u + 1) / 2).map((x) => x * light);
        });
    }
    sheet.save(`${CONTENT}/materials/aim_reflex/sakura_petals`);
}

const add = (a, b, t = 1) => a.map((v, i) => v + b[i] * t);
const unit = (a) => {
    const l = Math.hypot(...a) || 1;
    return a.map((v) => v / l);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function growTree(seed, trunk = 74) {
    const r = random(seed), parts = { bark: [], blossom: [] }, tips = [];
    const wobble = (amount) => [r.between(-amount, amount), r.between(-amount, amount), r.between(-amount, amount)];

    /** A tapered tube along a slightly crooked path. */
    function limb(start, direction, length, radius, level) {
        const steps = level === 0 ? 5 : 4, sides = [9, 7, 5, 4][level];
        let at = start, heading = direction, previous, travelled = 0;
        const path = [{ at, radius: level === 0 ? radius * 1.5 : radius }];
        for (let s = 1; s <= steps; s++) {
            // Cherry limbs leave the trunk steeply, then level out into a wide umbrella.
            heading = unit(add(add(heading, wobble(0.22)), [0, 0, level === 0 ? 0.1 : heading[2] > 0.25 ? -0.14 : 0.05]));
            at = add(at, heading, length / steps);
            path.push({ at, radius: radius * (1 - (0.45 * s) / steps), heading });
        }
        path.forEach((p, s) => {
            const axis = unit(s ? p.heading : direction), side = unit(cross(axis, Math.abs(axis[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), up = cross(axis, side);
            const ring = Array.from({ length: sides + 1 }, (_, i) => {
                const a = (i / sides) * Math.PI * 2, n = add(side.map((v) => v * Math.cos(a)), up, Math.sin(a));
                return { p: add(p.at, n, p.radius), n, uv: [(i / sides) * Math.max(1, Math.round(p.radius / 5)), travelled / 48] };
            });
            if (previous) for (let i = 0; i < sides; i++) parts.bark.push([previous[i], ring[i], ring[i + 1], previous[i + 1]]);
            previous = ring;
            travelled += length / steps;
        });
        if (level >= 2) for (const p of path.slice(level === 2 ? 2 : 1)) tips.push(p.at);
        if (level === 3) return;
        const children = [r.between(4, 6), r.between(3, 5), r.between(3, 4)][level] | 0, spin = r.between(0, Math.PI * 2);
        for (let k = 0; k < children; k++) {
            const from = path[level === 0 ? steps : Math.max(1, steps - (k % 3))], a = spin + (k / children) * Math.PI * 2 + r.between(-0.35, 0.35);
            const outward = [Math.cos(a), Math.sin(a), 0], spread = [0.95, 0.85, 0.9][level];
            const next = unit(add(from.heading.map((v) => v * (1 - spread * 0.55)), add(outward, [0, 0, level === 0 ? 0.75 : 0.18]), spread));
            limb(from.at, next, (level === 0 ? 74 : length) * [r.between(1.1, 1.35), r.between(0.6, 0.78), r.between(0.55, 0.7)][level], from.radius * [0.62, 0.6, 0.55][level], level + 1);
        }
    }
    limb([0, 0, -6], unit([r.between(-0.12, 0.12), r.between(-0.12, 0.12), 1]), trunk, 9.5, 0);

    const heart = tips.reduce((s, t) => add(s, t, 1 / tips.length), [0, 0, 0]);
    for (const tip of tips)
        for (let k = 0; k < 2; k++) {
            const center = add(tip, wobble(9)), half = r.between(17, 27), cell = Math.floor(r.next() * 4);
            // Turned mostly towards the horizon: seen from the court, cards facing up would show as thin spikes.
            const facing = unit([r.between(-1, 1), r.between(-1, 1), r.between(-0.35, 0.35)]), side = unit(cross(facing, [0.01, 0.02, 1])), up = cross(side, facing);
            // Lit as one soft canopy: normals follow the crown, not the individual card.
            const n = unit(add(unit(add(center, heart, -1)), [0, 0, 0.45]));
            const u = (cell % 2) / 2, v = Math.floor(cell / 2) / 2;
            parts.blossom.push([[-1, -1, 0, 0.5], [1, -1, 0.5, 0.5], [1, 1, 0.5, 0], [-1, 1, 0, 0]].map(([a, b, du, dv]) => ({
                p: add(add(center, side, a * half), up, b * half), n, uv: [u + du, v + dv],
            })));
        }
    return parts;
}

function writeObj(name, parts) {
    // The importer reads OBJ files as Y-up.
    const lines = [], f = (v) => v.toFixed(4), upright = ([x, y, z]) => [x, z, -y];
    let index = 1;
    for (const [part, quads] of Object.entries(parts)) {
        const faces = [];
        for (const quad of quads) {
            for (const { p, n, uv } of quad) lines.push(`v ${upright(p).map(f).join(" ")}`, `vt ${f(uv[0])} ${f(1 - uv[1])}`, `vn ${upright(n).map(f).join(" ")}`);
            faces.push(`f ${quad.map((_, i) => `${index + i}/${index + i}/${index + i}`).join(" ")}`);
            index += quad.length;
        }
        lines.push(`usemtl ${part}`, ...faces);
    }
    fs.mkdirSync(`${CONTENT}/models/aim_reflex`, { recursive: true });
    fs.writeFileSync(`${CONTENT}/models/aim_reflex/${name}.obj`, lines.join("\n") + "\n");
    console.log(name, Object.entries(parts).map(([k, q]) => `${k} ${q.reduce((sum, f) => sum + f.length - 2, 0)} tris`).join(", "));
}

function writeModel(name) {
    const remap = (from, to) => `{ from = "${from}" to = "${to}" },`;
    fs.writeFileSync(`${CONTENT}/models/aim_reflex/${name}.vmdl`, `<!-- kv3 encoding:text:version{e21c7f3c-8a33-41c5-9977-a76d3a32aa0d} format:modeldoc36:version{972dada4-b828-45a4-bb93-7795cf0585da} -->
{
	rootNode =
	{
		_class = "RootNode"
		children =
		[
			{
				_class = "MaterialGroupList"
				children =
				[
					{
						_class = "DefaultMaterialGroup"
						remaps =
						[
							${remap("bark.vmat", "materials/models/props/de_nuke/hr_nuke/foliage/beech_bark_01.vmat")}
							${remap("blossom.vmat", "materials/aim_reflex/sakura_blossom.vmat")}
							${remap("petal.vmat", "materials/aim_reflex/sakura_petal.vmat")}
						]
						use_global_default = false
						global_default_material = ""
					},
				]
			},
			{
				_class = "RenderMeshList"
				children =
				[
					{
						_class = "RenderMeshFile"
						name = "${name}"
						filename = "models/aim_reflex/${name}.obj"
						import_translation = [ 0.0, 0.0, 0.0 ]
						import_rotation = [ 0.0, 0.0, 0.0 ]
						import_scale = 1.0
						align_origin_x_type = "None"
						align_origin_y_type = "None"
						align_origin_z_type = "None"
						parent_bone = ""
						import_filter =
						{
							exclude_by_default = false
							exception_list = [  ]
						}
					},
				]
			},
		]
		model_archetype = "static_prop_model"
		primary_associated_entity = "prop_static"
		anim_graph_name = ""
		base_model_name = ""
	}
}
`);
}

/** One cupped petal, notched at the tip, drawn by the falling-petal particle. */
function petal() {
    const outline = [[0, -1], [0.45, -0.6], [0.62, 0.1], [0.4, 0.8], [0, 0.6]], size = 4.4;
    const at = ([x, y]) => ({ p: [x * size, y * size, (x * x * 0.9 + y * y * 0.35) * size], n: unit([-x * 0.9, -y * 0.5, 1]), uv: [0.5, 0.5] });
    const half = (sign) => outline.slice(0, -1).map((o, i) => [at([0, 0]), at([o[0] * sign, o[1]]), at([outline[i + 1][0] * sign, outline[i + 1][1]])]).map((t) => (sign > 0 ? t : [t[0], t[2], t[1]]));
    return { petal: [...half(1), ...half(-1)] };
}

function writePetalFall() {
    const range = (field, min, max, extra = "") => `{ _class = "C_INIT_InitFloat" m_InputValue = { m_nType = "PF_TYPE_RANDOM_UNIFORM" m_flRandomMin = ${min} m_flRandomMax = ${max} m_nRandomMode = "PF_RANDOM_MODE_CONSTANT" ${extra} } m_nOutputField = ${field} },`;
    const sway = (field, rate) => `{ _class = "C_OP_OscillateScalar" m_nField = ${field} m_RateMin = -${rate} m_RateMax = ${rate} m_FrequencyMin = 0.15 m_FrequencyMax = 0.6 },`;
    fs.mkdirSync(`${CONTENT}/particles/aim_reflex`, { recursive: true });
    fs.writeFileSync(`${CONTENT}/particles/aim_reflex/petal_fall.vpcf`, `<!-- kv3 encoding:text:version{e21c7f3c-8a33-41c5-9977-a76d3a32aa0d} format:generic:version{7412167c-06e9-4698-aff2-e63eb59037e7} -->
{
	_class = "CParticleSystemDefinition"
	m_nBehaviorVersion = 12
	m_nMaxParticles = 110
	m_flMaximumSimTime = 0.0
	m_flPreSimulationTime = 8.0
	m_BoundingBoxMin = [ -400.0, -400.0, -220.0 ]
	m_BoundingBoxMax = [ 400.0, 400.0, 200.0 ]
	m_Emitters = [ { _class = "C_OP_ContinuousEmitter" m_flEmitRate = 12.0 }, ]
	m_Initializers =
	[
		{ _class = "C_INIT_CreateWithinSphereTransform" m_fRadiusMin = 20.0 m_fRadiusMax = 185.0 m_vecDistanceBias = [ 1.0, 1.0, 0.25 ] m_LocalCoordinateSystemSpeedMin = [ -14.0, -14.0, -26.0 ] m_LocalCoordinateSystemSpeedMax = [ 14.0, 14.0, -14.0 ] },
		${range(1, "6.0", "9.0")}
		${range(3, "0.7", "1.15")}
		${range(4, "0.0", "360.0")}
		${range(12, "0.0", "360.0")}
		${range(20, "0.0", "360.0")}
	]
	m_Operators =
	[
		{ _class = "C_OP_BasicMovement" m_Gravity = [ 0.0, 0.0, -7.0 ] m_fDrag = 0.012 },
		{ _class = "C_OP_InterpolateRadius" m_flStartTime = 0.92 m_flEndTime = 1.0 m_flStartScale = 1.0 m_flEndScale = 0.0 },
		${sway(4, "140.0")}
		${sway(12, "90.0")}
		${sway(20, "140.0")}
		{ _class = "C_OP_Decay" },
	]
	m_ForceGenerators = [ { _class = "C_OP_RandomForce" m_MinForce = [ -34.0, -34.0, -4.0 ] m_MaxForce = [ 46.0, 46.0, 10.0 ] }, ]
	m_Renderers =
	[
		{ _class = "C_OP_RenderModels" m_ModelList = [ { m_model = resource:"models/aim_reflex/petal.vmdl" }, ] m_bSuppressTint = true m_bDisableShadows = true },
	]
}
`);
}

paintBlossoms();
paintPetals();
writeObj("petal", petal());
writeModel("petal");
writePetalFall();
["sakura_01", "sakura_02", "sakura_03"].forEach((name, i) => {
    writeObj(name, growTree(41 + i * 17));
    writeModel(name);
});
// Seen over the roofs, so these need a long trunk below the crown.
["sakura_tall_01", "sakura_tall_02"].forEach((name, i) => {
    writeObj(name, growTree(90 + i * 23, 190));
    writeModel(name);
});
