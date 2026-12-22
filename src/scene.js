import { Entities } from "cs_script/point_script";
import { COVERS } from "./layout.js";
import { hexToColor } from "./tint.js";

/** The materials of the mono map are plain greys, so one entity colour repaints everything and keeps the shading between surfaces. */
export function paintScene(settings) {
    if (settings.atmosphere !== "mono") return;
    const color = hexToColor(settings.tint);
    for (const name of ["mono_shell", "platform", ...COVERS.map((c) => c.name)])
        for (const entity of Entities.FindByName(name)) entity.SetColor({ ...color, a: 255 });
}
