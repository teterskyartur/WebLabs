const EventEmitter = require('events');

const GROUP = '478';

console.log('=== Сравнение on и once ===');
const emitter = new EventEmitter();
let onCount = 0;
let onceCount = 0;

emitter.on('tick', () => {
  onCount++;
  console.log(`[tick #${onCount}] on-слушатель`);
});
emitter.once('tick', () => {
  onceCount++;
  console.log(`[tick #${onceCount}] once-слушатель (только 1 раз)`);
});

for (let i = 0; i < 3; i++) emitter.emit('tick');

console.log(`on-слушатель вызван: ${onCount} раза`);
console.log(`once-слушатель вызван: ${onceCount} раз`);

console.log('=== Управление подписками ===');
const manager = new EventEmitter();
const listener1 = () => {};
const listener2 = () => {};
const listener3 = () => {};

manager.on('data', listener1);
manager.on('data', listener2);
manager.on('data', listener3);
console.log(`Слушателей до удаления: ${manager.listenerCount('data')}`);
console.log(`listeners() возвращает ${manager.listeners('data').length} функций`);

manager.removeListener('data', listener2);
console.log(`Слушателей после удаления одного: ${manager.listenerCount('data')}`);

manager.removeAllListeners('data');
console.log(`Слушателей после removeAllListeners: ${manager.listenerCount('data')}`);

console.log('=== Порядок вызова ===');
const order = new EventEmitter();
order.on('order', () => console.log(`1. Первый слушатель (группа ${GROUP})`));
order.on('order', () => console.log('2. Второй слушатель'));
order.on('order', () => console.log('3. Третий слушатель'));
order.emit('order');
