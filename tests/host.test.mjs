import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'

import { apply, inject } from '../skydive-plugin/index.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const pluginDir = path.resolve(here, '..', 'skydive-plugin')
const settingsFile = path.join(pluginDir, 'data', 'settings.json')
const originalSettings = fs.existsSync(settingsFile) ? fs.readFileSync(settingsFile, 'utf8') : null

function events() {
  const map = new Map()
  return {
    on(name, fn, options = {}) {
      const list = map.get(name) || []
      list.push({ fn, options: options || {} })
      if (options && options.prepend) list.sort((a, b) => Number(Boolean(b.options.prepend)) - Number(Boolean(a.options.prepend)))
      map.set(name, list)
      return () => {
        const index = list.findIndex((entry) => entry.fn === fn)
        if (index >= 0) list.splice(index, 1)
      }
    },
    emit(name, payload) {
      for (const entry of [...(map.get(name) || [])]) entry.fn(payload)
    },
    listeners(name) { return [...(map.get(name) || [])] },
  }
}

function makeAgent(id = 'session-1') {
  let status = 'idle'
  const calls = { followup: [], steer: [], cancel: [] }
  const agent = {
    id,
    publish: null,
    get status() { return status },
    followup(message) {
      calls.followup.push(message)
      if (status === 'idle') {
        status = 'running'
        agent.publish?.('agent/status', { agent, status })
      }
    },
    steer(message) { calls.steer.push(message) },
    cancel(cause, options) {
      calls.cancel.push({ cause, options })
      if (status === 'running') {
        status = 'idle'
        agent.publish?.('agent/status', { agent, status })
      }
    },
    setStatus(next) {
      status = next
      agent.publish?.('agent/status', { agent, status })
    },
  }
  return { agent, calls }
}

function makeHarness(initialAgents = []) {
  const bus = events()
  const agents = new Map(initialAgents.map(({ agent }) => [agent.id, agent]))
  let route = null
  let promptSection = null
  const effects = []
  const ctx = {
    on: bus.on,
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') effects.push(dispose)
      return dispose
    },
    get(name) {
      if (name === 'computerUse') return { providerName: 'test-cua' }
      if (name === 'speechToText') return {}
      return undefined
    },
    systemPrompt: {
      section(definition) {
        promptSection = definition
        return () => { promptSection = null }
      },
    },
    webServer: {
      register(definition) {
        route = definition
        return () => { route = null }
      },
    },
    agents: {
      get(id) { return agents.get(id) },
    },
  }
  apply(ctx, {createChannel: () => ({ matches: () => true })})
  for (const { agent } of initialAgents) agent.publish = bus.emit.bind(bus)

  async function call(endpoint, method = 'GET', body = undefined, sessionId = 'session-1') {
    assert.ok(route, 'route should be registered')
    const url = endpoint === 'state'
      ? `/skydive-api/state?sessionId=${encodeURIComponent(sessionId)}`
      : `/skydive-api/${endpoint}`
    const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))])
    req.method = method
    req.url = url
    req.headers = { 'content-type': 'application/json' }
    let statusCode = 0
    let payload = null
    const res = {
      headersSent: false,
      writeHead(code) { statusCode = code; this.headersSent = true },
      end(text) { payload = text ? JSON.parse(text) : null },
    }
    await route.handler(req, res)
    return { status: statusCode, body: payload }
  }

  return {
    ctx, bus, call, effects, agents,
    get route() { return route },
    get promptSection() { return promptSection },
    emit: bus.emit.bind(bus),
  }
}

test.after(() => {
  if (originalSettings === null) {
    try { fs.unlinkSync(settingsFile) } catch {}
  } else {
    fs.mkdirSync(path.dirname(settingsFile), { recursive: true })
    fs.writeFileSync(settingsFile, originalSettings, 'utf8')
  }
})

test('registers the expected plugin contracts', () => {
  assert.deepEqual(inject, ['webServer', 'agents', 'systemPrompt', 'sessionController'])
  const h = makeHarness()
  assert.equal(h.route.kind, 'prefix')
  assert.equal(h.route.path, '/skydive-api')
  assert.equal(h.route.auth, undefined, 'default required peer authentication stays in force')
  assert.match(h.promptSection.text, /SkyDrive 模式/)
  assert.match(h.promptSection.text, /cua_run_code/)
  const state = h.call('state', 'GET', undefined, 'nobody')
  return state.then((result) => {
    assert.equal(result.status, 200)
    assert.equal(result.body.state.phase, 'idle')
    assert.equal(result.body.sessionLive, false)
    assert.equal(result.body.capabilities.computerUse, true)
  })
})

test('starts a SkyDrive run, streams assistant text, records CUA activity and completes', async () => {
  const mock = makeAgent()
  const h = makeHarness([mock])

  // Reset settings to our known defaults via the real endpoint.
  let result = await h.call('settings', 'POST', {
    customInstructions: '优先用资源管理器。',
    actionSpeed: 'fast',
    hotkey: 'Ctrl+Shift+Space',
    autoSendVoice: true,
    showHints: true,
  })
  assert.equal(result.status, 200)
  assert.equal(result.body.settings.actionSpeed, 'fast')

  result = await h.call('command', 'POST', { sessionId: 'session-1', text: '帮我看一下当前屏幕' })
  assert.equal(result.status, 200)
  assert.equal(result.body.ok, true)
  assert.equal(result.body.mode, 'followup')
  assert.equal(result.body.state.active, true)
  assert.equal(result.body.state.phase, 'working')
  assert.equal(mock.calls.followup.length, 1)
  const sent = mock.calls.followup[0]
  assert.equal(sent.role, 'user')
  assert.deepEqual(sent.source, { kind: 'user' })
  assert.match(sent.content[0].text, /^\[SkyDrive\] 帮我看一下当前屏幕/)
  assert.match(sent.content[0].text, /优先用资源管理器/)
  assert.match(sent.content[0].text, /操作节奏：快速/)

  h.emit('agent/assistant-stream', {
    agent: mock.agent,
    frame: { type: 'start', attemptId: 'a1', revision: 1, turn: 1, step: 1 },
  })
  h.emit('agent/assistant-stream', {
    agent: mock.agent,
    frame: { type: 'chunk', attemptId: 'a1', revision: 1, index: 0, time: 1, chunk: { type: 'text-delta', index: 0, text: '我先看' } },
  })
  h.emit('agent/assistant-stream', {
    agent: mock.agent,
    frame: { type: 'chunk', attemptId: 'a1', revision: 1, index: 1, time: 2, chunk: { type: 'text-delta', index: 0, text: '一下屏幕。' } },
  })
  h.emit('agent/assistant-stream', {
    agent: mock.agent,
    frame: { type: 'chunk', attemptId: 'a1', revision: 1, index: 2, time: 3, chunk: { type: 'tool-call-delta', index: 1, id: 't1', name: 'cua_run_code', argumentsDelta: '{}' } },
  })
  h.emit('cua/operation-prepare', {
    sessionId: 'session-1', method: 'screenshot', windowId: '11',
  })
  h.emit('cua/operation-prepare', {
    sessionId: 'session-1', method: 'click', windowId: '11',
    input: { type: 'pointer', x: 120.4, y: 330.9, gesture: 'click' },
  })
  h.emit('cua/operation-prepare', {
    sessionId: 'session-1', method: 'typeText', windowId: '11',
    input: { type: 'text', text: 'do-not-retain-this-secret' },
  })
  result = await h.call('state')
  assert.equal(result.body.state.liveText, '我先看一下屏幕。')
  assert.equal(result.body.state.activity.kind, 'cua')
  assert.equal(result.body.state.activity.method, 'typeText')
  assert.equal(result.body.state.activity.chars, 'do-not-retain-this-secret'.length)
  assert.equal('text' in result.body.state.activity, false)
  const serialized = JSON.stringify(result.body)
  assert.equal(serialized.includes('do-not-retain-this-secret'), false)
  assert.ok(result.body.state.activities.some((a) => a.kind === 'tool' && a.tool === 'cua_run_code'))
  assert.ok(result.body.state.activities.some((a) => a.kind === 'cua' && a.gesture === 'click' && a.x === 120 && a.y === 331))

  h.emit('agent/assistant-stream', {
    agent: mock.agent,
    frame: { type: 'end', attemptId: 'a1', revision: 1, index: 3, outcome: { kind: 'committed', eventType: 'assistant/message', seq: 5 } },
  })
  mock.agent.setStatus('idle')
  result = await h.call('state')
  assert.equal(result.body.state.active, false)
  assert.equal(result.body.state.phase, 'done')
  assert.equal(result.body.state.reply, '我先看一下屏幕。')
  assert.equal(result.body.state.liveText, '')
  assert.ok(result.body.state.elapsedMs >= 0)
})

test('steers a running SkyDrive task and stops it via cancel', async () => {
  const mock = makeAgent('session-2')
  const h = makeHarness([mock])
  let result = await h.call('command', 'POST', { sessionId: 'session-2', text: '第一步' }, 'session-2')
  assert.equal(result.status, 200)
  assert.equal(result.body.mode, 'followup')
  result = await h.call('command', 'POST', { sessionId: 'session-2', text: '改为先看右侧' }, 'session-2')
  assert.equal(result.status, 200)
  assert.equal(result.body.mode, 'steer')
  assert.equal(mock.calls.steer.length, 1)
  assert.match(mock.calls.steer[0].content[0].text, /^\[SkyDrive · 继续\] 改为先看右侧/)
  assert.equal(result.body.state.lastUserText, '改为先看右侧')
  assert.equal(result.body.state.active, true)

  h.emit('agent/assistant-stream', {
    agent: mock.agent,
    frame: { type: 'start', attemptId: 'a2', revision: 1, turn: 1, step: 1 },
  })
  h.emit('agent/assistant-stream', {
    agent: mock.agent,
    frame: { type: 'chunk', attemptId: 'a2', revision: 1, index: 0, time: 1, chunk: { type: 'text-delta', index: 0, text: '会被停止的中间输出' } },
  })
  result = await h.call('stop', 'POST', { sessionId: 'session-2' }, 'session-2')
  assert.equal(result.status, 200)
  assert.equal(mock.calls.cancel.length, 1)
  assert.deepEqual(mock.calls.cancel[0].cause, { kind: 'user' })
  assert.equal(result.body.state.active, false)
  assert.equal(result.body.state.phase, 'stopped')
  assert.equal(result.body.state.liveText, '')
  result = await h.call('state', 'GET', undefined, 'session-2')
  assert.equal(result.body.state.reply, '')
  // Stopping again is harmless.
  result = await h.call('stop', 'POST', { sessionId: 'session-2' }, 'session-2')
  assert.equal(result.status, 200)
  assert.equal(mock.calls.cancel.length, 1)
})

test('rejects starting while a normal Session turn is busy without touching it', async () => {
  const mock = makeAgent('session-3')
  mock.agent.setStatus('running')
  const h = makeHarness([mock])
  const state = await h.call('state', 'GET', undefined, 'session-3')
  assert.equal(state.body.sessionBusy, true)
  assert.equal(state.body.state.active, false)
  const result = await h.call('command', 'POST', { sessionId: 'session-3', text: '帮我操作' }, 'session-3')
  assert.equal(result.status, 409)
  assert.equal(result.body.error.code, 'agent-busy')
  assert.equal(mock.calls.followup.length, 0)
  assert.equal(mock.calls.steer.length, 0)
  assert.equal(mock.calls.cancel.length, 0)
})

test('surfaces pending approvals and questions first, then clears them without answering', async () => {
  const mock = makeAgent('session-pending')
  const h = makeHarness([mock])
  let result = await h.call('command', 'POST', { sessionId: 'session-pending', text: '需要授权的任务' }, 'session-pending')
  assert.equal(result.status, 200)

  const approvals = h.bus.listeners('approval/request')
  assert.equal(approvals.length, 1)
  assert.equal(approvals[0].options.prepend, true, 'observer must wrap before the Client answerer owns the request')
  let releaseApproval
  const heldApproval = new Promise((resolve) => { releaseApproval = resolve })
  let approvalNextCalls = 0
  const approvalResult = approvals[0].fn({ agent: mock.agent, toolName: 'pwsh' }, () => {
    approvalNextCalls += 1
    return heldApproval
  })
  assert.equal(approvalNextCalls, 1, 'observer always delegates the real answer to DSH')
  result = await h.call('state', 'GET', undefined, 'session-pending')
  assert.equal(result.body.state.pending.length, 1)
  assert.equal(result.body.state.pending[0].kind, 'approval')
  assert.equal(result.body.state.pending[0].tool, 'pwsh')
  assert.equal(result.body.state.active, true, 'pending is not completion')
  releaseApproval('allowed-once')
  assert.equal(await approvalResult, 'allowed-once')
  result = await h.call('state', 'GET', undefined, 'session-pending')
  assert.equal(result.body.state.pending.length, 0)
  assert.equal(result.body.state.active, true)

  const questions = h.bus.listeners('user-questions/request')
  assert.equal(questions.length, 1)
  assert.equal(questions[0].options.prepend, true)
  let releaseQuestion
  const heldQuestion = new Promise((resolve) => { releaseQuestion = resolve })
  const questionResult = questions[0].fn({
    agent: mock.agent,
    questions: [{ id: 'q1' }, { id: 'q2' }],
  }, () => heldQuestion)
  result = await h.call('state', 'GET', undefined, 'session-pending')
  assert.equal(result.body.state.pending.length, 1)
  assert.equal(result.body.state.pending[0].kind, 'question')
  assert.equal(result.body.state.pending[0].count, 2)
  releaseQuestion({ answers: [] })
  assert.deepEqual(await questionResult, { answers: [] })
  result = await h.call('state', 'GET', undefined, 'session-pending')
  assert.equal(result.body.state.pending.length, 0)
})

test('turns an agent failure into an error, never a green done state', async () => {
  const mock = makeAgent('session-failure')
  const h = makeHarness([mock])
  let result = await h.call('command', 'POST', { sessionId: 'session-failure', text: '可能失败的任务' }, 'session-failure')
  assert.equal(result.status, 200)
  h.emit('agent/assistant-stream', {
    agent: mock.agent,
    frame: { type: 'start', attemptId: 'f1', revision: 1, turn: 1, step: 1 },
  })
  h.emit('agent/assistant-stream', {
    agent: mock.agent,
    frame: { type: 'chunk', attemptId: 'f1', revision: 1, index: 0, time: 1, chunk: { type: 'text-delta', index: 0, text: 'partial output' } },
  })
  const failure = Object.assign(new Error('provider unavailable'), { code: 'UPSTREAM' })
  h.emit('agent/error', { agent: mock.agent, turn: 1, step: 1, error: failure })
  mock.agent.setStatus('idle')
  result = await h.call('state', 'GET', undefined, 'session-failure')
  assert.equal(result.body.state.active, false)
  assert.equal(result.body.state.phase, 'error')
  assert.match(result.body.state.errorText, /provider unavailable/)
  assert.equal(result.body.state.liveText, '')
  assert.notEqual(result.body.state.phase, 'done')

  // A later fresh command clears the old error before it runs.
  result = await h.call('command', 'POST', { sessionId: 'session-failure', text: '再试一次' }, 'session-failure')
  assert.equal(result.status, 200)
  assert.equal(result.body.state.phase, 'working')
  assert.equal(result.body.state.errorText, '')
})

test('validates commands and settings, and keeps an unknown Session request readable', async () => {
  const h = makeHarness()
  let result = await h.call('command', 'POST', { sessionId: 'missing', text: '' })
  assert.equal(result.status, 400)
  assert.equal(result.body.error.code, 'empty-command')
  result = await h.call('command', 'POST', { sessionId: 'missing', text: '   ' })
  assert.equal(result.status, 400)
  result = await h.call('command', 'POST', { sessionId: 'missing', text: '你好' })
  assert.equal(result.status, 409)
  assert.equal(result.body.error.code, 'session-not-live')
  result = await h.call('state', 'GET', undefined, '')
  assert.equal(result.status, 400)
  assert.equal(result.body.error.code, 'missing-session')
  result = await h.call('settings', 'POST', { actionSpeed: 'ludicrous' })
  assert.equal(result.status, 400)
  assert.equal(result.body.error.code, 'invalid-settings')
  result = await h.call('settings', 'POST', { hotkey: 'Win+E' })
  assert.equal(result.status, 400)
  result = await h.call('settings', 'POST', { autoSendVoice: 'yes' })
  assert.equal(result.status, 400)
  result = await h.call('nope', 'POST', {})
  assert.equal(result.status, 404)
  result = await h.call('state', 'POST', {})
  assert.equal(result.status, 405)
})

test('new and steering messages can be identified when Harness reopens its log', async () => {
  const mock = makeAgent()
  const h = makeHarness([mock])
  for (const text of ['任务一','追加要求']) {
    assert.equal((await h.call('command','POST',{sessionId:mock.agent.id,text})).status,200)
  }
  const ids=[mock.calls.followup[0].id,mock.calls.steer[0].id]
  for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.notEqual(...ids)
})

test('restores documented default settings and handles agent disposal', async () => {
  const mock = makeAgent('session-4')
  const h = makeHarness([mock])
  let result = await h.call('settings', 'POST', {
    customInstructions: '', actionSpeed: 'balanced', hotkey: 'Ctrl+Shift+Space', autoSendVoice: true, showHints: true,
  })
  assert.equal(result.status, 200)
  assert.equal(result.body.settings.actionSpeed, 'balanced')
  result = await h.call('command', 'POST', { sessionId: 'session-4', text: '开始任务' }, 'session-4')
  assert.equal(result.status, 200)
  h.agents.delete('session-4')
  h.emit('agent/disposed', { agent: mock.agent })
  result = await h.call('state', 'GET', undefined, 'session-4')
  assert.equal(result.body.sessionLive, false)
  assert.equal(result.body.state.active, false)
  assert.equal(result.body.state.phase, 'error')
  assert.match(result.body.state.errorText, /会话已结束/)
})
