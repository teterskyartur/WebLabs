const EventEmitter = require('events');
const http = require('http');
const os = require('os');

const GROUP = '478';
const PORT = 3000;
const GB = 1024 ** 3;

class EventBus extends EventEmitter {
  constructor() {
    super();
    this.registry = new Map();
    this.anyListeners = [];
    this.metrics = new Map();
    this.total = 0;
    this.order = 0;
  }

  add(event, listener, priority, once) {
    if (!this.registry.has(event)) this.registry.set(event, []);
    const list = this.registry.get(event);
    list.push({ listener, priority, once, order: this.order++ });
    list.sort((a, b) => b.priority - a.priority || a.order - b.order);
    return this;
  }

  on(event, listener, priority = 0) {
    return this.add(event, listener, priority, false);
  }

  once(event, listener, priority = 0) {
    return this.add(event, listener, priority, true);
  }

  off(event, listener) {
    const list = this.registry.get(event);
    if (list) this.registry.set(event, list.filter((item) => item.listener !== listener));
    return this;
  }

  onAny(listener) {
    this.anyListeners.push(listener);
    return this;
  }

  emit(event, ...args) {
    const metric = this.metrics.get(event) || { count: 0, errors: 0, last: null };
    metric.count++;
    metric.last = new Date().toISOString();
    this.metrics.set(event, metric);
    this.total++;

    this.anyListeners.forEach((listener) => listener(event, args));

    const list = this.registry.get(event) || [];
    list.slice().forEach((item) => {
      try {
        item.listener(...args);
      } catch (err) {
        metric.errors++;
        console.log(`[ERROR] [${GROUP}] Ошибка в слушателе "${event}": ${err.message}`);
      }
      if (item.once) this.off(event, item.listener);
    });

    return list.length > 0;
  }

  getMetrics() {
    const events = {};
    this.metrics.forEach((metric, name) => { events[name] = metric.count; });

    const listeners = {};
    this.registry.forEach((list, name) => { if (list.length) listeners[name] = list.length; });

    return { group: GROUP, events, total: this.total, listeners };
  }
}

const bus = new EventBus();

console.log(`=== EventBus (группа ${GROUP}) ===`);
console.log('--- Приоритеты ---');
bus.on('priority', () => console.log('[priority 0] Низкий приоритет'));
bus.on('priority', () => console.log('[priority 10] Высокий приоритет'), 10);
bus.on('priority', () => console.log('[priority 5] Средний приоритет'), 5);
bus.emit('priority');

console.log('--- Wildcard ---');
bus.onAny((event, args) => console.log(`[onAny] Событие "${event}" с аргументами: ${JSON.stringify(args)}`));
bus.emit('greet', 'Иван');
bus.emit('info', GROUP);

console.log('--- Once-кэш ---');
let onceCount = 0;
bus.on('tick', () => console.log('[tick] обычный слушатель'));
bus.once('tick', () => { onceCount++; });
for (let i = 0; i < 3; i++) bus.emit('tick');
console.log(`once-слушатель вызван: ${onceCount} раз`);

console.log('--- Обработка ошибок ---');
bus.on('test', () => { throw new Error('сбой в test'); });
bus.on('test2', () => { throw new Error('сбой в test2'); });
bus.emit('test');
bus.emit('test2');

console.log('--- Метрики ---');
const metrics = bus.getMetrics();
for (const [name, count] of Object.entries(metrics.events)) {
  const errors = bus.metrics.get(name).errors;
  console.log(`${name}: ${count} вызовов${errors ? ` (${errors} ошибок)` : ''}`);
}
console.log(`Всего событий: ${metrics.total}`);

console.log('--- Интеграция с os ---');
bus.on('memory', (freeGb) => console.log(`[memory] Свободно ${freeGb} ГБ`));
bus.emit('memory', (os.freemem() / GB).toFixed(2));

const server = http.createServer((req, res) => {
  bus.emit('request', req.method, req.url);
  if (req.url === '/metrics') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(bus.getMetrics(), null, 2));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<h1>EventBus (группа ${GROUP})</h1><p>Студент: Тетерский Артур Сергеевич</p><p>GET /metrics — метрики EventBus</p>`);
});

server.listen(PORT, () => console.log(`HTTP-сервер: http://localhost:${PORT} (GET /metrics)`));
