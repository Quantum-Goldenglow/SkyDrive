import { spawn } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';
import { fileURLToPath } from 'node:url';

const DEFAULT_EXE_PATH = fileURLToPath(new URL('./native/SkyDrive.Native.exe', import.meta.url));
const EVENT_TYPES = new Set(['ready', 'point', 'blocked', 'stop', 'voice', 'close', 'error']);
const MAX_LINE_BYTES = 64 * 1024;
const STOP_TIMEOUT_MS = 1000;

export function createNativeBridge({
  onEvent,
  spawnImpl = spawn,
  exePath = DEFAULT_EXE_PATH,
} = {}) {
  if (typeof onEvent !== 'function') throw new TypeError('onEvent must be a function');
  if (typeof spawnImpl !== 'function') throw new TypeError('spawnImpl must be a function');

  let active = null;

  function invoke(sessionId, event) {
    try {
      onEvent(sessionId, event);
    } catch {}
  }

  function isActive(run) {
    return active === run && !run.finished && !run.stopRequested;
  }

  function toErrorEvent(error) {
    const event = {
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    };
    if (error && typeof error === 'object' && error.code !== undefined) event.code = error.code;
    return event;
  }

  function destroyStream(stream) {
    try {
      if (typeof stream?.destroy === 'function') stream.destroy();
    } catch {}
  }

  function finishRun(run) {
    if (run.finished) return;
    run.finished = true;
    if (active === run) active = null;
    if (run.stopTimer !== null) {
      clearTimeout(run.stopTimer);
      run.stopTimer = null;
    }
    const { child } = run;
    destroyStream(child?.stdin);
    destroyStream(child?.stdout);
    destroyStream(child?.stderr);
    const resolve = run.stopResolve;
    run.stopResolve = null;
    if (resolve) resolve();
  }

  function killRun(run) {
    const { child } = run;
    if (!child || run.exited || typeof child.kill !== 'function') return;
    try {
      child.kill('SIGKILL');
    } catch {}
  }

  function failRun(run, event) {
    if (run.finished) return;
    const wasActive = isActive(run);
    const shouldNotify = wasActive || active === null;
    const { sessionId } = run;
    finishRun(run);
    if (wasActive) killRun(run);
    if (shouldNotify) invoke(sessionId, event);
  }

  function handleExit(run, reader, code, signal) {
    if (run.exited) return;
    run.exited = true;
    if (run.finished) return;

    let wasActive = isActive(run);
    if (wasActive) {
      const out = run.child?.stdout;
      if (out && typeof out.read === 'function') {
        try {
          let chunk;
          while ((chunk = out.read()) !== null) reader.push(chunk);
          reader.end();
        } catch {}
      } else {
        reader.end();
      }
    }
    if (run.finished) return;

    wasActive = isActive(run);
    const shouldNotify = wasActive || active === null;
    const silentClose = run.sawClose;
    const { sessionId } = run;
    finishRun(run);
    if (shouldNotify && !silentClose) {
      invoke(sessionId, { type: 'close', code: code ?? null, signal: signal ?? null });
    }
  }

  function createReader(run) {
    const decoder = new StringDecoder('utf8');
    let pending = '';
    let pendingBytes = 0;
    let dropping = false;
    let ended = false;

    function handleLine(line) {
      if (!isActive(run)) return;
      if (line.endsWith('\r')) line = line.slice(0, -1);
      if (!line.trim()) return;
      let event;
      try {
        event = JSON.parse(line);
      } catch {
        return;
      }
      if (!event || typeof event !== 'object' || Array.isArray(event)) return;
      if (typeof event.type !== 'string' || !EVENT_TYPES.has(event.type)) return;
      if (event.type === 'close') run.sawClose = true;
      invoke(run.sessionId, event);
    }

    function feed(text) {
      if (!text || !isActive(run)) return;
      let start = 0;
      while (start < text.length) {
        if (!isActive(run)) return;
        const newline = text.indexOf('\n', start);
        if (newline === -1) {
          const part = text.slice(start);
          if (!dropping) {
            const bytes = Buffer.byteLength(part, 'utf8');
            if (pendingBytes + bytes > MAX_LINE_BYTES) {
              pending = '';
              pendingBytes = 0;
              dropping = true;
            } else {
              pending += part;
              pendingBytes += bytes;
            }
          }
          return;
        }
        const part = text.slice(start, newline);
        if (dropping) {
          dropping = false;
        } else if (pendingBytes + Buffer.byteLength(part, 'utf8') <= MAX_LINE_BYTES) {
          const line = pending + part;
          pending = '';
          pendingBytes = 0;
          handleLine(line);
        }
        pending = '';
        pendingBytes = 0;
        start = newline + 1;
      }
    }

    function push(chunk) {
      if (!isActive(run)) return;
      const text = typeof chunk === 'string' ? chunk : decoder.write(chunk);
      feed(text);
    }

    function end() {
      if (ended || !isActive(run)) return;
      ended = true;
      const tail = decoder.end();
      if (tail) feed(tail);
      if (!isActive(run)) return;
      if (!dropping && pending && pendingBytes <= MAX_LINE_BYTES) handleLine(pending);
      pending = '';
      pendingBytes = 0;
      dropping = false;
    }

    return { push, end };
  }

  function start(sessionId) {
    if (typeof sessionId !== 'string' || sessionId.length === 0) {
      throw new TypeError('sessionId must be a non-empty string');
    }
    if (active) {
      if (active.sessionId === sessionId) return api;
      const error = new Error('native bridge is already owned by another session');
      error.code = 'SESSION_BUSY';
      throw error;
    }
    if (typeof exePath !== 'string' || exePath.trim() === '') {
      const error = new Error('native helper exePath is missing');
      error.code = 'EXE_MISSING';
      throw error;
    }

    const child = spawnImpl(exePath, [], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    if (!child || typeof child.on !== 'function') {
      const error = new Error('native helper executable failed to start');
      error.code = 'EXE_MISSING';
      throw error;
    }

    const run = {
      sessionId,
      child,
      stopRequested: false,
      finished: false,
      exited: false,
      sawClose: false,
      stopTimer: null,
      stopResolve: null,
    };
    active = run;

    const reader = createReader(run);
    const { stdin, stdout, stderr } = child;
    const onStreamError = (error) => {
      if (!isActive(run)) return;
      failRun(run, toErrorEvent(error));
    };

    stdout?.on?.('data', (chunk) => reader.push(chunk));
    stdout?.on?.('end', () => reader.end());
    stdout?.on?.('error', onStreamError);
    stdin?.on?.('error', onStreamError);
    stderr?.on?.('error', onStreamError);
    stderr?.on?.('data', () => {});

    child.on('error', (error) => failRun(run, toErrorEvent(error)));
    child.on('exit', (code, signal) => handleExit(run, reader, code, signal));
    child.on('close', (code, signal) => handleExit(run, reader, code, signal));
    return api;
  }

  function stop() {
    const run = active;
    if (!run) return Promise.resolve();
    active = null;
    run.stopRequested = true;

    const done = new Promise((resolve) => {
      run.stopResolve = resolve;
    });
    const { child } = run;

    if (!run.finished && !run.exited) {
      try {
        const stdin = child.stdin;
        if (stdin && stdin.destroyed !== true && stdin.writableEnded !== true) {
          if (typeof stdin.write === 'function') stdin.write('{"type":"quit"}\n');
          if (typeof stdin.end === 'function') stdin.end();
        }
      } catch {}
      destroyStream(child.stdout);
      destroyStream(child.stderr);
    }

    if (!run.finished && !run.exited) {
      run.stopTimer = setTimeout(() => {
        run.stopTimer = null;
        if (run.finished) return;
        const { sessionId } = run;
        finishRun(run);
        killRun(run);
        if (active === null) {
          invoke(sessionId, {
            type: 'error',
            code: 'STOP_TIMEOUT',
            message: 'native helper did not stop in time',
          });
        }
      }, STOP_TIMEOUT_MS);
      run.stopTimer?.unref?.();
    }

    if (run.exited || run.finished) finishRun(run);
    return done;
  }

  function send(obj) {
    const run = active;
    if (!run || !isActive(run)) return false;
    const stdin = run.child?.stdin;
    if (!stdin || typeof stdin.write !== 'function' || stdin.destroyed === true || stdin.writableEnded === true) {
      return false;
    }
    const line = JSON.stringify(obj);
    if (typeof line !== 'string') {
      throw new TypeError('send() requires a JSON-serializable value');
    }
    try {
      stdin.write(`${line}\n`);
      return true;
    } catch (error) {
      failRun(run, toErrorEvent(error));
      return false;
    }
  }

  const api = {
    start,
    stop,
    send,
    get sessionId() {
      return active ? active.sessionId : null;
    },
  };
  return api;
}
