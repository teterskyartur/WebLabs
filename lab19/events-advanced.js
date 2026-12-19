const EventEmitter = require('events');

const GROUP = '478';

class PluginManager extends EventEmitter {
  constructor() {
    super();
    this.plugins = new Map();
    this.on('newListener', (event) => {
      if (event === 'newListener' || event === 'removeListener') return;
      console.log(`[newListener] Добавлен слушатель "${event}"`);
    });
    this.on('removeListener', (event) => {
      if (event === 'newListener' || event === 'removeListener') return;
      console.log(`[removeListener] Удалён слушатель "${event}"`);
    });
  }

  register(name, event) {
    const listener = () => console.log(`[PLUGIN] ${name}: сработало событие "${event}"`);
    this.plugins.set(name, { event, listener });
    this.on(event, listener);
    this.emit('plugin:registered', name);
  }

  unregister(name) {
    const plugin = this.plugins.get(name);
    if (!plugin) return;
    this.removeListener(plugin.event, plugin.listener);
    this.plugins.delete(name);
    this.emit('plugin:removed', name);
  }
}

console.log('=== Система плагинов ===');
const manager = new PluginManager();
manager.on('plugin:registered', (name) => console.log(`[PLUGIN] Зарегистрирован: ${name}`));
manager.on('plugin:removed', (name) => console.log(`[PLUGIN] Удалён: ${name}`));

manager.register('LoggerPlugin', 'log');
manager.register('AlertPlugin', 'alert');
manager.unregister('LoggerPlugin');

console.log('=== Демонстрация утечки ===');
const leaky = new EventEmitter();
leaky.setMaxListeners(5000);
const baseListener = () => {};
for (let i = 0; i < 10; i++) leaky.on('data', baseListener);
console.log(`Слушателей до: ${leaky.listenerCount('data')}`);
for (let i = 0; i < 1000; i++) leaky.on('data', () => {});
console.log(`Слушателей после добавления 1000: ${leaky.listenerCount('data')}`);
leaky.removeAllListeners('data');
console.log(`Слушателей после removeAllListeners: ${leaky.listenerCount('data')}`);

console.log('=== Асинхронные слушатели ===');
const asyncBus = new EventEmitter();
asyncBus.on('slow', async () => {
  await new Promise((resolve) => setTimeout(resolve, 100));
  console.log(`[${GROUP}] async-слушатель завершён через 100ms`);
});
asyncBus.emit('slow');
console.log(`[${GROUP}] emit вызван (не ждёт async-слушатель)`);
setImmediate(() => console.log(`[${GROUP}] setImmediate выполнен после emit`));
