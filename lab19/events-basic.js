const EventEmitter = require('events');

const GROUP = '478';
const emitter = new EventEmitter();

console.log('=== Демонстрация EventEmitter ===');

emitter.on('greet', (name) => console.log(`[greet] Привет, ${name}!`));
emitter.on('info', () => console.log(`[info] Группа: ${GROUP}`));
emitter.on('bye', () => console.log('[bye] До свидания!'));

emitter.emit('greet', 'Иван');
emitter.emit('info');
emitter.emit('bye');

console.log(`Событие "unknown" без слушателей: ${emitter.emit('unknown')}`);
console.log(`Событие "greet" со слушателями: ${emitter.emit('greet', 'Иван')}`);
