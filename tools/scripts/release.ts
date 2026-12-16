import { execFileSync } from 'node:child_process';
import { existsSync, globSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';

type Plan = {
  changesets: { id: string; releases: unknown[] }[];
  releases: { name: string; oldVersion: string; newVersion: string; type: string; changesets: string[] }[];
};

const cli = fileURLToPath(import.meta.resolve('@changesets/cli/bin.js'));
const changeset = (...args: string[]) => execFileSync(process.execPath, [cli, ...args], { stdio: 'inherit' });
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();

function status(): Plan {
  const temp = mkdtempSync(join(tmpdir(), 'dfts-status-'));
  const output = join(temp, 'plan.json');
  try {
    changeset('status', '--allow-no-changes', '--output', output);
    return existsSync(output) ? JSON.parse(readFileSync(output, 'utf8')) : { changesets: [], releases: [] };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

async function release() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { 'dry-run': { type: 'boolean' } } });
  if (positionals.length > 1) throw new Error('Usage: vp run release [package] [--dry-run]');
  const [selected] = positionals;
  const packages = globSync('packages/*/package.json').map((file) => JSON.parse(readFileSync(file, 'utf8')).name as string);
  if (selected !== undefined && !packages.includes(selected)) throw new Error('Unknown package: ' + selected);
  if (existsSync('.changeset/pre.json')) throw new Error('Finish Changesets prerelease mode first.');

  const plan = status();
  for (const change of plan.changesets) {
    if (change.releases.length !== 1) throw new Error(`Use one package per changeset in .changeset/${change.id}.md`);
  }
  const releases = plan.releases.filter((r) => r.type !== 'none' && (!selected || r.name === selected));
  if (!releases.length) {
    console.log('No pending releases.');
    return;
  }
  if (selected && plan.releases.some((r) => !r.changesets.length)) {
    throw new Error('Changesets requires a coordinated release. Review vp run release --dry-run.');
  }
  const tags = releases.map((r) => r.name + '@' + r.newVersion);
  console.table(releases.map(({ name, oldVersion, newVersion, type }) => ({ name, oldVersion, newVersion, type })));
  if (values['dry-run']) return;

  if (git('status', '--porcelain')) throw new Error('Commit or stash local changes first.');
  if (git('branch', '--show-current') !== 'main') throw new Error('Switch to main first.');
  const head = git('rev-parse', 'HEAD');
  const remote = git('ls-remote', '--refs', 'origin', 'refs/heads/main', ...tags.map((tag) => 'refs/tags/' + tag)).split('\n');
  if (!remote.includes(head + '\trefs/heads/main')) throw new Error('Sync main with origin first.');
  if (remote.length > 1 || git('tag', '--list', ...tags)) throw new Error('A planned release tag already exists.');

  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await prompt.question('Commit and tag locally: ' + tags.join(', ') + '? [y/N] ');
    if (!/^y(es)?$/i.test(answer.trim())) return;
  } finally {
    prompt.close();
  }

  if (git('rev-parse', 'HEAD') !== head || git('status', '--porcelain')) throw new Error('Working tree changed during confirmation.');
  const ignore = selected ? packages.filter((name) => name !== selected).flatMap((name) => ['--ignore', name]) : [];
  try {
    changeset('version', ...ignore);
    // The CLI can log a failed commit without returning a failing exit code.
    if (git('rev-parse', 'HEAD') === head) throw new Error('Changesets did not create a release commit.');
  } catch (error) {
    if (git('rev-parse', 'HEAD') === head) {
      git('restore', '--source=HEAD', '--staged', '--worktree', '--', '.changeset', 'packages/*/package.json', 'packages/*/CHANGELOG.md');
    }
    throw error;
  }

  for (const tag of tags) git('tag', tag);
  console.log('Review the local commit, then push to publish:\n\ngit push --atomic origin main ' + tags.join(' '));
}

release().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
