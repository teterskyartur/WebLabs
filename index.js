const http = require('http');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';
const VARIANT = 19;

function computePi(digits) {
  const guard = 10n; 
  const scale = 10n ** BigInt(digits) * 10n ** guard;

  function arctanInv(x) {
    const xb = BigInt(x);
    const x2 = xb * xb;
    let term = scale / xb;
    let sum = term;
    let k = 1n;
    while (term !== 0n) {
      term = term / x2;
      const t = term / (2n * k + 1n);
      sum += k % 2n === 1n ? -t : t;
      k += 1n;
    }
    return sum;
  }

  const pi = 4n * (4n * arctanInv(5) - arctanInv(239)) / 10n ** guard;
  const s = pi.toString();
  return s[0] + '.' + s.slice(1);
}

const PI = computePi(VARIANT);

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(
    `<h1>Привет, мир!</h1><p>${FIO}</p><p>Группа: ${GROUP}</p><p>Пи: ${PI}</p>`
  );
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
  console.log(FIO);
  console.log(GROUP);
  console.log(PI);
});
