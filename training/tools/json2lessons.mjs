// Authoring helper: node json2lessons.mjs in.json out.yml — writes {header, lessons} as a lessons.yml
// (header becomes a # comment). Lets lesson text be written as data without YAML quoting mistakes.
import fs from 'node:fs';
import yaml from 'js-yaml';
const [inp, out] = process.argv.slice(2);
const { header, lessons } = JSON.parse(fs.readFileSync(inp, 'utf8'));
const head = header.split('\n').map((l) => `# ${l}`.trimEnd()).join('\n');
fs.writeFileSync(out, `${head}\n${yaml.dump({ lessons }, { lineWidth: -1, noRefs: true })}`);
console.log(`${Object.keys(lessons).length} lessons -> ${out}`);
