import { Instance } from "cs_script/point_script";

/** Every character the game itself ships, by faction. The suffixes are what follows the faction in the file name. */
const FACTIONS = {
    ct: { ctm_diver: "_varianta _variantb _variantc", ctm_fbi: " _varianta _variantb _variantc _variantd _variante _variantf _variantg _varianth", ctm_gendarmerie: "_varianta _variantb _variantc _variantd _variante", ctm_sas: " _variantf _variantg", ctm_st6: "_variante _variantg _varianti _variantj _variantk _variantl _variantm _variantn", ctm_swat: "_variante _variantf _variantg _varianth _varianti _variantj _variantk" },
    t: { tm_balkan: "_variantf _variantg _varianth _varianti _variantj _variantk _variantl", tm_jungle_raider: "_varianta _variantb _variantb2 _variantc _variantd _variante _variantf _variantf2", tm_leet: "_varianta _variantb _variantc _variantd _variante _variantf _variantg _varianth _varianti _variantj", tm_phoenix: " _varianta _variantb _variantc _variantd _variantf _variantg _varianth _varianti", tm_professional: "_varf _varf1 _varf2 _varf3 _varf4 _varf5 _varg _varh _vari _varj" },
};
const modelPath = (faction, suffix = "") => `agents/models/${faction}/${faction}${suffix}.vmdl`;
export const AGENTS = Object.fromEntries(Object.entries(FACTIONS).map(([team, factions]) => [team, Object.entries(factions).flatMap(([faction, suffixes]) => suffixes.split(" ").map((s) => modelPath(faction, s)))]));
export const STANDARD = { ct: modelPath("ctm_sas"), t: modelPath("tm_phoenix") };

const downloads = new Map();
/** Characters of the current run, and those of the run before it that are loaded already. Only as many as there are bots, because each one takes a moment to load. */
let cast = [], earlier = [], turn = 0;

function isReady(model) {
    if (!downloads.has(model)) downloads.set(model, Instance.Precache({ resources: [model] }));
    return downloads.get(model)?.IsLoadedForAll() ?? false;
}

export function castAgents(team, look, count) {
    const pool = [...AGENTS[team]];
    earlier = look === "agents" ? cast.filter((m) => pool.includes(m) && isReady(m)) : [];
    cast = look === "agents" ? Array.from({ length: count }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]) : [];
    cast.forEach(isReady);
    for (const [model, download] of downloads) {
        if (cast.includes(model) || earlier.includes(model)) continue;
        download?.Release();
        downloads.delete(model);
    }
}

/** Takes turns, so that two bots only look alike when there is no other choice. A character that is still loading is skipped. */
export function nextLook(team) {
    const ready = [...new Set([...cast.filter(isReady), ...earlier])];
    return ready.length ? ready[turn++ % ready.length] : STANDARD[team];
}
