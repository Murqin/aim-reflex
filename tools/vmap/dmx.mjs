import { randomUUID } from "node:crypto";

/** Attribute value tagged with its DMX type. */
export const t = (type, value) => ({ type, value });
/** DMX element; attribute order is preserved in the output. */
export const el = (type, attrs) => ({ element: type, attrs });

const num = (n) => {
    const r = Math.round(n * 1e6) / 1e6;
    return Object.is(r, -0) ? "0" : String(r);
};
const scalar = (v) => {
    if (typeof v === "number") return num(v);
    if (Array.isArray(v)) return v.map(num).join(" ");
    if (typeof v === "boolean") return v ? "1" : "0";
    return String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
};

function writeElement(e, indent, out) {
    out.push(`${indent}{`);
    const inner = indent + "\t";
    out.push(`${inner}"id" "elementid" "${randomUUID()}"`);
    for (const [name, attr] of Object.entries(e.attrs)) {
        if (attr.element) {
            out.push(`${inner}"${name}" "${attr.element}"`);
            writeElement(attr, inner, out);
        } else if (attr.type === "element_array") {
            out.push(`${inner}"${name}" "element_array" `, `${inner}[`);
            attr.value.forEach((child, i) => {
                out.push(`${inner}\t"${child.element}"`);
                writeElement(child, inner + "\t", out);
                if (i < attr.value.length - 1) out[out.length - 1] += ",";
            });
            out.push(`${inner}]`);
        } else if (attr.type.endsWith("_array")) {
            out.push(`${inner}"${name}" "${attr.type}" `, `${inner}[`);
            attr.value.forEach((v, i) =>
                out.push(`${inner}\t"${scalar(v)}"${i < attr.value.length - 1 ? "," : ""}`));
            out.push(`${inner}]`);
        } else {
            out.push(`${inner}"${name}" "${attr.type}" "${scalar(attr.value)}"`);
        }
    }
    out.push(`${indent}}`);
}

/** Serializes top-level elements as keyvalues2; dmxconvert turns this into Hammer's binary form. */
export function serialize(format, version, elements) {
    const out = [`<!-- dmx encoding keyvalues2 4 format ${format} ${version} -->`];
    for (const e of elements) {
        out.push(`"${e.element}"`);
        writeElement(e, "", out);
        out.push("");
    }
    return out.join("\r\n");
}
