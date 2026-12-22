import { t, el } from "./dmx.mjs";

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalize = (a) => {
    const l = Math.hypot(...a);
    return [a[0] / l, a[1] / l, a[2] / l];
};

/** Newell's method, so slightly non-planar or concave input still yields a usable normal. */
function faceNormal(pts) {
    const n = [0, 0, 0];
    for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        n[0] += (a[1] - b[1]) * (a[2] + b[2]);
        n[1] += (a[2] - b[2]) * (a[0] + b[0]);
        n[2] += (a[0] - b[0]) * (a[1] + b[1]);
    }
    return normalize(n);
}

/** World-aligned axes: U follows the wall, V points down so textures stand upright. */
function worldAxes(n) {
    if (Math.abs(n[2]) > 0.7) return [[1, 0, 0], [0, -1, 0]];
    const u = normalize(cross([0, 0, 1], n));
    return [u, normalize(cross(u, n)).map((c, i, v) => (v[2] > 0 ? -c : c))];
}

const stream = (name, type, data, flags, location = 0, standard = name) =>
    el("CDmePolygonMeshDataStream", {
        name: t("string", `${name}:0`),
        standardAttributeName: t("string", standard),
        semanticName: t("string", name),
        semanticIndex: t("int", 0),
        vertexBufferLocation: t("int", location),
        dataStateFlags: t("int", flags),
        subdivisionBinding: t("element", ""),
        data: t(type, data),
    });
const dataArray = (size, streams) =>
    el("CDmePolygonMeshDataArray", { size: t("int", size), streams: t("element_array", streams) });

/**
 * Builds Hammer's half-edge mesh.
 * faces: [{ points: [[x,y,z]...] counter-clockwise seen from outside, material, size (units per texture repeat),
 *           shift?: [u,v] in units, rotate?: degrees }]
 */
export function buildMeshData(faces) {
    const verts = [], vertIndex = new Map();
    const weld = (p) => {
        const key = p.map((c) => Math.round(c * 64)).join();
        if (!vertIndex.has(key)) {
            vertIndex.set(key, verts.length);
            verts.push(p);
        }
        return vertIndex.get(key);
    };

    const materials = [];
    const half = []; // { to, face, next, uv, normal, tangent }
    const pairOf = new Map();
    const faceEdge = [], faceMat = [], axisU = [], axisV = [], texScale = [];

    faces.forEach((f, fi) => {
        const ids = f.points.map(weld);
        const n = faceNormal(f.points);
        let [u, v] = worldAxes(n);
        if (f.rotate) {
            const r = (f.rotate * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
            [u, v] = [u.map((x, i) => x * c + v[i] * s), v.map((x, i) => x * c - u[i] * s)];
        }
        const size = f.size ?? 256, shift = f.shift ?? [0, 0];
        if (!materials.includes(f.material)) materials.push(f.material);
        faceMat.push(materials.indexOf(f.material));
        axisU.push([...u, shift[0]]);
        axisV.push([...v, shift[1]]);
        texScale.push([size / 1024, size / 1024]);

        const loop = ids.map((from, i) => {
            const to = ids[(i + 1) % ids.length];
            if (from === to) throw new Error(`Degenerate edge in face ${fi} (${f.material})`);
            let e = pairOf.get(`${from},${to}`);
            if (e === undefined) {
                e = half.length;
                half.push({ to, face: -1 }, { to: from, face: -1 });
                pairOf.set(`${from},${to}`, e);
                pairOf.set(`${to},${from}`, e + 1);
            }
            if (half[e].face !== -1) throw new Error(`Non-manifold edge in face ${fi} (${f.material})`);
            const p = verts[to];
            const w = cross(n, u);
            Object.assign(half[e], {
                face: fi,
                uv: [(dot(p, u) + shift[0]) / size, (dot(p, v) + shift[1]) / size],
                normal: n,
                tangent: [...u, dot(w, v) > 0 ? 1 : -1],
            });
            return e;
        });
        loop.forEach((e, i) => (half[e].next = loop[(i + 1) % loop.length]));
        faceEdge.push(loop[0]);
    });

    // Hammer needs open edges linked into boundary loops as well.
    const boundaryFrom = new Map();
    half.forEach((h, e) => h.face === -1 && boundaryFrom.set(half[e ^ 1].to, e));
    half.forEach((h) => {
        if (h.face === -1) h.next = boundaryFrom.get(h.to);
    });

    const vertexEdge = new Array(verts.length).fill(-1);
    half.forEach((h, e) => {
        const from = half[e ^ 1].to;
        if (vertexEdge[from] === -1 || h.face === -1) vertexEdge[from] = e;
    });

    const n = half.length, range = (k) => Array.from({ length: k }, (_, i) => i);
    return el("CDmePolygonMesh", {
        name: t("string", "meshData"),
        vertexEdgeIndices: t("int_array", vertexEdge),
        vertexDataIndices: t("int_array", range(verts.length)),
        edgeVertexIndices: t("int_array", half.map((h) => h.to)),
        edgeOppositeIndices: t("int_array", range(n).map((e) => e ^ 1)),
        edgeNextIndices: t("int_array", half.map((h) => h.next)),
        edgeFaceIndices: t("int_array", half.map((h) => h.face)),
        edgeDataIndices: t("int_array", range(n).map((e) => e >> 1)),
        edgeVertexDataIndices: t("int_array", range(n)),
        faceEdgeIndices: t("int_array", faceEdge),
        faceDataIndices: t("int_array", range(faces.length)),
        materials: t("string_array", materials),
        vertexData: dataArray(verts.length, [stream("position", "vector3_array", verts, 3)]),
        faceVertexData: dataArray(n, [
            stream("texcoord", "vector2_array", half.map((h) => h.uv ?? [0, 0]), 1),
            stream("normal", "vector3_array", half.map((h) => h.normal ?? [0, 0, 0]), 1),
            stream("tangent", "vector4_array", half.map((h) => h.tangent ?? [0, 0, 0, 0]), 1),
        ]),
        edgeData: dataArray(n / 2, [stream("flags", "int_array", new Array(n / 2).fill(0), 3)]),
        faceData: dataArray(faces.length, [
            stream("textureScale", "vector2_array", texScale, 0),
            stream("textureAxisU", "vector4_array", axisU, 0),
            stream("textureAxisV", "vector4_array", axisV, 0),
            stream("materialindex", "int_array", faceMat, 8),
            stream("flags", "int_array", new Array(faces.length).fill(0), 3),
            stream("lightmapScaleBias", "int_array", new Array(faces.length).fill(0), 1),
        ]),
        subdivisionData: el("CDmePolygonMeshSubdivisionData", {
            subdivisionLevels: t("int_array", new Array(n).fill(0)),
            streams: t("element_array", []),
        }),
    });
}
