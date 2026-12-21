import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createChannel } from '../skydive-plugin/channel.js';

const TITLE = 'SkyDrive · 桌面助手';

async function makeTemp(t) {
  const dir = await mkdtemp(join(tmpdir(), 'skydive-channel-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

function makeFake({ id = 'session-1', resolve } = {}) {
  const state = {
    createArgs: [],
    renameArgs: [],
    resolveIds: [],
    nextId: id,
    resolveResult: resolve,
  };
  return {
    state,
    async create(args) {
      state.createArgs.push(args);
      await new Promise(r => setTimeout(r, 5));
      const current = typeof state.nextId === 'function' ? state.nextId() : state.nextId;
      return { sessionId: current };
    },
    async rename(args) {
      state.renameArgs.push(args);
      await new Promise(r => setTimeout(r, 1));
    },
    async resolveAgent(sessionId) {
      state.resolveIds.push(sessionId);
      if (state.resolveResult !== undefined) {
        return typeof state.resolveResult === 'function'
          ? state.resolveResult(sessionId)
          : state.resolveResult;
      }
      return { agent: { id: sessionId } };
    },
  };
}

test('并发 open 合并，首次在独立 work 目录创建并仅落盘 ID/schema', async (t) => {
  const dir = await makeTemp(t);
  const fake = makeFake({ id: 'owned-1' });
  const channel = createChannel({
    controller: fake,
    directory: dir,
    isArchived: () => false,
  });

  const p1 = channel.open();
  const p2 = channel.open();
  const p3 = channel.open();
  assert.equal(p1, p2);
  assert.equal(p2, p3);
  assert.deepEqual(await Promise.all([p1, p2, p3]), ['owned-1', 'owned-1', 'owned-1']);

  assert.equal(fake.state.createArgs.length, 1);
  assert.deepEqual(fake.state.createArgs[0], { cwd: join(dir, 'work') });
  assert.equal(fake.state.renameArgs.length, 1);
  assert.deepEqual(fake.state.renameArgs[0], {
    sessionId: 'owned-1',
    title: TITLE,
  });
  assert.equal((await stat(join(dir, 'work'))).isDirectory(), true);

  const parsed = JSON.parse(await readFile(join(dir, 'binding.json'), 'utf8'));
  assert.deepEqual(parsed, { schema: 1, sessionId: 'owned-1' });
  assert.deepEqual(Object.keys(parsed).sort(), ['schema', 'sessionId']);
  assert.equal(channel.matches('owned-1'), true);
  assert.equal(channel.matches('other'), false);
  assert.equal(channel.matches(null), false);
  assert.deepEqual(fake.state.resolveIds, []);
});

test('重启复用绑定，resolveAgent 成功前 matches 为 false', async (t) => {
  const dir = await makeTemp(t);
  const seed = makeFake({ id: 'bound-1' });
  const first = createChannel({
    controller: seed,
    directory: dir,
    isArchived: () => false,
  });
  assert.equal(await first.open(), 'bound-1');
  const before = await readFile(join(dir, 'binding.json'), 'utf8');

  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const fake = makeFake();
  fake.create = async () => { throw new Error('create should not be called'); };
  fake.rename = async () => { throw new Error('rename should not be called'); };
  fake.resolveAgent = async (sessionId) => {
    fake.state.resolveIds.push(sessionId);
    await gate;
    return { agent: { id: sessionId } };
  };
  const channel = createChannel({
    controller: fake,
    directory: dir,
    isArchived: () => false,
  });

  assert.equal(channel.matches('bound-1'), false);
  const pending = channel.open();
  assert.equal(channel.matches('bound-1'), false);
  release();
  assert.equal(await pending, 'bound-1');
  assert.equal(channel.matches('bound-1'), true);
  assert.deepEqual(fake.state.resolveIds, ['bound-1']);
  assert.equal(await readFile(join(dir, 'binding.json'), 'utf8'), before);
});

test('恢复失败不改绑定、不新建、不匹配，之后可重试', async (t) => {
  for (const outcome of [{ error: { code: 'lost' } }, { agent: null }, {}, () => {
    throw new Error('resolve down');
  }]) {
    const dir = await makeTemp(t);
    const seed = makeFake({ id: 'saved' });
    await createChannel({
      controller: seed,
      directory: dir,
      isArchived: () => false,
    }).open();
    const before = await readFile(join(dir, 'binding.json'), 'utf8');

    const fake = makeFake({
      resolve: typeof outcome === 'function' ? outcome : () => outcome,
    });
    const channel = createChannel({
      controller: fake,
      directory: dir,
      isArchived: () => false,
    });
    await assert.rejects(channel.open());
    assert.deepEqual(fake.state.resolveIds, ['saved']);
    assert.equal(fake.state.createArgs.length, 0);
    assert.equal(fake.state.renameArgs.length, 0);
    assert.equal(channel.matches('saved'), false);
    assert.equal(await readFile(join(dir, 'binding.json'), 'utf8'), before);
  }

  const dir = await makeTemp(t);
  const seed = makeFake({ id: 'retry' });
  await createChannel({
    controller: seed,
    directory: dir,
    isArchived: () => false,
  }).open();
  let ready = false;
  const fake = makeFake({
    resolve: () => ready ? { agent: { id: 'retry' } } : { error: { code: 'pending' } },
  });
  const channel = createChannel({
    controller: fake,
    directory: dir,
    isArchived: () => false,
  });
  await assert.rejects(channel.open());
  ready = true;
  assert.equal(await channel.open(), 'retry');
  assert.deepEqual(fake.state.resolveIds, ['retry', 'retry']);
  assert.equal(channel.matches('retry'), true);
});

test('无效或损坏的绑定一律拒绝且不覆盖', async (t) => {
  const cases = [
    '{',
    '[]',
    'null',
    '{"schema":1,"sessionId":""}',
    '{"schema":1,"sessionId":42}',
    '{"schema":1,"sessionId":"  "}',
    '{"schema":2,"sessionId":"x"}',
    '{"version":1,"sessionId":"x"}',
    '{"schema":1,"sessionId":"x","title":"extra"}',
  ];
  for (const raw of cases) {
    const dir = await makeTemp(t);
    await writeFile(join(dir, 'binding.json'), raw, 'utf8');
    const fake = makeFake({ id: 'should-not-create' });
    const channel = createChannel({
      controller: fake,
      directory: dir,
      isArchived: () => false,
    });
    await assert.rejects(channel.open());
    assert.equal(fake.state.createArgs.length, 0);
    assert.equal(fake.state.renameArgs.length, 0);
    assert.equal(channel.matches('x'), false);
    assert.equal(await readFile(join(dir, 'binding.json'), 'utf8'), raw);
  }
});

test('归档 ID 拒绝复用且 matches 同步失效', async (t) => {
  const dir = await makeTemp(t);
  const seed = makeFake({ id: 'old' });
  await createChannel({
    controller: seed,
    directory: dir,
    isArchived: () => false,
  }).open();
  const before = await readFile(join(dir, 'binding.json'), 'utf8');

  let archived = true;
  const fake = makeFake();
  const channel = createChannel({
    controller: fake,
    directory: dir,
    isArchived: () => archived,
  });
  await assert.rejects(channel.open());
  assert.deepEqual(fake.state.resolveIds, []);
  assert.equal(fake.state.createArgs.length, 0);
  assert.equal(channel.matches('old'), false);
  assert.equal(await readFile(join(dir, 'binding.json'), 'utf8'), before);

  archived = false;
  assert.equal(await channel.open(), 'old');
  assert.equal(channel.matches('old'), true);
  archived = true;
  assert.equal(channel.matches('old'), false);
  await assert.rejects(channel.open());
});

test('新会话被归档或绑定读取异常时拒绝', async (t) => {
  const dir = await makeTemp(t);
  const fake = makeFake({ id: 'archived-new' });
  const channel = createChannel({
    controller: fake,
    directory: dir,
    isArchived: id => id === 'archived-new',
  });
  await assert.rejects(channel.open());
  assert.equal(fake.state.renameArgs.length, 0);
  assert.equal(channel.matches('archived-new'), false);
  await assert.rejects(readFile(join(dir, 'binding.json'), 'utf8'), { code: 'ENOENT' });

  const dir2 = await makeTemp(t);
  await mkdir(join(dir2, 'binding.json'));
  const fake2 = makeFake();
  const channel2 = createChannel({
    controller: fake2,
    directory: dir2,
    isArchived: () => false,
  });
  await assert.rejects(channel2.open());
  assert.equal(fake2.state.createArgs.length, 0);
});

test('多实例并发首次打开时独占创建并收敛到同一绑定', async (t) => {
  const dir = await makeTemp(t);
  const fakeA = makeFake({ id: 'a' });
  const fakeB = makeFake({ id: 'b' });
  const channelA = createChannel({
    controller: fakeA,
    directory: dir,
    isArchived: () => false,
  });
  const channelB = createChannel({
    controller: fakeB,
    directory: dir,
    isArchived: () => false,
  });

  const [idA, idB] = await Promise.all([channelA.open(), channelB.open()]);
  assert.equal(idA, idB);
  const binding = JSON.parse(await readFile(join(dir, 'binding.json'), 'utf8'));
  assert.deepEqual(binding, { schema: 1, sessionId: idA });
  assert.equal(channelA.matches(idA), true);
  assert.equal(channelB.matches(idA), true);
});
