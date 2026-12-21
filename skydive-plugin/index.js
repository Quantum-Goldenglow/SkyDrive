/**
 * SkyDrive for DeepSeek Harness — Host half.
 *
 * The Host owns the small, persistent preference file and the live per-session
 * state. It turns the floating Client bar into ordinary DSH follow-up/steering
 * messages, so the real Session log remains the source of truth. All desktop
 * access stays in DSH's own Computer Use implementation and its permission
 * system; this plugin never synthesizes desktop input itself.
 */
import fs from 'node:fs'
import os from 'node:os'
import { createChannel } from './channel.js'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(PLUGIN_DIR, 'data')
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json')
const API_PREFIX = '/skydive-api'
const MAX_COMMAND_CHARS = 4000
const MAX_CUSTOM_CHARS = 2000
const MAX_REPLY_CHARS = 12000
const MAX_ACTIVITIES = 12
const POINTER_TTL_MS = 15000
const MAX_DESKTOP_STATUS_CHARS = 200
const MAX_DESKTOP_EVENT_CHARS = 500
const MAX_POINT_FIELD_CHARS = 200
const MAX_HINT_CHARS = 40

import {createNativeBridge as moduleCreateNativeBridge} from './native-bridge.js'
import {createPointerContext as moduleCreatePointerContext} from './pointer-context.js'

const DEFAULT_SETTINGS = Object.freeze({
  customInstructions: '',
  actionSpeed: 'balanced',
  hotkey: 'Ctrl+Shift+Space',
  autoSendVoice: true,
  showHints: true,
})

const HOTKEYS = new Set(['Ctrl+Shift+Space', 'Ctrl+Alt+Space', 'Alt+Shift+Space'])
const SPEEDS = new Set(['deliberate', 'balanced', 'fast'])

const SPEED_TEXT = {
  deliberate: '从容：先确认当前窗口与目标，再小步操作；每一步后重新观察，宁可多看一眼。',
  balanced: '均衡：在确认目标后直接操作，操作后检查结果；避免重复观察同一不变画面。',
  fast: '快速：目标已明确时连续完成常规步骤，少做重复观察；界面变化、失败或涉及输入时再重新截图确认。',
}

const SKYDIVE_GUIDANCE = `## SkyDrive 模式（DeepSeek Harness 插件）

当用户消息以 \`[SkyDrive]\` 或 \`[SkyDrive · 继续]\` 开头时，它来自 DeepSeek Harness 的 SkyDrive 悬浮操作栏，是用户对当前桌面的实时请求。把这类消息当作已经获准开始的任务：

- 你的首要目标是帮用户看屏幕、指路，或直接使用现有的 Computer Use 工具（例如 \`cua_run_code\`，或可见的 \`cua\`）操作电脑。不要只回复“我无法操作电脑”；先检查当前 Agent 是否具备电脑操作工具。如果确实没有，请明确告诉用户需要切换到支持 Computer Use 的会话或代理预设，不要假装操作成功。
- 对“在哪里、怎么打开、教教我”这类指导请求，优先给出简明、可照做的步骤或屏幕说明，不要擅自替用户改动。对“帮我点、帮我改、帮我完成”这类请求，直接开始操作，不要再次询问是否开始。
- 调用电脑操作工具前先确认它的能力；按 DSH 的 Computer Use 规则选择应用或窗口，读取无障碍树或截图，再执行操作。只处理任务相关的内容。权限审批、隐私和不可逆操作的确认规则始终优先于本段。
- 屏幕随时会变化，一切以最新观察为准。先观察再操作，操作后验证结果；失败或界面变化时重新读取，不要盲目重试。动作保持简洁，减少无关解释。
- 用户可能在任务进行中补充或改变要求（消息以 \`[SkyDrive · 继续]\` 开头）。把最新要求放在首位，保留仍然有效的工作，不要从头重做。
- 任务完成或确实无法继续时，用简短的一段话告诉用户已经做了什么，或卡在哪里、需要用户做什么。`

/** @typedef {'idle'|'queued'|'working'|'stopping'|'done'|'stopped'|'error'} Phase */

function clampText(value, max) {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function normalizeSettings(value) {
  const source = value && typeof value === 'object' ? value : {}
  return {
    customInstructions: clampText(source.customInstructions, MAX_CUSTOM_CHARS),
    actionSpeed: SPEEDS.has(source.actionSpeed) ? source.actionSpeed : DEFAULT_SETTINGS.actionSpeed,
    hotkey: HOTKEYS.has(source.hotkey) ? source.hotkey : DEFAULT_SETTINGS.hotkey,
    autoSendVoice: typeof source.autoSendVoice === 'boolean' ? source.autoSendVoice : DEFAULT_SETTINGS.autoSendVoice,
    showHints: typeof source.showHints === 'boolean' ? source.showHints : DEFAULT_SETTINGS.showHints,
  }
}

function loadSettings() {
  try {
    return normalizeSettings(JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')))
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

function saveSettings(next) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const target = normalizeSettings(next)
  const temporary = `${SETTINGS_FILE}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(temporary, `${JSON.stringify(target, null, 2)}\n`, 'utf8')
  try {
    for (let n = 0; ; n++) {
      try { fs.renameSync(temporary, SETTINGS_FILE); break }
      catch (e) {
        if (n === 5 || !['EBUSY','EPERM','EACCES'].includes(e.code)) throw e
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15 * (n + 1))
      }
    }
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary)
  }
  return target
}

function formatSkyDriveMessage(text, steering, settings, suffix = '') {
  const head = steering ? `[SkyDrive · 继续] ${text}` : `[SkyDrive] ${text}`
  const preferences = []
  if (settings.customInstructions.trim()) {
    preferences.push(`用户自定义偏好：${settings.customInstructions.trim()}`)
  }
  if (settings.actionSpeed !== 'balanced') {
    preferences.push(`操作节奏：${SPEED_TEXT[settings.actionSpeed]}`)
  }
  const base = preferences.length === 0
    ? head
    : `${head}\n\n（SkyDrive 偏好，仅作工作风格参考）\n- ${preferences.join('\n- ')}`
  return suffix ? `${base}\n\n${suffix}` : base
}

function jsonResponse(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

function readJson(req, limit = 128 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        const error = new Error('request body is too large')
        error.httpStatus = 413
        reject(error)
        req.removeAllListeners('data')
        req.resume()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (size === 0) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        const error = new Error('request body is not valid JSON')
        error.httpStatus = 400
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

function failure(code, message, extra = {}) {
  return { ok: false, error: { code, message, ...extra } }
}

export const inject = ['webServer', 'agents', 'systemPrompt', 'sessionController']

export function apply(ctx, options = {}) {
  let settings = loadSettings()
  const directory = path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'storages', 'skydrive')
  const channel = typeof options.createChannel === 'function' ? options.createChannel() : createChannel({
    controller: ctx.sessionController,
    directory,
    isArchived: id => ctx.get('workspaceRegistry')?.archivedSessionIds?.includes(id) ?? false
  })
  /** @type {Map<string, any>} */
  const runs = new Map()
  /** @type {Map<string, any>} */
  const desktops = new Map()
  let activeDesktopSession = null
  const createBridge = typeof options?.createNativeBridge === 'function'
    ? options.createNativeBridge
    : moduleCreateNativeBridge
  const createPointers = typeof options?.createPointerContext === 'function'
    ? options.createPointerContext
    : moduleCreatePointerContext
  const pointerContext = createPointers({ ttl: POINTER_TTL_MS })
  const bridge = createBridge({ onEvent: handleNativeEvent })

  ctx.effect(() => ctx.systemPrompt.section({
    name: 'plugin:skydive',
    order: 920,
    text: SKYDIVE_GUIDANCE,
  }), 'skydive: model guidance')

  ctx.effect(() => () => {
    for (const desktop of desktops.values()) {
      desktop.enabled = false
      desktop.point = null
    }
    activeDesktopSession = null
    try { pointerContext.clear() } catch {}
    try {
      if (typeof bridge?.stop === 'function') bridge.stop()
    } catch {}
  }, 'skydive: native bridge cleanup')

  function freshState(sessionId) {
    return {
      sessionId,
      active: false,
      phase: 'idle',
      stopping: false,
      runId: 0,
      startedAt: 0,
      runningSince: 0,
      accumulatedMs: 0,
      lastUserText: '',
      reply: '',
      liveText: '',
      errorText: '',
      failed: false,
      pending: [],
      pendingSeq: 0,
      activity: null,
      activities: [],
      usedTarget: false,
      updatedAt: Date.now(),
    }
  }

  function ensureState(sessionId) {
    let state = runs.get(sessionId)
    if (!state) {
      state = freshState(sessionId)
      runs.set(sessionId, state)
    }
    return state
  }

  function ensureDesktop(sessionId) {
    let desktop = desktops.get(sessionId)
    if (!desktop) {
      desktop = { enabled: false, point: null, seq: 0, event: null, message: '', epoch: 0 }
      desktops.set(sessionId, desktop)
    }
    return desktop
  }

  function desktopSnapshot(sessionId) {
    const desktop = desktops.get(sessionId)
    if (desktop?.point && !pointerContext.select('')) desktop.point = null
    if (!desktop) {
      return { enabled: false, point: null, seq: 0, event: null, message: '', epoch: 0 }
    }
    return {
      enabled: Boolean(desktop.enabled),
      point: desktop.point ? { ...desktop.point } : null,
      seq: desktop.seq,
      event: desktop.event,
      message: desktop.message,
      epoch: desktop.epoch,
    }
  }

  function pointView(target) {
    if (!target || typeof target !== 'object') return null
    const read = (value) => clampText(
      typeof value === 'string' ? value : value == null ? '' : String(value),
      MAX_POINT_FIELD_CHARS,
    )
    return { app: read(target.app), name: read(target.name), role: read(target.role) }
  }

  function clearDesktopTarget(sessionId) {
    const desktop = desktops.get(sessionId)
    if (desktop) desktop.point = null
    if (!activeDesktopSession || activeDesktopSession === sessionId) pointerContext.clear()
  }

  function bridgeSessionId() {
    try {
      const id = bridge?.sessionId
      return typeof id === 'string' && id ? id : null
    } catch {
      return null
    }
  }

  function desktopActiveFor(sessionId) {
    const desktop = desktops.get(sessionId)
    return Boolean(desktop && desktop.enabled && activeDesktopSession === sessionId)
  }

  function desktopEventText(obj) {
    const raw = typeof obj?.message === 'string'
      ? obj.message
      : typeof obj?.text === 'string' ? obj.text : ''
    return clampText(raw.trim(), MAX_DESKTOP_EVENT_CHARS)
  }

  function pointerSuffix(sessionId, text) {
    const desktop = desktops.get(sessionId)
    if (!desktop || !desktop.point) return ''
    try {
      const formatted = pointerContext.format(text)
      return typeof formatted === 'string' ? formatted : ''
    } catch {
      return ''
    }
  }

  function releaseDesktop(sessionId) {
    const desktop = desktops.get(sessionId)
    const owned = Boolean((desktop && desktop.enabled) || activeDesktopSession === sessionId || bridgeSessionId() === sessionId)
    if (desktop) {
      desktop.enabled = false
      desktop.point = null
    }
    if (activeDesktopSession === sessionId) activeDesktopSession = null
    if (owned) {
      try { pointerContext.clear() } catch {}
      try {
        if (typeof bridge?.stop === 'function') bridge.stop()
      } catch {}
    }
  }

  function handleNativeEvent(sessionId, obj) {
    if (typeof sessionId !== 'string' || !sessionId || !obj || typeof obj !== 'object') return
    const desktop = desktops.get(sessionId)
    if (!desktop || !desktop.enabled || activeDesktopSession !== sessionId) return
    const type = obj.type
    if (type === 'point') {
      let accepted = false
      try { accepted = Boolean(pointerContext.push(obj.target)) } catch { accepted = false }
      if (accepted) {
        desktop.point = pointView(obj.target)
      } else {
        desktop.point = null
        try { pointerContext.clear() } catch {}
      }
      return
    }
    if (type === 'ready') {
      if (desktop.event === 'voice' || desktop.event === 'stop' || desktop.event === 'error') return
      desktop.seq++
      desktop.event = 'ready'
      desktop.message = desktopEventText(obj)
      return
    }
    if (type === 'voice') {
      desktop.seq += 1
      desktop.event = 'voice'
      desktop.message = desktopEventText(obj)
      return
    }
    if (type === 'blocked') {
      desktop.seq += 1
      desktop.event = 'error'
      desktop.message = desktopEventText(obj) || '桌面浮条操作被阻止。'
      clearDesktopTarget(sessionId)
      return
    }
    if (type === 'error') {
      desktop.seq += 1
      desktop.event = 'error'
      desktop.message = desktopEventText(obj) || '桌面浮条出错。'
      if (!bridgeSessionId()) { desktop.epoch += 1; releaseDesktop(sessionId) }
      clearDesktopTarget(sessionId)
      return
    }
    if (type === 'stop') {
      desktop.seq += 1
      desktop.event = 'stop'
      desktop.message = desktopEventText(obj)
      try { handleStop(sessionId) } catch {}
      return
    }
    if (type === 'close') {
      desktop.seq += 1
      desktop.epoch += 1
      desktop.event = 'close'
      desktop.message = desktopEventText(obj)
      desktop.enabled = false
      if (activeDesktopSession === sessionId) activeDesktopSession = null
      const state = runs.get(sessionId)
      if (state) state.usedTarget = false
      clearDesktopTarget(sessionId)
      try {
        if (typeof bridge?.stop === 'function') bridge.stop()
      } catch {}
    }
  }

  function handleDesktop(sessionId, enabled) {
    const agent = ctx.agents.get(sessionId)
    if (!agent) {
      return {
        status: 409,
        body: failure('session-not-live', '专属会话不在运行中，无法开关桌面浮条。'),
      }
    }
    const currentOwner = activeDesktopSession
    const currentBridge = bridgeSessionId()
    if (enabled) {
      if (currentOwner && currentOwner !== sessionId) {
        return { status: 409, body: failure('desktop-busy', '桌面浮条正被其他会话使用，不能跨会话抢占。') }
      }
      if (currentBridge && currentBridge !== sessionId) {
        return { status: 409, body: failure('desktop-busy', '桌面浮条正被其他会话使用，不能跨会话抢占。') }
      }
      const desktop = ensureDesktop(sessionId)
      if (desktop.enabled && activeDesktopSession === sessionId) {
        return { status: 200, body: { ok: true, ...snapshotFor(sessionId) } }
      }
      clearDesktopTarget(sessionId)
      desktop.point = null
      desktop.enabled = true
      desktop.event = null
      desktop.message = ''
      activeDesktopSession = sessionId
      try {
        if (typeof bridge?.start !== 'function') throw new Error('native bridge is unavailable')
        bridge.start(sessionId)
      } catch (error) {
        desktop.enabled = false
        activeDesktopSession = null
        clearDesktopTarget(sessionId)
        desktop.seq += 1
        desktop.event = 'error'
        const message = error instanceof Error ? error.message : String(error)
        desktop.message = clampText(`无法开启桌面浮条：${message}`, MAX_DESKTOP_EVENT_CHARS)
        return {
          status: 500,
          body: { ...snapshotFor(sessionId), ok: false, error: { code: 'desktop-start-failed', message: desktop.message } },
        }
      }
      return { status: 200, body: { ok: true, ...snapshotFor(sessionId) } }
    }
    if (currentOwner && currentOwner !== sessionId) {
      return { status: 409, body: failure('desktop-busy', '桌面浮条正被其他会话使用，不能跨会话关闭。') }
    }
    if (currentBridge && currentBridge !== sessionId) {
      return { status: 409, body: failure('desktop-busy', '桌面浮条正被其他会话使用，不能跨会话关闭。') }
    }
    const desktop = desktops.get(sessionId)
    if (!desktop || !desktop.enabled) {
      if (desktop) desktop.enabled = false
      if (activeDesktopSession === sessionId || currentOwner === null) clearDesktopTarget(sessionId)
      return { status: 200, body: { ok: true, ...snapshotFor(sessionId) } }
    }
    desktop.enabled = false
    desktop.epoch += 1
    if (activeDesktopSession === sessionId) activeDesktopSession = null
    desktop.seq += 1
    desktop.event = 'close'
    desktop.message = ''
    const state = runs.get(sessionId)
    if (state) state.usedTarget = false
    clearDesktopTarget(sessionId)
    try {
      if (typeof bridge?.stop === 'function') bridge.stop()
    } catch (error) {
      desktop.seq += 1
      desktop.event = 'error'
      const message = error instanceof Error ? error.message : String(error)
      desktop.message = clampText(`关闭桌面浮条时出错：${message}`, MAX_DESKTOP_EVENT_CHARS)
    }
    return { status: 200, body: { ok: true, ...snapshotFor(sessionId) } }
  }

  function handleDesktopStatus(sessionId, rawText) {
    if (!desktopActiveFor(sessionId)) {
      return { status: 409, body: failure('desktop-not-active', '专属会话的桌面浮条未开启。') }
    }
    const text = clampText(typeof rawText === 'string' ? rawText : '', MAX_DESKTOP_STATUS_CHARS)
    try {
      if (typeof bridge?.send !== 'function') throw new Error('native bridge is unavailable')
      bridge.send({ type: 'status', text })
    } catch (error) {
      clearDesktopTarget(sessionId)
      const message = error instanceof Error ? error.message : String(error)
      return {
        status: 500,
        body: failure('desktop-send-failed', `没能把状态发给桌面浮条：${message}`),
      }
    }
    return { status: 200, body: { ok: true, ...snapshotFor(sessionId) } }
  }

  function elapsedMs(state) {
    return Math.max(0, state.accumulatedMs + (state.runningSince ? Date.now() - state.runningSince : 0))
  }

  function finishClock(state, now = Date.now()) {
    if (state.runningSince) {
      state.accumulatedMs += Math.max(0, now - state.runningSince)
      state.runningSince = 0
    }
  }

  function publicState(state) {
    return {
      sessionId: state.sessionId,
      active: state.active,
      phase: state.phase,
      runId: state.runId,
      startedAt: state.startedAt || null,
      elapsedMs: elapsedMs(state),
      lastUserText: state.lastUserText,
      reply: state.reply,
      liveText: state.liveText,
      errorText: state.errorText,
      pending: state.pending.map((entry) => ({ ...entry })),
      activity: state.activity,
      activities: state.activities.slice(-8),
      updatedAt: state.updatedAt,
    }
  }

  function recordActivity(state, activity) {
    state.activity = activity
    state.activities.push(activity)
    if (state.activities.length > MAX_ACTIVITIES) state.activities.splice(0, state.activities.length - MAX_ACTIVITIES)
    state.updatedAt = Date.now()
  }

  function capabilities() {
    let cuaProvider = null
    try {
      cuaProvider = ctx.get('computerUse')?.providerName ?? null
    } catch {
      cuaProvider = null
    }
    let speechService = false
    try {
      speechService = Boolean(ctx.get('speechToText'))
    } catch {
      speechService = false
    }
    return {
      computerUse: cuaProvider !== null,
      cuaProvider: cuaProvider === null ? null : String(cuaProvider),
      speechService,
      pluginVersion: '1.1.1',
    }
  }

  function snapshotFor(sessionId) {
    const agent = ctx.agents.get(sessionId)
    const state = runs.get(sessionId) ?? freshState(sessionId)
    // Reconcile if an event was missed while the Client was disconnected.
    if (state.active && agent && agent.status === 'idle' && state.phase !== 'stopping') {
      finishIdle(state, false)
    }
    return {
      ok: true,
      serverTime: Date.now(),
      state: publicState(state),
      sessionLive: Boolean(agent),
      sessionBusy: Boolean(agent && agent.status === 'running' && !state.active),
      settings,
      capabilities: capabilities(),
      desktop: desktopSnapshot(sessionId),
    }
  }

  function finishIdle(state, stopped) {
    finishClock(state)
    state.active = false
    const failed = !stopped && state.failed
    state.phase = stopped ? 'stopped' : failed ? 'error' : 'done'
    state.stopping = false
    if (failed) {
      state.liveText = ''
    } else if (!stopped && state.liveText.trim()) {
      state.reply = state.liveText.trim().slice(0, MAX_REPLY_CHARS)
    }
    state.liveText = ''
    state.pending = []
    state.failed = false
    state.activity = null
    state.updatedAt = Date.now()
    const succeeded = !stopped && !failed
    const usedTarget = Boolean(state.usedTarget)
    state.usedTarget = false
    if (succeeded && usedTarget && state.reply) {
      sendDesktopHint(state.sessionId, state.reply.slice(0, MAX_HINT_CHARS))
    }
  }

  function sendDesktopHint(sessionId, text) {
    if (!desktopActiveFor(sessionId)) return
    try {
      if (typeof bridge?.send !== 'function') return
      bridge.send({ type: 'hint', text })
    } catch {
      clearDesktopTarget(sessionId)
    }
  }

  function handleCommand(sessionId, rawText, epoch) {
    const text = clampText(typeof rawText === 'string' ? rawText.trim() : '', MAX_COMMAND_CHARS)
    if (!text) return { status: 400, body: failure('empty-command', '请输入要让 SkyDrive 做的事。') }
    if (epoch !== undefined) {
      const currentEpoch = desktopSnapshot(sessionId).epoch
      if (typeof epoch !== 'number' || !Number.isFinite(epoch) || epoch !== currentEpoch) {
        return {
          status: 409,
          body: failure('epoch-mismatch', '这条请求已因停止而失效，请重新发起。'),
        }
      }
    }
    const agent = ctx.agents.get(sessionId)
    if (!agent) {
      return {
        status: 409,
        body: failure('session-not-live', '专属会话不在运行中，无法从 SkyDrive 栏提交。请先刷新或重新打开这个会话。'),
      }
    }
    const state = ensureState(sessionId)
    const now = Date.now()
    const desktop = desktops.get(sessionId)
    const suffix = desktop?.point ? pointerSuffix(sessionId, text) : ''
    const hasPoint = Boolean(suffix)

    if (state.active) {
      if (state.phase === 'stopping') {
        return { status: 409, body: failure('stopping', '正在停止上一个任务，请稍候再试。') }
      }
      if (agent.status === 'running') {
        try {
          agent.steer({
            id: randomUUID(),
            role: 'user',
            content: [{ type: 'text', text: formatSkyDriveMessage(text, true, settings, suffix) }],
            source: { kind: 'user' },
          })
        } catch (error) {
          return { status: 500, body: failure('steer-failed', `没能把补充要求送达：${error instanceof Error ? error.message : String(error)}`) }
        }
        state.lastUserText = text
        state.usedTarget = Boolean(state.usedTarget || hasPoint)
        state.updatedAt = now
        clearDesktopTarget(sessionId)
        return { status: 200, body: { ok: true, mode: 'steer', ...snapshotFor(sessionId) } }
      }
      // The driver is already idle but the transition event has not been
      // observed yet. Reconcile before starting a fresh SkyDrive request.
      finishIdle(state, false)
    }

    if (agent.status === 'running') {
      return {
        status: 409,
        body: failure('agent-busy', '专属会话正忙于其他任务。请等它完成，或先停止当前回复，再从 SkyDrive 栏启动。'),
      }
    }

    state.runId += 1
    state.active = true
    state.phase = 'queued'
    state.stopping = false
    state.startedAt = now
    state.runningSince = 0
    state.accumulatedMs = 0
    state.lastUserText = text
    state.reply = ''
    state.liveText = ''
    state.errorText = ''
    state.failed = false
    state.pending = []
    state.activity = null
    state.activities = []
    state.usedTarget = false
    state.updatedAt = now

    try {
      agent.followup({
        id: randomUUID(),
        role: 'user',
        content: [{ type: 'text', text: formatSkyDriveMessage(text, false, settings, suffix) }],
        source: { kind: 'user' },
      })
    } catch (error) {
      state.active = false
      state.phase = 'error'
      state.errorText = `没能把任务交给专属会话：${error instanceof Error ? error.message : String(error)}`
      state.updatedAt = Date.now()
      return { status: 500, body: { ...snapshotFor(sessionId), ok: false, error: { code: 'followup-failed', message: state.errorText } } }
    }

    state.usedTarget = hasPoint
    clearDesktopTarget(sessionId)
    if (agent.status === 'running' && !state.runningSince) {
      state.phase = 'working'
      state.runningSince = Date.now()
    }
    state.updatedAt = Date.now()
    return { status: 200, body: { ok: true, mode: 'followup', ...snapshotFor(sessionId) } }
  }

  function handleStop(sessionId) {
    let desktop = desktops.get(sessionId)
    if (!desktop && ctx.agents.get(sessionId)) desktop = ensureDesktop(sessionId)
    if (desktop) desktop.epoch += 1
    const state = runs.get(sessionId)
    if (!activeDesktopSession || activeDesktopSession === sessionId) {
      clearDesktopTarget(sessionId)
    } else if (desktop) {
      desktop.point = null
    }
    if (state) state.usedTarget = false
    if (!state || !state.active) {
      return { status: 200, body: snapshotFor(sessionId) }
    }
    const agent = ctx.agents.get(sessionId)
    state.stopping = true
    state.phase = 'stopping'
    state.updatedAt = Date.now()
    if (agent && agent.status === 'running') {
      try {
        agent.cancel({ kind: 'user' })
      } catch (error) {
        state.errorText = `停止时出错：${error instanceof Error ? error.message : String(error)}`
        state.updatedAt = Date.now()
        return { status: 500, body: { ...snapshotFor(sessionId), ok: false, error: { code: 'stop-failed', message: state.errorText } } }
      }
    } else {
      finishIdle(state, true)
    }
    return { status: 200, body: snapshotFor(sessionId) }
  }

  function handleSettings(rawPatch) {
    if (!rawPatch || typeof rawPatch !== 'object' || Array.isArray(rawPatch)) {
      return { status: 400, body: failure('invalid-settings', '设置内容格式不正确。') }
    }
    const patch = {}
    if ('customInstructions' in rawPatch) {
      if (typeof rawPatch.customInstructions !== 'string') return { status: 400, body: failure('invalid-settings', '自定义指令必须是文字。') }
      patch.customInstructions = rawPatch.customInstructions.slice(0, MAX_CUSTOM_CHARS)
    }
    if ('actionSpeed' in rawPatch) {
      if (!SPEEDS.has(rawPatch.actionSpeed)) return { status: 400, body: failure('invalid-settings', '未知的操作节奏。') }
      patch.actionSpeed = rawPatch.actionSpeed
    }
    if ('hotkey' in rawPatch) {
      if (!HOTKEYS.has(rawPatch.hotkey)) return { status: 400, body: failure('invalid-settings', '不支持的快捷键。') }
      patch.hotkey = rawPatch.hotkey
    }
    if ('autoSendVoice' in rawPatch) {
      if (typeof rawPatch.autoSendVoice !== 'boolean') return { status: 400, body: failure('invalid-settings', '语音自动发送开关格式不正确。') }
      patch.autoSendVoice = rawPatch.autoSendVoice
    }
    if ('showHints' in rawPatch) {
      if (typeof rawPatch.showHints !== 'boolean') return { status: 400, body: failure('invalid-settings', '提示开关格式不正确。') }
      patch.showHints = rawPatch.showHints
    }
    try {
      settings = saveSettings({ ...settings, ...patch })
    } catch (error) {
      return { status: 500, body: failure('settings-save-failed', `没能保存设置：${error instanceof Error ? error.message : String(error)}`) }
    }
    return { status: 200, body: { ok: true, settings } }
  }

  function summarizeError(error) {
    if (typeof error === 'string') return error.trim().slice(0, 500)
    if (error && typeof error === 'object') {
      const direct = error.message
      if (typeof direct === 'string' && direct.trim()) return direct.trim().slice(0, 500)
      const nested = error.error?.message
      if (typeof nested === 'string' && nested.trim()) return nested.trim().slice(0, 500)
      try {
        const serialized = JSON.stringify(error)
        if (serialized && serialized !== '{}') return serialized.slice(0, 500)
      } catch {}
    }
    return '模型或工具调用失败，详情见「SkyDrive · 桌面助手」会话。'
  }

  /**
   * Track an outstanding approval/question without ever claiming it. Prepending
   * this observer lets it see the request before the Client-facing answerer
   * owns the waterfall; calling next() preserves that answerer unchanged.
   * The reply itself is still answered only by the user in DSH's own card.
   */
  function markPending(agent, kind, meta = {}) {
    if (!agent) return null
    const state = runs.get(agent.id)
    if (!state || !state.active || state.stopping) return null
    state.pendingSeq += 1
    const entry = { id: state.pendingSeq, kind, since: Date.now(), ...meta }
    state.pending.push(entry)
    state.updatedAt = Date.now()
    return entry.id
  }

  function clearPending(agent, id) {
    if (!agent || id === null) return
    const state = runs.get(agent.id)
    if (!state) return
    const before = state.pending.length
    state.pending = state.pending.filter((entry) => entry.id !== id)
    if (state.pending.length !== before) state.updatedAt = Date.now()
  }

  ctx.on('approval/request', async (req, next) => {
    const meta = req?.toolName ? { tool: String(req.toolName).slice(0, 80) } : {}
    const pendingId = markPending(req?.agent, 'approval', meta)
    try {
      return await next()
    } finally {
      clearPending(req?.agent, pendingId)
    }
  }, { prepend: true })

  ctx.on('user-questions/request', async (request, next) => {
    const count = Array.isArray(request?.questions) ? request.questions.length : 1
    const pendingId = markPending(request?.agent, 'question', { count: Math.min(count, 10) })
    try {
      return await next()
    } finally {
      clearPending(request?.agent, pendingId)
    }
  }, { prepend: true })

  ctx.on('agent/error', ({ agent, error }) => {
    const state = runs.get(agent.id)
    if (!state || !state.active || state.stopping) return
    state.failed = true
    state.errorText = summarizeError(error)
    state.updatedAt = Date.now()
  })

  ctx.on('agent/status', ({ agent, status }) => {
    const state = runs.get(agent.id)
    if (!state || !state.active) return
    const now = Date.now()
    if (status === 'running') {
      if (state.phase === 'queued' || state.phase === 'working') state.phase = 'working'
      if (!state.runningSince) state.runningSince = now
    } else {
      finishIdle(state, state.stopping)
    }
    state.updatedAt = now
  })

  ctx.on('agent/assistant-stream', ({ agent, frame }) => {
    const state = runs.get(agent.id)
    if (!state || !state.active) return
    if (frame.type === 'start') {
      state.liveText = ''
      if (state.phase !== 'stopping') state.phase = 'working'
      state.updatedAt = Date.now()
      return
    }
    if (frame.type === 'chunk') {
      const chunk = frame.chunk
      if (chunk.type === 'text-delta') {
        if (state.liveText.length < MAX_REPLY_CHARS) {
          state.liveText = (state.liveText + chunk.text).slice(0, MAX_REPLY_CHARS)
        }
        state.updatedAt = Date.now()
      } else if (chunk.type === 'tool-call-delta' && chunk.name && state.activity?.tool !== chunk.name) {
        recordActivity(state, { kind: 'tool', tool: chunk.name, at: Date.now() })
      } else if (chunk.type === 'reasoning-delta' && !state.activity) {
        recordActivity(state, { kind: 'thinking', at: Date.now() })
      }
      return
    }
    if (frame.type === 'end') {
      if (frame.outcome?.kind === 'committed' && state.liveText.trim()) {
        state.reply = state.liveText.trim().slice(0, MAX_REPLY_CHARS)
      }
      state.liveText = ''
      state.updatedAt = Date.now()
    }
  })

  ctx.on('cua/operation-prepare', (event) => {
    const state = runs.get(event.sessionId)
    if (!state || !state.active) return
    const record = { kind: 'cua', method: event.method, at: Date.now() }
    const input = event.input
    if (input && typeof input === 'object') {
      if (input.type === 'pointer') {
        record.gesture = input.gesture
        if (Number.isFinite(input.x)) record.x = Math.round(input.x)
        if (Number.isFinite(input.y)) record.y = Math.round(input.y)
      } else if (input.type === 'key') {
        record.key = String(input.key ?? '')
        record.modifiers = Array.isArray(input.modifiers) ? input.modifiers.map(String).slice(0, 6) : []
      } else if (input.type === 'text') {
        // Never retain typed text here: it may contain credentials or private data.
        record.chars = typeof input.text === 'string' ? input.text.length : 0
      }
    }
    recordActivity(state, record)
  })

  ctx.on('agent/disposed', ({ agent }) => {
    const state = runs.get(agent.id)
    if (state && state.active) {
      finishClock(state)
      state.active = false
      state.stopping = false
      state.phase = 'error'
      state.errorText = '会话已结束，SkyDrive 任务已停止。'
      state.liveText = ''
      state.pending = []
      state.failed = false
      state.activity = null
      state.usedTarget = false
      state.updatedAt = Date.now()
    }
    releaseDesktop(agent.id)
  })

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: API_PREFIX,
    handler: async (req, res) => {
      try {
        const url = new URL(req.url ?? '/', 'http://skydive.local')
        const endpoint = url.pathname.slice(API_PREFIX.length).replace(/^\/+|\/+$/g, '')
        const method = req.method ?? 'GET'
        if (endpoint === 'state' && method === 'GET') {
          const sessionId = url.searchParams.get('sessionId') ?? ''
          if (!sessionId) {
            jsonResponse(res, 400, failure('missing-session', '缺少 sessionId。'))
            return
          }
          if (!channel.matches(sessionId)) {
            jsonResponse(res, 409, failure('channel-mismatch','请重新打开 SkyDrive 专属会话。'))
            return
          }
          jsonResponse(res, 200, snapshotFor(sessionId))
          return
        }
        if (endpoint === 'state') {
          jsonResponse(res, 405, failure('method-not-allowed', '不支持的请求方法。'))
          return
        }
        if (method !== 'POST') {
          jsonResponse(res, 405, failure('method-not-allowed', '不支持的请求方法。'))
          return
        }
        const body = await readJson(req)
        if (endpoint === 'channel') {
          try {
            const sessionId = await channel.open()
            if (!channel.matches(sessionId)) throw new Error('专属会话不可用')
            jsonResponse(res, 200, {ok:true, sessionId})
          } catch (e) {
            jsonResponse(res, 409, failure('channel-unavailable',String(e.message || '无法打开专属会话').slice(0,160)))
          }
          return
        }
        if (['command','stop','desktop','desktop-status','attach'].includes(endpoint) && body.sessionId && !channel.matches(body.sessionId)) {
          jsonResponse(res, 409, failure('channel-mismatch','已阻止跨会话操作，请重新打开 SkyDrive。'))
          return
        }
        // Only revive a persisted conversation for an explicit user action.
        // Polling /state must stay read-only, even after reopening Harness.
        if (endpoint === 'attach' || endpoint === 'command' || (endpoint === 'desktop' && body.enabled === true)) {
          const id = typeof body.sessionId === 'string' ? body.sessionId : ''
          if (id && !ctx.agents.get(id)) {
            const controller = ctx.sessionController ?? ctx.get('sessionController')
            if (controller?.resolveAgent) {
              const resolved = await controller.resolveAgent(id)
              if (resolved?.error) {
                const reason = String(resolved.error.code || resolved.error.name || '无法加载已保存的会话').slice(0,100)
                jsonResponse(res,409,failure('session-not-live','会话恢复失败（'+reason+'）。请重新打开 SkyDrive 后重试。'))
                return
              }
            }
          }
          if (endpoint === 'attach') {
            if (id && ctx.agents.get(id)) jsonResponse(res, 200, snapshotFor(id))
            else jsonResponse(res, 409, failure('session-not-live','会话尚未加载，请重新打开 SkyDrive。'))
            return
          }
        }
        if (endpoint === 'command') {
          const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
          if (!sessionId) {
            jsonResponse(res, 400, failure('missing-session', '缺少 sessionId。'))
            return
          }
          const result = handleCommand(sessionId, body.text, body.epoch)
          jsonResponse(res, result.status, result.body)
          return
        }
        if (endpoint === 'stop') {
          const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
          if (!sessionId) {
            jsonResponse(res, 400, failure('missing-session', '缺少 sessionId。'))
            return
          }
          const result = handleStop(sessionId)
          jsonResponse(res, result.status, result.body)
          return
        }
        if (endpoint === 'desktop') {
          const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
          if (!sessionId) {
            jsonResponse(res, 400, failure('missing-session', '缺少 sessionId。'))
            return
          }
          if (typeof body.enabled !== 'boolean') {
            jsonResponse(res, 400, failure('invalid-desktop', 'enabled 必须是布尔值。'))
            return
          }
          const result = handleDesktop(sessionId, body.enabled)
          jsonResponse(res, result.status, result.body)
          return
        }
        if (endpoint === 'desktop-status') {
          const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
          if (!sessionId) {
            jsonResponse(res, 400, failure('missing-session', '缺少 sessionId。'))
            return
          }
          const result = handleDesktopStatus(sessionId, body.text)
          jsonResponse(res, result.status, result.body)
          return
        }
        if (endpoint === 'settings') {
          const result = handleSettings(body)
          jsonResponse(res, result.status, result.body)
          return
        }
        jsonResponse(res, 404, failure('not-found', '未知的 SkyDrive API。'))
      } catch (error) {
        const status = Number.isInteger(error?.httpStatus) ? error.httpStatus : 500
        if (!res.headersSent) {
          jsonResponse(res, status, failure('request-failed', error instanceof Error ? error.message : String(error)))
        } else {
          res.end()
        }
      }
    },
  }), 'skydive: local API')
}
