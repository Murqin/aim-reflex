import fs from "node:fs";
import path from "node:path";

/**
 * cs_script rejects relative imports, so modules are concatenated in dependency order.
 * They share one scope afterwards: top-level names must be unique across src/.
 */
export function bundle(entry) {
    const seen = new Set(), engine = new Set(), bodies = [];
    const visit = (file) => {
        if (seen.has(file)) return;
        seen.add(file);
        const body = fs.readFileSync(file, "utf8")
            .replace(/^import\s*\{([^}]*)\}\s*from\s*"([^"]+)";?\r?\n/gm, (_, names, from) => {
                if (from.startsWith(".")) visit(path.resolve(path.dirname(file), from));
                else names.split(",").map((n) => n.trim()).filter(Boolean).forEach((n) => engine.add(n));
                return "";
            })
            .replace(/^export (?=(async function|const|let|function|class)\b)/gm, "");
        const leftover = body.match(/^(import|export)\b.*$/m);
        if (leftover) throw new Error(`Unsupported module syntax in ${file}: ${leftover[0]}`);
        bodies.push(`// ${path.basename(file)}\n${body.trim()}\n`);
    };
    visit(path.resolve(entry));

    const names = bodies.join("\n").matchAll(/^(?:async function|const|let|function|class) (\w+)/gm);
    const used = new Set(engine);
    for (const [, name] of names) {
        if (used.has(name)) throw new Error(`Duplicate top-level name across modules: ${name}`);
        used.add(name);
    }
    return `import { ${[...engine].sort().join(", ")} } from "cs_script/point_script";\n\n${bodies.join("\n")}`;
}
