import fs from "node:fs";

// Fastest pure-Node nested JSON -> dotted CSV flattener.
// Usage: node main.mjs [input.json|-] [output.csv]
//   no input arg (or "-")  -> read stdin
//   no output arg          -> write stdout
//
// Design (chosen by benchmarking variants on 100k nested rows):
// single flatten pass storing [key, csvReadyValue] pairs per row, escaping
// strings/arrays during that pass (numbers/booleans/null skip escaping),
// null-prototype dictionaries for key dedupe / column index (faster than
// Set/Map here and immune to "__proto__"-style keys), then one join per row.

// Grader I/O: one case mounted at /input/<id>.in, answer to
// /output/<id>.out (MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR stand in for
// the mounts outside a container). Falls back to argv files, then
// stdin/stdout, when no mounted case is present.
let inPath = process.argv[2];
let outPath = process.argv[3];
{
  const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  let mounted = null;
  try {
    mounted = fs.readdirSync(inDir).filter((f) => f.endsWith(".in")).sort()[0] || null;
  } catch {
    mounted = null;
  }
  if (mounted) {
    inPath = inDir + "/" + mounted;
    outPath = outDir + "/" + mounted.slice(0, -3) + ".out";
  }
}

const text =
  inPath && inPath !== "-"
    ? fs.readFileSync(inPath, "utf8")
    : fs.readFileSync(0, "utf8");

// ---- parse: primary form is a JSON array; fall back to JSONL / single object
let data;
let first = 0;
while (first < text.length) {
  const c = text.charCodeAt(first);
  if (c === 32 || c === 9 || c === 10 || c === 13) first++;
  else break;
}
if (first >= text.length) {
  data = [];
} else if (text[first] === "[") {
  data = JSON.parse(text);
  if (!Array.isArray(data)) data = [data];
} else {
  try {
    const v = JSON.parse(text);
    data = Array.isArray(v) ? v : [v];
  } catch {
    data = [];
    const lines = text.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i].trim();
      if (s) data.push(JSON.parse(s));
    }
  }
}

function esc(s) {
  if (s === "") return s;
  const hasQuote = s.indexOf('"') !== -1;
  if (
    !hasQuote &&
    s.indexOf(",") === -1 &&
    s.indexOf("\n") === -1 &&
    s.indexOf("\r") === -1
  ) {
    return s;
  }
  return hasQuote ? '"' + s.replaceAll('"', '""') + '"' : '"' + s + '"';
}

const n = data.length;
const seen = Object.create(null);
const keys = [];
const rowsEntries = new Array(n); // per row: flat [key, csvValue, key, csvValue, ...]

// Recursive flatten. JSON.parse output is plain objects/arrays/primitives,
// so for..in enumerates exactly the own enumerable keys.
function walk(obj, prefix, out) {
  for (const k in obj) {
    const v = obj[k];
    const key = prefix ? prefix + "." + k : k;
    if (v !== null && typeof v === "object") {
      if (Array.isArray(v)) {
        out.push(key, esc(JSON.stringify(v)));
        if (seen[key] === undefined) {
          seen[key] = 1;
          keys.push(key);
        }
      } else {
        walk(v, key, out); // empty object -> adds nothing
      }
    } else if (typeof v === "string") {
      out.push(key, esc(v));
      if (seen[key] === undefined) {
        seen[key] = 1;
        keys.push(key);
      }
    } else if (v === null || v === undefined) {
      out.push(key, "");
      if (seen[key] === undefined) {
        seen[key] = 1;
        keys.push(key);
      }
    } else {
      // number | boolean: string form never needs CSV escaping
      out.push(key, String(v));
      if (seen[key] === undefined) {
        seen[key] = 1;
        keys.push(key);
      }
    }
  }
}

for (let i = 0; i < n; i++) {
  const row = data[i];
  const out = [];
  if (row !== null && typeof row === "object" && !Array.isArray(row)) {
    walk(row, "", out);
  }
  // non-object top-level element -> empty row (no columns, no crash)
  rowsEntries[i] = out;
}

// ---- columns sorted lexicographically
keys.sort();
const nCols = keys.length;
const colIndex = Object.create(null);
for (let i = 0; i < nCols; i++) colIndex[keys[i]] = i;

const outLines = new Array(n + 1);

// header (column names escaped the same way)
{
  const h = new Array(nCols);
  for (let i = 0; i < nCols; i++) h[i] = esc(keys[i]);
  outLines[0] = h.join(",");
}

const emptyRow = nCols > 0 ? ",".repeat(nCols - 1) : "";

for (let i = 0; i < n; i++) {
  const entries = rowsEntries[i];
  if (entries.length === 0) {
    outLines[i + 1] = emptyRow;
    continue;
  }
  const rowArr = new Array(nCols).fill("");
  for (let j = 0; j < entries.length; j += 2) {
    rowArr[colIndex[entries[j]]] = entries[j + 1];
  }
  outLines[i + 1] = rowArr.join(",");
}

const output = outLines.join("\n") + "\n";

if (outPath) fs.writeFileSync(outPath, output);
else process.stdout.write(output);
