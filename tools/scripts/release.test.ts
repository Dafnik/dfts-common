import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';

function fixture(t: TestContext, input = 'y\n') {
  const temp = mkdtempSync(join(tmpdir(), 'dfts-release-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const cwd = join(temp, 'repo');
  mkdirSync(cwd);
  const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  const git = (...args: string[]) => execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim();
  const write = (file: string, value: string) => writeFileSync(join(cwd, file), value);
  const read = (file: string) => readFileSync(join(cwd, file), 'utf8');
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.org');
  git('init', '-q', '--bare', join(temp, 'remote'));
  git('remote', 'add', 'origin', join(temp, 'remote'));
  write('package.json', JSON.stringify({ name: 'fixture', private: true, packageManager: 'pnpm@11.29.1' }));
  write('pnpm-workspace.yaml', 'packages:\n  - packages/*\n');
  write('.gitignore', 'node_modules\n');
  for (const name of ['one', 'two', 'three']) {
    mkdirSync(join(cwd, 'packages', name), { recursive: true });
    write('packages/' + name + '/package.json', JSON.stringify({ name, version: '1.0.0' }));
  }
  mkdirSync(join(cwd, '.changeset'));
  copyFileSync('.changeset/config.json', join(cwd, '.changeset/config.json'));
  copyFileSync('.changeset/commit.mjs', join(cwd, '.changeset/commit.mjs'));
  write('.changeset/one.md', '---\none: minor\n---\n\nFirst note.\n');
  write('.changeset/two.md', '---\ntwo: patch\n---\n\nSecond note.\n');
  write('.changeset/other.md', '---\nthree: minor\n---\n\nOther note.\n');
  git('add', '.');
  git('commit', '-qm', 'initial');
  git('push', '-q', 'origin', 'main');
  git('tag', 'unrelated');
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [join(import.meta.dirname, 'release.ts'), ...args], { cwd, env, input, encoding: 'utf8' });
  return { git, read, run, cwd, write };
}

await test('dry runs, invalid selections and dirty trees leave refs and files untouched', (t) => {
  const { git, run, write } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  for (const args of [[], ['one']]) {
    const preview = run(...args, '--dry-run');
    assert.equal(preview.status, 0, preview.stderr);
    assert.match(preview.stdout, /1\.1\.0/);
  }
  assert.match(run('missing').stderr, /Unknown package/);
  assert.equal(git('status', '--porcelain'), '');
  write('dirty', 'uncommitted');
  assert.match(run('one').stderr, /Commit or stash/);
  assert.equal(git('rev-parse', 'HEAD'), head);
  assert.equal(git('tag'), 'unrelated');
});

await test('prepare one package locally, then manually push and prepare the rest', (t) => {
  const { git, run, read, cwd } = fixture(t);
  const initial = git('ls-remote', 'origin');
  const other = read('.changeset/two.md');
  const single = run('one');
  assert.equal(single.status, 0, single.stderr);
  assert.match(single.stdout, /git push --atomic origin main one@1.1.0/);
  assert.equal(git('log', '-1', '--format=%s'), 'chore(release): one@1.1.0');
  assert.equal(git('tag', '--points-at', 'HEAD'), 'one@1.1.0');
  assert.equal(git('ls-remote', 'origin'), initial);
  assert.match(read('packages/one/CHANGELOG.md'), /First note/);
  assert.ok(!existsSync(join(cwd, '.changeset/one.md')));
  assert.equal(read('.changeset/two.md'), other);
  assert.equal(git('diff', 'HEAD~', 'HEAD', '--', 'packages/two', 'packages/three'), '');
  assert.match(run('one').stdout, /No pending releases/);
  assert.match(run().stderr, /Sync main/);

  git('push', '-q', '--atomic', 'origin', 'main', 'one@1.1.0');
  const remote = git('ls-remote', 'origin');
  const bulk = run();
  assert.equal(bulk.status, 0, bulk.stderr);
  assert.match(read('packages/two/CHANGELOG.md'), /Second note/);
  assert.match(read('packages/three/CHANGELOG.md'), /Other note/);
  assert.equal(git('tag', '--points-at', 'HEAD'), 'three@1.1.0\ntwo@1.0.1');
  assert.equal(git('ls-remote', 'origin'), remote);
  assert.equal(git('status', '--porcelain'), '');
  assert.match(run().stdout, /No pending releases/);
});

await test('reject a shared changeset before preparing any package', (t) => {
  const { write, run } = fixture(t);
  write('.changeset/shared.md', '---\none: minor\ntwo: patch\n---\n\nShared note.\n');
  assert.match(run('--dry-run').stderr, /one package per changeset.*shared.md/);
});

await test('declining confirmation leaves the release untouched', (t) => {
  const { git, run } = fixture(t, 'n\n');
  const head = git('rev-parse', 'HEAD');
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(git('rev-parse', 'HEAD'), head);
  assert.equal(git('status', '--porcelain'), '');
  assert.equal(git('tag'), 'unrelated');
});

await test('a failed release commit restores manifests, changesets, changelogs and index', (t) => {
  const { git, run } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  git('config', 'user.name', '');
  const result = run('one');
  assert.equal(result.status, 1, result.stdout);
  assert.equal(git('rev-parse', 'HEAD'), head);
  assert.equal(git('status', '--porcelain'), '');
  assert.equal(git('tag'), 'unrelated');
});

await test('a required dependent bump blocks a single-package release', (t) => {
  const { write, run } = fixture(t);
  write('packages/two/package.json', JSON.stringify({ name: 'two', version: '1.0.0', dependencies: { one: '1.0.0' } }));
  write('.changeset/two.md', '---\nthree: patch\n---\n\nAnother note.\n');
  const result = run('one', '--dry-run');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /coordinated release/);
});

await test('only the exact tag can extract the current version notes', (t) => {
  const { cwd, write, read } = fixture(t);
  write('packages/one/CHANGELOG.md', '# one\n\n## 1.0.0\n\n### Minor Changes\n\n- Current\n\n## [0.1.0](url)\n\n- Old\n');
  const notes = (tag: string) =>
    spawnSync(process.execPath, [join(import.meta.dirname, 'release-notes.ts'), 'one', tag], { cwd, encoding: 'utf8' });
  assert.equal(notes('refs/tags/one@1.0.1').status, 1);
  assert.equal(notes('refs/tags/two@1.0.0').status, 1);
  assert.equal(notes('refs/tags/one@1.0.0').status, 0);
  assert.equal(read('RELEASE_CHANGELOG.md'), '### Minor Changes\n\n- Current\n');
});
