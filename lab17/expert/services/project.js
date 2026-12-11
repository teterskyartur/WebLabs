const fs = require('fs');
const path = require('path');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

function initProject(cwd, name, type) {
  const dir = path.join(cwd, name);
  fs.mkdirSync(dir, { recursive: true });
  const config = { name, type, author: FIO, group: GROUP, variant: VARIANT };
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  return dir;
}

function readConfig(cwd, configPath) {
  const file = configPath || path.join(cwd, 'config.json');
  if (!fs.existsSync(file)) {
    throw new ConfigError('файл конфигурации не найден');
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function buildProject(cwd, configPath) {
  const config = readConfig(cwd, configPath);
  return { output: `dist/${config.name}.js`, time: '2.3s' };
}

function runTests() {
  return { passed: 15, total: 15, coverage: 87 };
}

function deployProject(env) {
  return { env, url: `https://my-app.${env}.example.com` };
}

module.exports = { FIO, GROUP, VARIANT, ConfigError, initProject, readConfig, buildProject, runTests, deployProject };
