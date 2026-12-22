// Builds index.json from the index of venera-app/venera-configs and the
// sources of this fork in index_extra.json.
//
// A source of index_extra.json replaces the upstream one with the same key,
// the others are added after the upstream sources.
//
// Usage: node scripts/merge-index.js <upstream index.json> <index_extra.json> <output>

const fs = require("fs");

const [upstreamPath, extraPath, outputPath] = process.argv.slice(2);
if (!upstreamPath || !extraPath || !outputPath) {
    console.error("Usage: node scripts/merge-index.js <upstream index.json> <index_extra.json> <output>");
    process.exit(1);
}

const upstream = JSON.parse(fs.readFileSync(upstreamPath, "utf8"));
const extra = JSON.parse(fs.readFileSync(extraPath, "utf8"));
if (!Array.isArray(upstream) || !Array.isArray(extra)) {
    console.error("Both indexes must be JSON arrays");
    process.exit(1);
}
for (const source of extra) {
    if (!source.key || !source.fileName || !fs.existsSync(source.fileName)) {
        console.error(`index_extra.json: bad entry ${JSON.stringify(source)}`);
        process.exit(1);
    }
}

const extraKeys = new Set(extra.map((source) => source.key));
const merged = upstream.filter((source) => !extraKeys.has(source.key)).concat(extra);

// A lagging upstream index must not hide updates already in the merged scripts.
for (const item of merged) {
    if (!/^[a-zA-Z0-9_-]+\.js$/.test(item.fileName)) throw Error("Invalid source filename");
    const script = fs.readFileSync(item.fileName, "utf8");
    const version = script.match(/^\s*version\s*=\s*["']([^"']+)["']/m)?.[1];
    if (!version) throw Error("Missing version in " + item.fileName);
    item.version = version;
}

fs.writeFileSync(outputPath, JSON.stringify(merged, null, 4) + "\n");
console.log(`${upstream.length} upstream + ${extra.length} own sources -> ${merged.length}`);
