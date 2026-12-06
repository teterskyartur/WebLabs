const http = require('http');
const { EventEmitter } = require('events');
const { setupLogger } = require('./logger');

const FIO = 'Тетерский Артур Сергеевич';
const GROUP = '478';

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

class AppServer extends EventEmitter {
  start(port) {
    this.server = http.createServer((req, res) => {
      this.emit('request:received', { url: req.url, method: req.method });

      const match = req.url.match(/^\/order\/(\d+)/);
      if (req.method === 'GET' && match) {
        this.emit('order:requested', match[1]);
      }

      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Hello from Event-Driven Server!');
    });

    this.server.listen(port, () => this.emit('server:started', port));
  }

  stop() {
    if (this.server) {
      this.server.close(() => this.emit('server:stopped'));
    }
  }
}

class OrderHandler extends EventEmitter {
  processOrder(orderId) {
    this.emit('order:start', orderId);
    setTimeout(() => {
      this.emit('order:processing', orderId);
      setTimeout(() => {
        const sum = Math.floor(Math.random() * 901) + 100;
        this.emit('order:complete', { orderId, sum });
      }, 2000);
    }, 2000);
  }
}

class UserTracker extends EventEmitter {
  trackAction(userId, action, metadata) {
    this.emit('user:action', {
      userId,
      action,
      timestamp: new Date().toISOString(),
      metadata,
      id: Math.random().toString(36).slice(2, 11)
    });
  }
}

const app = new AppServer();
const orders = new OrderHandler();
const tracker = new UserTracker();

app.on('server:started', (port) => console.log(`🚀 Сервер запущен на порту ${port}`));
app.on('request:received', ({ method, url }) => console.log(`📨 Получен запрос: ${method} ${url}`));
app.on('server:stopped', () => console.log('🛑 Сервер остановлен'));
app.on('order:requested', (id) => orders.processOrder(id));

orders.on('order:start', (id) => console.log(`[order:start] Заказ #${id} начат`));
orders.on('order:processing', (id) => console.log(`[order:processing] Заказ #${id}: Идёт обработка...`));
orders.on('order:complete', ({ orderId, sum }) =>
  console.log(`💰 Заказ #${orderId} завершён на сумму ${sum} руб. PI = ${computePi(7)}`)
);

tracker.on('user:action', (e) => {
  console.log(`👤 Пользователь ${e.userId} совершил действие "${e.action}"`);
  console.log(`   Время: ${e.timestamp}`);
  console.log(`   ID события: ${e.id}`);
  console.log(`   Доп. данные: ${JSON.stringify(e.metadata)}`);
});

setupLogger(app);

console.log(FIO);
console.log(GROUP);

tracker.trackAction('u-101', 'login', { ip: '127.0.0.1' });
tracker.trackAction('u-102', 'purchase', { item: 'book', price: 500 });
tracker.trackAction('u-103', 'logout', { reason: 'timeout' });

app.start(3000);

if (process.argv.includes('--demo')) {
  setTimeout(() => app.stop(), 10000);
}
