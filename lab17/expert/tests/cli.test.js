const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const CLI = path.join(__dirname, '..', 'bin', 'my-cli.js');

function run(args) {
  try {
    const stdout = execFileSync(process.execPath, [CLI, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { code: 0, stdout };
  } catch (err) {
    return { code: err.status, stdout: String(err.stdout || ''), stderr: String(err.stderr || '') };
  }
}

test('--version выводит версию', () => {
  const result = run(['--version']);
  assert.strictEqual(result.code, 0);
  assert.strictEqual(result.stdout.trim(), '1.0.0');
});

test('--help выводит справку', () => {
  const result = run(['--help']);
  assert.strictEqual(result.code, 0);
  assert.match(result.stdout, /Usage/);
});

test('неизвестная команда возвращает код 1', () => {
  const result = run(['unknown-command']);
  assert.notStrictEqual(result.code, 0);
});

test('build с отсутствующим конфигом возвращает код 1', () => {
  const result = run(['build', '--config', 'no-such-config.json']);
  assert.strictEqual(result.code, 1);
});

test('test выводит результаты прогонов', () => {
  const result = run(['test']);
  assert.strictEqual(result.code, 0);
  assert.match(result.stdout, /Пройдено/);
});
