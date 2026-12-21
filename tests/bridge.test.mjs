import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { createNativeBridge } from '../skydive-plugin/native-bridge.js';

const tick = () => new Promise((resolve) => setImmediate(resolve));

function makeChild() {
  const child = new EventEmitter();
  child.pid = 4242;
  child.stdin = new PassThrough();
  child.stdout = new PassThrough();
  child.stderr = new PassThrough();
  child.kill = (signal) => {
    child.killed = true;
    child.killSignal = signal;
    return true;
  };
  return child;
}

function makeSetup() {
  const spawns = [];
  const events = [];
  const bridge = createNativeBridge({
    onEvent: (sessionId, event) => events.push({ sessionId, event }),
    spawnImpl: (exe, args, options) => {
      const child = makeChild();
      spawns.push({ child, exe, args, options });
      return child;
    },
  });
  return { bridge, spawns, events };
}

test('start spawns the fixed exe hidden and forwards UTF-8 line events in order', async () => {
  const { bridge, spawns, events } = makeSetup();

  assert.equal(bridge.sessionId, null);
  bridge.start('s1');
  assert.equal(bridge.sessionId, 's1');

  assert.equal(spawns.length, 1);
  const { child, exe, args, options } = spawns[0];
  assert.match(exe, /native[\\/]SkyDrive\.Native\.exe$/);
  assert.deepEqual(args, []);
  assert.equal(options.windowsHide, true);
  assert.deepEqual(options.stdio, ['pipe', 'pipe', 'pipe']);

  const types = ['ready', 'point', 'blocked', 'stop', 'voice', 'close', 'error'];
  const payload = types.map((type) => JSON.stringify({ type, text: '中文' })).join('\n') + '\n';
  const bytes = Buffer.from(payload, 'utf8');
  child.stdout.write(bytes.subarray(0, 7));
  child.stdout.write(bytes.subarray(7, 33));
  child.stdout.write(bytes.subarray(33));
  await tick();

  assert.deepEqual(events.map((item) => item.sessionId), types.map(() => 's1'));
  assert.deepEqual(events.map((item) => item.event.type), types);
  assert.equal(events[0].event.text, '中文');
});

test('start is reentrant for the same session and refuses to steal another session', () => {
  const { bridge, spawns } = makeSetup();

  assert.throws(() => bridge.start(''), TypeError);
  assert.equal(bridge.start('alpha'), bridge);
  assert.equal(bridge.start('alpha'), bridge);
  assert.equal(spawns.length, 1);

  assert.throws(() => bridge.start('beta'), /owned/);
  assert.equal(bridge.sessionId, 'alpha');
  assert.equal(spawns.length, 1);

  const descriptor = Object.getOwnPropertyDescriptor(bridge, 'sessionId');
  assert.equal(typeof descriptor.get, 'function');
  assert.equal(descriptor.set, undefined);
  assert.throws(() => {
    bridge.sessionId = 'beta';
  }, TypeError);
  assert.equal(bridge.sessionId, 'alpha');
});

test('send writes JSON lines and rejects unavailable or non-serializable values', async () => {
  const { bridge, spawns } = makeSetup();
  assert.equal(bridge.send({ type: 'point' }), false);

  bridge.start('s');
  const { child } = spawns[0];
  const written = [];
  child.stdin.on('data', (chunk) => written.push(chunk.toString('utf8')));

  assert.equal(bridge.send({ type: 'point', x: 1 }), true);
  await tick();
  assert.equal(written.join(''), '{"type":"point","x":1}\n');

  assert.throws(() => bridge.send(undefined), TypeError);
  const circular = {};
  circular.self = circular;
  assert.throws(() => bridge.send(circular), TypeError);

  bridge.stop();
  assert.equal(bridge.send({ type: 'point' }), false);
  child.emit('exit', 0, null);
});

test('rejects malformed, unknown and oversized lines while keeping valid ones in order', async () => {
  const { bridge, spawns, events } = makeSetup();
  bridge.start('s');
  const { child } = spawns[0];

  child.stdout.write('not json\n');
  child.stdout.write('[]\n');
  child.stdout.write('{"type":"bogus"}\n');
  child.stdout.write('{"missingType":true}\n');
  child.stdout.write('{"type":"ready","id":1}\n');
  const huge = 'x'.repeat(70_000);
  child.stdout.write(`${huge}\n`);
  child.stdout.write(huge);
  child.stdout.write('\n{"type":"point","n":2}\n');
  child.stderr.write('diagnostic text\n');
  await tick();

  assert.deepEqual(events.map((item) => item.event), [
    { type: 'ready', id: 1 },
    { type: 'point', n: 2 },
  ]);
});

test('stop sends quit, ends streams, and notifies the owner on exit', async () => {
  const { bridge, spawns, events } = makeSetup();
  bridge.start('s');
  const { child } = spawns[0];
  const written = [];
  child.stdin.on('data', (chunk) => written.push(chunk.toString('utf8')));

  const stopping = bridge.stop();
  assert.equal(bridge.sessionId, null);
  await tick();
  assert.deepEqual(JSON.parse(written.join('')), {type:'quit'});
  assert.equal(child.stdin.writableEnded, true);
  assert.equal(child.stdout.destroyed, true);
  assert.equal(child.stderr.destroyed, true);
  assert.equal(child.killed, undefined);

  child.emit('exit', 0, null);
  await stopping;
  assert.equal(child.stdin.destroyed, true);
  assert.deepEqual(events, [{ sessionId: 's', event: { type: 'close', code: 0, signal: null } }]);
  await bridge.stop();
});

test('stop force-kills the spawned child and notifies the owner after the grace timeout', async () => {
  const { bridge, spawns, events } = makeSetup();
  bridge.start('s');
  const { child } = spawns[0];

  const stopping = bridge.stop();
  await new Promise((resolve) => setTimeout(resolve, 1150));
  await stopping;

  assert.equal(child.killed, true);
  assert.equal(child.killSignal, 'SIGKILL');
  assert.equal(child.stdin.destroyed, true);
  assert.deepEqual(events, [{
    sessionId: 's',
    event: {
      type: 'error',
      code: 'STOP_TIMEOUT',
      message: 'native helper did not stop in time',
    },
  }]);
});

test('old process events cannot leak to a new session', async () => {
  const { bridge, spawns, events } = makeSetup();
  bridge.start('old');
  const oldChild = spawns[0].child;

  bridge.stop();
  bridge.start('new');
  const newChild = spawns[1].child;

  oldChild.stdout.emit('data', '{"type":"ready"}\n');
  oldChild.emit('error', new Error('late error'));
  oldChild.emit('exit', 1, null);
  newChild.stdout.write('{"type":"ready"}\n');
  await tick();

  assert.equal(bridge.sessionId, 'new');
  assert.deepEqual(events, [{ sessionId: 'new', event: { type: 'ready' } }]);

  const stopping = bridge.stop();
  newChild.emit('exit', 0, null);
  await stopping;
});

test('missing exe and child errors are reported and release resources', () => {
  const throwing = createNativeBridge({
    onEvent() {},
    spawnImpl() {
      throw Object.assign(new Error('spawn SkyDrive.Native.exe ENOENT'), { code: 'ENOENT' });
    },
  });
  assert.throws(() => throwing.start('s'), /ENOENT/);
  assert.equal(throwing.sessionId, null);

  const missing = createNativeBridge({
    onEvent() {},
    spawnImpl: () => makeChild(),
    exePath: '',
  });
  assert.throws(() => missing.start('s'), /exePath/);
  assert.equal(missing.sessionId, null);

  const { bridge, spawns, events } = makeSetup();
  bridge.start('s');
  const { child } = spawns[0];
  child.emit('error', Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' }));

  assert.equal(bridge.sessionId, null);
  assert.equal(child.killed, true);
  assert.equal(child.stdout.destroyed, true);
  assert.deepEqual(events, [{
    sessionId: 's',
    event: { type: 'error', code: 'ENOENT', message: 'spawn ENOENT' },
  }]);
});

test('unexpected exit releases ownership and reports close once', () => {
  const { bridge, spawns, events } = makeSetup();
  bridge.start('s');
  const { child } = spawns[0];

  child.stdout.write('{"type":"point","x":2}\n');
  child.emit('exit', 3, null);
  child.emit('close', 3, null);

  assert.equal(bridge.sessionId, null);
  assert.equal(child.stdout.destroyed, true);
  assert.deepEqual(events, [
    { sessionId: 's', event: { type: 'point', x: 2 } },
    { sessionId: 's', event: { type: 'close', code: 3, signal: null } },
  ]);
});
