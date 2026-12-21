import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'

import { apply } from '../skydive-plugin/index.js'

function events() {
  const map = new Map()
  return {
    on(name, fn, options = {}) {
      const list = map.get(name) || []
      list.push({ fn, options: options || {} })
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

function makeAgent(id = 'session-1', options = {}) {
  let status = 'idle'
  let cancelFailures = options.cancelFailures ?? 0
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
    cancel(cause, cancelOptions) {
      calls.cancel.push({ cause, options: cancelOptions })
      if (cancelFailures > 0) {
        cancelFailures -= 1
        throw new Error('cancel failed')
      }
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

function createMockBridge(initial = {}) {
  const state = {
    starts: [],
    stopCount: 0,
    sent: [],
    current: null,
    startError: initial.startError ?? null,
    stopError: initial.stopError ?? null,
    sendError: initial.sendError ?? null,
    onEvent: null,
  }
  const bridge = {
    start(sessionId) {
      if (state.startError) throw state.startError
      state.starts.push(sessionId)
      state.current = sessionId
    },
    stop() {
      state.stopCount += 1
      if (state.stopError) throw state.stopError
      state.current = null
    },
    send(obj) {
      if (state.sendError) throw state.sendError
      state.sent.push(obj)
    },
    get sessionId() { return state.current },
  }
  return {
    state,
    factory({ onEvent }) {
      state.onEvent = onEvent
      return bridge
    },
    emit(sessionId, obj) {
      assert.equal(typeof state.onEvent, 'function', 'bridge should receive an onEvent callback')
      state.onEvent(sessionId, obj)
    },
  }
}

function createMockPointerContext() {
  const state = {
    pushed: [],
    formatCalls: [],
    clearCount: 0,
    accept: true,
    formatResult: '',
    ttl: 0,
  }
  const api = {
    push(target) {
      state.pushed.push(target)
      state.current = target
      if (typeof state.accept === 'function') return Boolean(state.accept(target))
      return Boolean(state.accept)
    },
    select() { return state.current ?? null },
    format(text) {
      state.formatCalls.push(text)
      return typeof state.formatResult === 'function' ? state.formatResult(text) : state.formatResult
    },
    clear() { state.current = null; state.clearCount += 1 },
  }
  return {
    state,
    factory({ ttl }) {
      state.ttl = ttl
      return api
    },
  }
}

function makeHarness(initialAgents = [], options = {}) {
  const bus = events()
  const agents = new Map(initialAgents.map(({ agent }) => [agent.id, agent]))
  const native = options.native ?? createMockBridge()
  const pointers = options.pointers ?? createMockPointerContext()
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
  apply(ctx, {
    createChannel: () => options.channel ?? ({ matches: () => true }),
    createNativeBridge: native.factory,
    createPointerContext: pointers.factory,
  })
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
    ctx,
    bus,
    call,
    effects,
    agents,
    native,
    pointers,
    emit: bus.emit.bind(bus),
    get promptSection() { return promptSection },
  }
}

function completeReply(h, mock, text) {
  h.emit('agent/assistant-stream', {
    agent: mock.agent,
    frame: { type: 'start', attemptId: 'a1', revision: 1, turn: 1, step: 1 },
  })
  h.emit('agent/assistant-stream', {
    agent: mock.agent,
    frame: {
      type: 'chunk',
      attemptId: 'a1',
      revision: 1,
      index: 0,
      time: 1,
      chunk: { type: 'text-delta', index: 0, text },
    },
  })
  h.emit('agent/assistant-stream', {
    agent: mock.agent,
    frame: {
      type: 'end',
      attemptId: 'a1',
      revision: 1,
      index: 1,
      outcome: { kind: 'committed', eventType: 'assistant/message', seq: 1 },
    },
  })
  mock.agent.setStatus('idle')
}

test('desktop can only be toggled by the API for a live session, rejects preemption, and cleans up', async () => {
  const a = makeAgent('session-a')
  const b = makeAgent('session-b')
  const h = makeHarness([a, b])

  let result = await h.call('desktop', 'POST', { sessionId: 'missing', enabled: true })
  assert.equal(result.status, 409)
  assert.equal(result.body.error.code, 'session-not-live')

  result = await h.call('desktop', 'POST', { sessionId: 'session-a', enabled: 'yes' })
  assert.equal(result.status, 400)
  assert.equal(result.body.error.code, 'invalid-desktop')

  result = await h.call('desktop', 'POST', { sessionId: 'session-a', enabled: true })
  assert.equal(result.status, 200)
  assert.equal(result.body.ok, true)
  assert.equal(result.body.desktop.enabled, true)
  assert.deepEqual(h.native.state.starts, ['session-a'])

  // Enabling the same session again is idempotent.
  result = await h.call('desktop', 'POST', { sessionId: 'session-a', enabled: true })
  assert.equal(result.status, 200)
  assert.deepEqual(h.native.state.starts, ['session-a'])

  // Another session cannot preempt or close the active bar.
  result = await h.call('desktop', 'POST', { sessionId: 'session-b', enabled: true })
  assert.equal(result.status, 409)
  assert.equal(result.body.error.code, 'desktop-busy')
  assert.deepEqual(h.native.state.starts, ['session-a'])
  result = await h.call('desktop', 'POST', { sessionId: 'session-b', enabled: false })
  assert.equal(result.status, 409)
  result = await h.call('desktop-status', 'POST', { sessionId: 'session-b', text: 'hi' })
  assert.equal(result.status, 409)
  assert.equal(h.native.state.sent.length, 0)

  result = await h.call('desktop', 'POST', { sessionId: 'session-a', enabled: false })
  assert.equal(result.status, 200)
  assert.equal(result.body.desktop.enabled, false)
  assert.equal(result.body.desktop.event, 'close')
  assert.equal(result.body.desktop.seq, 1)
  assert.equal(result.body.desktop.point, null)
  assert.equal(h.native.state.stopCount, 1)
  assert.ok(h.pointers.state.clearCount >= 1)

  // agent/disposed releases the active bar and its target.
  result = await h.call('desktop', 'POST', { sessionId: 'session-a', enabled: true })
  assert.equal(result.status, 200)
  h.emit('agent/disposed', { agent: a.agent })
  assert.equal(h.native.state.stopCount, 2)
  result = await h.call('state', 'GET', undefined, 'session-a')
  assert.equal(result.body.desktop.enabled, false)

  // A different session can now be enabled.
  result = await h.call('desktop', 'POST', { sessionId: 'session-b', enabled: true })
  assert.equal(result.status, 200)
  assert.equal(result.body.desktop.enabled, true)

  // Host ctx.effect cleanup stops the bridge on unload.
  for (const dispose of h.effects) {
    try { dispose() } catch {}
  }
  assert.equal(h.native.state.stopCount, 3)
})

test('only the bound assistant can receive messages, steering, cancellation, state or desktop events',async()=>{
  const foreign=makeAgent('unrelated-project')
  const assistant=makeAgent('pinned')
  const channel={open:async()=>'pinned',matches:id=>id==='pinned'}
  const h=makeHarness([foreign,assistant],{channel})
  assert.equal((await h.call('channel','POST',{})).body.sessionId,'pinned')
  for(const path of ['attach','desktop','command','desktop-status','stop']){
    const result=await h.call(path,'POST',{sessionId:foreign.agent.id,text:'test',enabled:true})
    assert.equal(result.status,409)
  }
  assert.equal((await h.call('state','GET',undefined,foreign.agent.id)).status,409)
  for(const text of ['first','second']){
    const r=await h.call('command','POST',{sessionId:'pinned',text})
    assert.equal(r.status,200)
  }
  assert.equal(assistant.calls.followup.length,1)
  assert.equal(assistant.calls.steer.length,1)
  assert.equal(foreign.calls.followup.length+foreign.calls.steer.length+foreign.calls.cancel.length,0)
})

test('reopen a saved chat without sending a model message or activating on polling', async () => {
  const h=makeHarness([])
  const mock=makeAgent('session-saved')
  let calls=0
  const old=h.ctx.get
  h.ctx.get=name=>name!=='sessionController'?old(name):{
    async resolveAgent(id) { calls++; h.agents.set(id,mock.agent);return {agent:mock.agent} }
  }
  await h.call('state','GET',undefined,'session-saved')
  assert.equal(calls,0)
  const r=await h.call('attach','POST',{sessionId:'session-saved'})
  assert.equal(calls,1)
  assert.equal(r.body.sessionLive,true)
  assert.equal(mock.calls.followup.length,0)
  assert.equal(mock.calls.steer.length,0)
})

test('desktop start failure rolls back enabled state and clears targets', async () => {
  const mock = makeAgent('session-fail')
  const native = createMockBridge({ startError: new Error('bridge down') })
  const h = makeHarness([mock], { native })

  let result = await h.call('desktop', 'POST', { sessionId: 'session-fail', enabled: true })
  assert.equal(result.status, 500)
  assert.equal(result.body.ok, false)
  assert.equal(result.body.error.code, 'desktop-start-failed')
  assert.equal(result.body.desktop.enabled, false)
  assert.equal(result.body.desktop.event, 'error')
  assert.equal(result.body.desktop.seq, 1)
  assert.equal(result.body.desktop.point, null)
  assert.match(result.body.desktop.message, /bridge down/)

  native.state.startError = null
  result = await h.call('desktop', 'POST', { sessionId: 'session-fail', enabled: true })
  assert.equal(result.status, 200)
  assert.equal(result.body.desktop.enabled, true)
})

test('snapshot exposes desktop state, point never overwrites a pending event, and seq is per session', async () => {
  const a = makeAgent('session-a')
  const b = makeAgent('session-b')
  const h = makeHarness([a, b])

  let result = await h.call('state', 'GET', undefined, 'ghost')
  assert.equal(result.status, 200)
  assert.deepEqual(result.body.desktop, {
    enabled: false, point: null, seq: 0, event: null, message: '', epoch: 0,
  })

  result = await h.call('desktop', 'POST', { sessionId: 'session-a', enabled: true })
  assert.equal(result.status, 200)

  const target = {
    safe: true,
    x: 12,
    y: 34,
    app: '记事本',
    name: '保存',
    role: 'button',
    left: 1,
    top: 2,
    width: 3,
    height: 4,
  }

  h.native.emit('session-a', { type: 'ready' })
  result = await h.call('state', 'GET', undefined, 'session-a')
  assert.equal(result.body.desktop.event, 'ready')
  assert.equal(result.body.desktop.seq, 1)
  assert.equal(result.body.desktop.point, null)

  h.native.emit('session-a', { type: 'point', target })
  assert.equal(h.pointers.state.pushed.length, 1)
  result = await h.call('state', 'GET', undefined, 'session-a')
  assert.deepEqual(result.body.desktop.point, { app: '记事本', name: '保存', role: 'button' })
  assert.equal('x' in result.body.desktop.point, false)
  assert.equal(result.body.desktop.event, 'ready')
  assert.equal(result.body.desktop.seq, 1)

  h.native.emit('session-a', { type: 'voice', text: '打开设置' })
  result = await h.call('state', 'GET', undefined, 'session-a')
  assert.equal(result.body.desktop.event, 'voice')
  assert.equal(result.body.desktop.seq, 2)
  assert.equal(result.body.desktop.message, '打开设置')

  h.native.emit('session-a', { type: 'point', target: { ...target, name: '关闭' } })
  result = await h.call('state', 'GET', undefined, 'session-a')
  assert.equal(result.body.desktop.point.name, '关闭')
  assert.equal(result.body.desktop.event, 'voice')
  assert.equal(result.body.desktop.message, '打开设置')
  assert.equal(result.body.desktop.seq, 2)

  // A target rejected by the pointer context cannot become the current point.
  h.pointers.state.accept = false
  h.native.emit('session-a', { type: 'point', target: { ...target, safe: false } })
  result = await h.call('state', 'GET', undefined, 'session-a')
  assert.equal(result.body.desktop.point, null)
  assert.equal(result.body.desktop.event, 'voice')
  h.pointers.state.accept = true

  h.native.emit('session-a', { type: 'point', target })
  result = await h.call('state', 'GET', undefined, 'session-a')
  assert.ok(result.body.desktop.point)
  const clearsBefore = h.pointers.state.clearCount
  h.native.emit('session-a', { type: 'error', message: 'boom' })
  result = await h.call('state', 'GET', undefined, 'session-a')
  assert.equal(result.body.desktop.event, 'error')
  assert.equal(result.body.desktop.seq, 3)
  assert.equal(result.body.desktop.message, 'boom')
  assert.equal(result.body.desktop.point, null)
  assert.ok(h.pointers.state.clearCount > clearsBefore)

  h.native.emit('session-a', { type: 'close' })
  result = await h.call('state', 'GET', undefined, 'session-a')
  assert.equal(result.body.desktop.enabled, false)
  assert.equal(result.body.desktop.event, 'close')
  assert.equal(result.body.desktop.seq, 4)
  assert.equal(h.native.state.stopCount, 1)

  result = await h.call('desktop', 'POST', { sessionId: 'session-b', enabled: true })
  assert.equal(result.status, 200)
  assert.equal(result.body.desktop.seq, 0)
  assert.equal(result.body.desktop.event, null)
  h.native.emit('session-b', { type: 'voice' })
  result = await h.call('state', 'GET', undefined, 'session-b')
  assert.equal(result.body.desktop.seq, 1)
  assert.equal(result.body.desktop.event, 'voice')

  result = await h.call('state', 'GET', undefined, 'session-a')
  assert.equal(result.body.desktop.seq, 4)
  assert.equal(result.body.desktop.event, 'close')
})

test('native stop cancels immediately, bumps epoch even when idle, and stale command epochs are rejected', async () => {
  const mock = makeAgent('session-1')
  const h = makeHarness([mock])

  let result = await h.call('command', 'POST', { sessionId: 'session-1', text: '任务' })
  assert.equal(result.status, 200)
  result = await h.call('desktop', 'POST', { sessionId: 'session-1', enabled: true })
  assert.equal(result.status, 200)

  h.native.emit('session-1', { type: 'stop' })
  assert.equal(mock.calls.cancel.length, 1)
  assert.deepEqual(mock.calls.cancel[0].cause, { kind: 'user' })
  result = await h.call('state', 'GET', undefined, 'session-1')
  assert.equal(result.body.state.active, false)
  assert.equal(result.body.state.phase, 'stopped')
  assert.equal(result.body.desktop.event, 'stop')
  assert.equal(result.body.desktop.seq, 1)
  assert.equal(result.body.desktop.epoch, 1)

  // Stopping while idle still bumps epoch and seq, without cancelling again.
  h.native.emit('session-1', { type: 'stop' })
  result = await h.call('state', 'GET', undefined, 'session-1')
  assert.equal(mock.calls.cancel.length, 1)
  assert.equal(result.body.desktop.seq, 2)
  assert.equal(result.body.desktop.epoch, 2)

  const followupsBefore = mock.calls.followup.length
  result = await h.call('command', 'POST', { sessionId: 'session-1', text: '旧语音', epoch: 1 })
  assert.equal(result.status, 409)
  assert.equal(result.body.error.code, 'epoch-mismatch')
  assert.equal(mock.calls.followup.length, followupsBefore)
  assert.equal(mock.calls.cancel.length, 1)
  result = await h.call('state', 'GET', undefined, 'session-1')
  assert.equal(result.body.state.active, false)

  result = await h.call('command', 'POST', { sessionId: 'session-1', text: '新语音', epoch: 2 })
  assert.equal(result.status, 200)
  assert.equal(result.body.mode, 'followup')
  assert.equal(mock.calls.followup.length, followupsBefore + 1)
})

test('point context is formatted for explanation, coordinates are not trusted, and hint is sent only on targeted success', async () => {
  const mock = makeAgent('session-1')
  const h = makeHarness([mock])

  let result = await h.call('desktop', 'POST', { sessionId: 'session-1', enabled: true })
  assert.equal(result.status, 200)

  const formatted = '（点选目标：微信/发送/button，仅供中文解释，不要直接点旧坐标）'
  h.pointers.state.formatResult = formatted
  h.native.emit('session-1', {
    type: 'point',
    target: {
      safe: true,
      x: 999,
      y: 888,
      app: '微信',
      name: '发送',
      role: 'button',
      left: 10,
      top: 20,
      width: 30,
      height: 40,
    },
  })

  result = await h.call('command', 'POST', { sessionId: 'session-1', text: '这个按钮是做什么的' })
  assert.equal(result.status, 200)
  assert.equal(h.pointers.state.formatCalls.length, 1)
  assert.equal(h.pointers.state.formatCalls[0], '这个按钮是做什么的')
  const sentText = mock.calls.followup[0].content[0].text
  assert.ok(sentText.endsWith(formatted))
  assert.ok(sentText.includes('这个按钮是做什么的'))
  assert.equal(sentText.includes('999'), false)
  assert.equal(sentText.includes('888'), false)
  assert.equal(result.body.desktop.point, null)
  assert.ok(h.pointers.state.clearCount >= 1)

  const reply = '这是发送消息的按钮，点击后会把输入框里的内容发出去，请确认输入框里已经写好你要发送的内容。'
  assert.ok(reply.length > 40)
  completeReply(h, mock, reply)
  result = await h.call('state', 'GET', undefined, 'session-1')
  assert.equal(result.body.state.phase, 'done')
  const hints = h.native.state.sent.filter((entry) => entry.type === 'hint')
  assert.equal(hints.length, 1)
  assert.equal(hints[0].text, reply.slice(0, 40))
  assert.equal(hints[0].text.length, 40)

  // Without a point the old behavior is preserved and no hint is sent.
  const formatCallsBefore = h.pointers.state.formatCalls.length
  result = await h.call('command', 'POST', { sessionId: 'session-1', text: '继续看看' })
  assert.equal(result.status, 200)
  assert.equal(h.pointers.state.formatCalls.length, formatCallsBefore)
  const secondText = mock.calls.followup[1].content[0].text
  assert.ok(secondText.startsWith('[SkyDrive] 继续看看'))
  assert.equal(secondText.includes(formatted), false)
  completeReply(h, mock, '没有点选目标的回复')
  result = await h.call('state', 'GET', undefined, 'session-1')
  assert.equal(result.body.state.phase, 'done')
  assert.equal(h.native.state.sent.filter((entry) => entry.type === 'hint').length, 1)
})

test('desktop-status forwards clamped text only for the owning session and send errors clear the target', async () => {
  const a = makeAgent('session-a')
  const b = makeAgent('session-b')
  const h = makeHarness([a, b])

  let result = await h.call('desktop', 'POST', { sessionId: 'session-a', enabled: true })
  assert.equal(result.status, 200)
  result = await h.call('desktop-status', 'POST', { sessionId: 'session-a', text: '状态'.repeat(300) })
  assert.equal(result.status, 200)
  assert.equal(h.native.state.sent.length, 1)
  assert.equal(h.native.state.sent[0].type, 'status')
  assert.equal(h.native.state.sent[0].text.length, 200)

  result = await h.call('desktop-status', 'POST', { sessionId: 'session-b', text: 'x' })
  assert.equal(result.status, 409)
  assert.equal(h.native.state.sent.length, 1)

  result = await h.call('desktop', 'POST', { sessionId: 'session-a', enabled: false })
  assert.equal(result.status, 200)
  result = await h.call('desktop-status', 'POST', { sessionId: 'session-a', text: 'x' })
  assert.equal(result.status, 409)

  result = await h.call('desktop', 'POST', { sessionId: 'session-a', enabled: true })
  assert.equal(result.status, 200)
  h.native.emit('session-a', {
    type: 'point',
    target: { safe: true, x: 1, y: 2, app: 'A', name: 'B', role: 'C' },
  })
  result = await h.call('state', 'GET', undefined, 'session-a')
  assert.ok(result.body.desktop.point)

  const clearsBefore = h.pointers.state.clearCount
  h.native.state.sendError = new Error('send failed')
  result = await h.call('desktop-status', 'POST', { sessionId: 'session-a', text: 'hi' })
  assert.equal(result.status, 500)
  assert.equal(result.body.error.code, 'desktop-send-failed')
  result = await h.call('state', 'GET', undefined, 'session-a')
  assert.equal(result.body.desktop.point, null)
  assert.ok(h.pointers.state.clearCount > clearsBefore)
})

test('stop can be retried after agent.cancel throws and state polling does not accumulate run history', async () => {
  const mock = makeAgent('session-1', { cancelFailures: 1 })
  const h = makeHarness([mock])

  let result = await h.call('command', 'POST', { sessionId: 'session-1', text: '任务' })
  assert.equal(result.status, 200)
  result = await h.call('stop', 'POST', { sessionId: 'session-1' })
  assert.equal(result.status, 500)
  assert.equal(result.body.error.code, 'stop-failed')
  assert.equal(mock.calls.cancel.length, 1)
  result = await h.call('state', 'GET', undefined, 'session-1')
  assert.equal(result.body.state.active, true)
  assert.equal(result.body.state.phase, 'stopping')

  result = await h.call('stop', 'POST', { sessionId: 'session-1' })
  assert.equal(result.status, 200)
  assert.equal(mock.calls.cancel.length, 2)
  result = await h.call('state', 'GET', undefined, 'session-1')
  assert.equal(result.body.state.active, false)
  assert.equal(result.body.state.phase, 'stopped')

  for (let index = 0; index < 40; index += 1) {
    const result = await h.call('state', 'GET', undefined, `ghost-${index}`)
    assert.equal(result.status, 200)
    assert.deepEqual(result.body.desktop, {
      enabled: false, point: null, seq: 0, event: null, message: '', epoch: 0,
    })
  }
})
