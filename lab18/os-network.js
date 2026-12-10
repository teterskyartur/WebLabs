const os = require('os');

const GROUP = '478';

function maskMac(mac) {
  if (!mac || mac === '00:00:00:00:00:00') return mac || 'нет';
  const parts = mac.toLowerCase().split(':');
  if (parts.length < 6) return mac;
  return `${parts[0]}:${parts[1]}:${parts[2]}:**:**:**`;
}

function isInternal(address) {
  if (!address || !address.address) return false;
  return address.internal
    || address.address.startsWith('127.')
    || address.address === '::1'
    || address.address.startsWith('169.254.');
}

console.log('=== Сетевые интерфейсы ===');
const interfaces = os.networkInterfaces();
let mainInterface = null;

for (const [name, addresses] of Object.entries(interfaces)) {
  const ipv4 = addresses.find((a) => a.family === 'IPv4');
  const ipv6 = addresses.find((a) => a.family === 'IPv6');
  const internal = isInternal(ipv4) || isInternal(ipv6);

  console.log(`Интерфейс: ${name}`);
  console.log(`IPv4: ${ipv4 ? ipv4.address : 'нет'}`);
  if (ipv6) console.log(`IPv6: ${ipv6.address}`);
  console.log(`MAC: ${maskMac(ipv4 && ipv4.mac)}`);
  console.log(`Внутренний: ${internal ? 'да' : 'нет'}`);

  if (ipv4 && !internal && !mainInterface) {
    mainInterface = { name, address: ipv4.address };
  }
}

console.log(`Всего интерфейсов: ${Object.keys(interfaces).length}`);
console.log(mainInterface
  ? `Основной интерфейс: ${mainInterface.name} (${mainInterface.address})`
  : 'Основной интерфейс не определён');

console.log('=== Информация о пользователе ===');
const user = os.userInfo();
console.log(`Имя пользователя: ${user.username}`);
if (os.platform() !== 'win32') {
  console.log(`UID: ${user.uid}`);
  console.log(`GID: ${user.gid}`);
}
console.log(`Домашняя директория: ${user.homedir}`);
console.log(`Оболочка по умолчанию: ${user.shell || 'cmd.exe'}`);
console.log(`Группа: ${GROUP}`);
console.log(`Проверка root: ${user.username === 'root' ? 'да (пользователь root)' : 'нет'}`);
