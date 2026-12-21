import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve as resolvePath } from 'node:path';

const TITLE = 'SkyDrive · 桌面助手';
const SCHEMA = 1;
const BINDING_FILE = 'binding.json';
const WORK_DIR = 'work';

function channelError(message) {
  return new Error(`SkyDrive: ${message}`);
}

function validateSessionId(value, source) {
  if (typeof value !== 'string' || value.trim().length === 0 ||
      value.length > 1024 || /[\u0000-\u001F\u007F]/.test(value)) {
    throw channelError(`${source} 无效。`);
  }
  return value;
}

function parseBinding(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw channelError('binding.json 不是有效 JSON。');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw channelError('binding.json 内容无效。');
  }
  const keys = Object.keys(data);
  if (keys.length !== 2 || !keys.includes('schema') || !keys.includes('sessionId') ||
      data.schema !== SCHEMA) {
    throw channelError('binding.json 结构无效。');
  }
  return validateSessionId(data.sessionId, 'binding.json 中的 sessionId');
}

function errorText(err) {
  if (err && typeof err === 'object') {
    return String(err.code ?? err.name ?? err.message ?? '未知错误');
  }
  return String(err);
}

export function createChannel({ controller, directory, isArchived = () => false } = {}) {
  if (!controller || typeof controller.create !== 'function' ||
      typeof controller.rename !== 'function' ||
      typeof controller.resolveAgent !== 'function') {
    throw new TypeError('SkyDrive: controller 缺少必需方法。');
  }
  if (typeof directory !== 'string' || directory.trim().length === 0) {
    throw new TypeError('SkyDrive: directory 必须是非空路径。');
  }
  if (typeof isArchived !== 'function') {
    throw new TypeError('SkyDrive: isArchived 必须是同步函数。');
  }

  const root = resolvePath(directory);
  const workDir = join(root, WORK_DIR);
  const bindingPath = join(root, BINDING_FILE);

  let activeId = null;
  let opening = null;

  function isArchivedNow(id) {
    const value = isArchived(id);
    if (value && typeof value.then === 'function') {
      throw channelError('isArchived 必须同步返回。');
    }
    return Boolean(value);
  }

  async function readPersisted() {
    let raw;
    try {
      raw = await readFile(bindingPath, 'utf8');
    } catch (err) {
      if (err && err.code === 'ENOENT') return null;
      throw err;
    }
    return parseBinding(raw);
  }

  async function writeBindingExclusive(sessionId) {
    const data = JSON.stringify({ schema: SCHEMA, sessionId });
    try {
      await writeFile(bindingPath, data, { encoding: 'utf8', flag: 'wx' });
      return true;
    } catch (err) {
      if (err && err.code === 'EEXIST') return false;
      throw err;
    }
  }

  async function readBindingAfterConflict() {
    let lastError;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        return parseBinding(await readFile(bindingPath, 'utf8'));
      } catch (err) {
        lastError = err;
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    }
    throw lastError;
  }

  async function restore(sessionId) {
    if (isArchivedNow(sessionId)) {
      throw channelError(`专属会话 ${sessionId} 已被归档。`);
    }
    let resolved;
    try {
      resolved = await controller.resolveAgent(sessionId);
    } catch (err) {
      throw channelError(`恢复专属会话失败（${errorText(err)}）。`);
    }
    if (!resolved || typeof resolved !== 'object' || resolved.error != null ||
        !resolved.agent) {
      const reason = resolved && resolved.error != null
        ? errorText(resolved.error)
        : '无可用 agent';
      throw channelError(`恢复专属会话失败（${reason}）。`);
    }
    activeId = sessionId;
    return sessionId;
  }

  async function initialize() {
    const persisted = await readPersisted();
    if (persisted !== null) {
      return restore(persisted);
    }

    await mkdir(workDir, { recursive: true });
    const created = await controller.create({ cwd: workDir });
    if (!created || typeof created !== 'object') {
      throw channelError('controller.create 未返回 sessionId。');
    }
    const sessionId = validateSessionId(
      created.sessionId,
      'controller.create 返回的 sessionId',
    );
    if (isArchivedNow(sessionId)) {
      throw channelError(`专属会话 ${sessionId} 已被归档。`);
    }
    await controller.rename({ sessionId, title: TITLE });

    if (await writeBindingExclusive(sessionId)) {
      activeId = sessionId;
      return sessionId;
    }

    const winner = await readBindingAfterConflict();
    return restore(winner);
  }

  function open() {
    if (activeId !== null) {
      const id = activeId;
      try {
        if (isArchivedNow(id)) {
          activeId = null;
          return Promise.reject(channelError(`专属会话 ${id} 已被归档。`));
        }
      } catch (err) {
        activeId = null;
        return Promise.reject(err);
      }
      return Promise.resolve(id);
    }

    if (opening === null) {
      const pending = initialize();
      opening = pending;
      const clear = () => {
        if (opening === pending) opening = null;
      };
      pending.then(clear, clear);
    }
    return opening;
  }

  function matches(sessionId) {
    if (activeId === null || typeof sessionId !== 'string' || sessionId !== activeId) {
      return false;
    }
    try {
      return !isArchivedNow(sessionId);
    } catch {
      return false;
    }
  }

  return { open, matches };
}
