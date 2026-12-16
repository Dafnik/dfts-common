import { readFileSync, writeFileSync } from 'node:fs';

const [name, ref] = process.argv.slice(2);
const dir = 'packages/' + name;
const manifest = JSON.parse(readFileSync(dir + '/package.json', 'utf8'));
if (manifest.name !== name || ref !== 'refs/tags/' + name + '@' + manifest.version) {
  throw new Error('Tag does not match the selected package and version.');
}

const changelog = readFileSync(dir + '/CHANGELOG.md', 'utf8');
const sections = changelog.split(/^#{1,2} /m);
const section = sections.find((entry) => entry.startsWith(manifest.version + '\n'));
const notes = section?.slice(manifest.version.length).trim();
if (!notes) throw new Error('Missing Changesets release notes for ' + ref);
writeFileSync('RELEASE_CHANGELOG.md', notes + '\n');
