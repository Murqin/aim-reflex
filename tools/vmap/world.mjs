import { t, el } from "./dmx.mjs";
import { buildMeshData } from "./mesh.mjs";

let nextId = 1;
const node = () => ({
    nodeID: t("int", ++nextId),
    referenceID: t("uint64", `0x${(0x1000000 + nextId).toString(16)}`),
});
const variables = { variableTargetKeys: t("string_array", []), variableNames: t("string_array", []) };
const transform = (origin, angles, scales = [1, 1, 1]) => ({
    origin: t("vector3", origin),
    angles: t("qangle", angles),
    scales: t("vector3", scales),
    transformLocked: t("bool", false),
    force_hidden: t("bool", false),
    editorOnly: t("bool", false),
});

export function mesh(faces, { castShadows = true, tint = [255, 255, 255, 255], smoothing = 40, physics = "default" } = {}) {
    return el("CMapMesh", {
        ...node(),
        children: t("element_array", []),
        ...variables,
        cubeMapName: t("string", ""),
        lightGroup: t("string", ""),
        visexclude: t("bool", false),
        disablemerging: t("bool", false),
        renderwithdynamic: t("bool", false),
        disableHeightDisplacement: t("bool", false),
        fademindist: t("float", -1),
        fademaxdist: t("float", 0),
        bakelighting: t("bool", true),
        precomputelightprobes: t("bool", true),
        renderToCubemaps: t("bool", true),
        emissiveLightingEnabled: t("bool", true),
        emissiveLightingBoost: t("float", 1),
        disableShadows: t("int", castShadows ? 0 : 1),
        lightingDummy: t("bool", false),
        smoothingAngle: t("float", smoothing),
        tintColor: t("color", tint),
        renderAmt: t("int", 255),
        physicsType: t("string", physics),
        physicsGroup: t("string", ""),
        physicsInteractsAs: t("string", ""),
        physicsInteractsWith: t("string", ""),
        physicsInteractsExclude: t("string", ""),
        meshData: buildMeshData(faces),
        physicsSimplificationOverride: t("bool", false),
        physicsSimplificationError: t("float", 0),
        ...transform([0, 0, 0], [0, 0, 0]),
    });
}

/** Meshes inside an entity keep world coordinates; `origin` is only the pivot. */
export function entity(classname, { origin = [0, 0, 0], angles = [0, 0, 0], scales, meshes = [], ...props } = {}) {
    const keys = { classname: t("string", classname) };
    for (const [k, v] of Object.entries(props)) keys[k] = t("string", Array.isArray(v) ? v.join(" ") : String(v));
    return el("CMapEntity", {
        ...node(),
        children: t("element_array", meshes),
        ...variables,
        relayPlugData: el("DmePlugList", {
            names: t("string_array", []),
            dataTypes: t("int_array", []),
            plugTypes: t("int_array", []),
            descriptions: t("string_array", []),
        }),
        connectionsData: t("element_array", []),
        entity_properties: el("EditGameClassProps", keys),
        hitNormal: t("vector3", [0, 0, 1]),
        isProceduralEntity: t("bool", false),
        ...transform(origin, angles, scales),
    });
}

function navData() {
    return el("CMapNavData", {
        ...node(),
        children: t("element_array", []),
        ...variables,
        navData: el("CDmeNavData", {
            name: t("string", "navData"),
            settingsUseProjectDefaults: t("bool", true),
        }),
        ...transform([0, 0, 0], [0, 0, 0]),
    });
}

export function mapDocument(children, camera = { position: [-600, -600, 500], lookat: [0, 0, 100] }) {
    const root = el("CMapRootElement", {
        isprefab: t("bool", false),
        editorbuild: t("int", 9806),
        editorversion: t("int", 400),
        itemFile: t("string", ""),
        defaultcamera: el("CStoredCamera", { position: t("vector3", camera.position), lookat: t("vector3", camera.lookat) }),
        "3dcameras": el("CStoredCameras", { activecamera: t("int", -1), cameras: t("element_array", []) }),
        world: el("CMapWorld", {
            nodeID: t("int", 1),
            referenceID: t("uint64", "0x0"),
            children: t("element_array", [navData(), ...children]),
            ...variables,
            relayPlugData: el("DmePlugList", {
                names: t("string_array", []),
                dataTypes: t("int_array", []),
                plugTypes: t("int_array", []),
                descriptions: t("string_array", []),
            }),
            connectionsData: t("element_array", []),
            entity_properties: el("EditGameClassProps", {
                classname: t("string", "worldspawn"),
                targetname: t("string", ""),
                skyname: t("string", "sky_day01_01"),
                startdark: t("string", "0"),
                startcolor: t("string", "0 0 0"),
                pvstype: t("string", "10"),
                newunit: t("string", "0"),
                maxpropscreenwidth: t("string", "-1"),
                minpropscreenwidth: t("string", "0"),
                baked_light_index_min: t("string", "0"),
                baked_light_index_max: t("string", "256"),
                max_lightmap_resolution: t("string", "0"),
                lightmap_queries: t("string", "1"),
            }),
            nextDecalID: t("int", 0),
            fixupEntityNames: t("bool", true),
            mapUsageType: t("string", "standard"),
            ...transform([0, 0, 0], [0, 0, 0]),
        }),
        visbility: el("CVisibilityMgr", {
            nodeID: t("int", 0),
            referenceID: t("uint64", "0x0"),
            children: t("element_array", []),
            ...variables,
            nodes: t("element_array", []),
            hiddenFlags: t("int_array", []),
            ...transform([0, 0, 0], [0, 0, 0]),
        }),
        mapVariables: el("CMapVariableSet", {
            variableNames: t("string_array", []),
            variableValues: t("string_array", []),
            variableTypeNames: t("string_array", []),
            variableTypeParameters: t("string_array", []),
            m_ChoiceGroups: t("element_array", []),
        }),
        rootSelectionSet: el("CMapSelectionSet", {
            children: t("element_array", []),
            selectionSetName: t("string", ""),
            selectionSetData: t("element", ""),
        }),
        m_ReferencedMeshSnapshots: t("element_array", []),
        m_bIsCordoning: t("bool", false),
        m_bCordonsVisible: t("bool", false),
        nodeInstanceData: t("element_array", []),
    });
    return [root];
}
