import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import vm from 'node:vm'

const here = path.dirname(fileURLToPath(import.meta.url))
const clientPath = path.resolve(here, '..', 'skydive-plugin', 'client.js')
const source = readFileSync(clientPath, 'utf8')

function loadPlugin(overrides={}) {
  let definition = null
  const fakeReact = {
    createElement: () => null,
    useEffect: () => {},
    useRef: (value) => ({ current: value }),
    useState: (value) => [value, () => {}],
    useCallback: (fn) => fn,
    useSyncExternalStore: () => null,
    useId: () => 'test',
    Fragment: 'fragment',
  }
  const sandbox = {
    __SKYDRIVE_TEST__: true,
    window: {
      __ModuleLoader__: {
        load(value) { definition = value },
      },
      btoa: (value) => Buffer.from(value, 'binary').toString('base64'),
    },
    AbortController,
    Blob: globalThis.Blob,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    queueMicrotask,
    console,
  }
  vm.runInNewContext(source, { ...sandbox, ...overrides }, { filename: clientPath })
  assert.ok(definition, 'client.js should register through __ModuleLoader__')
  const plugin = definition.factory((name) => {
    if (name === 'react') return fakeReact
    throw new Error(`unexpected module: ${name}`)
  })
  assert.ok(plugin?.__test?.createVoiceController, 'voice controller test hook should be available')
  return { definition, plugin }
}

test('免提过滤静音、按停顿分句，转写时不堆积，关闭后丢弃迟到响应',async()=>{
  let tick, time=0, level=128, trackStops=0, count=0, delayed, seen
  const states=[]
  class AudioContext {
    createMediaStreamSource(){return {connect(){}, disconnect(){}}}
    createAnalyser(){return {connect(){},disconnect(){},getByteTimeDomainData(a){a.fill(level)}}}
    createGain(){return {gain:{value:1}, connect(){},disconnect(){}}}
    async close(){}
  }
  class MediaRecorder {
    start(){this.state='recording'}
    stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['test'])});this.onstop?.()}
  }
  const {plugin}=loadPlugin({
    Date:{now:()=>time},setInterval:fn=>{tick=fn;return 1},clearInterval:()=>{tick=null},
    navigator:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){trackStops++}}]})}},
    AudioContext,MediaRecorder,AbortController,Blob
  })
  const engine=plugin.__test.createHandsFree({
    onState:s=>states.push(s),onSegment:(b,signal)=>{count++;seen=signal;return new Promise(r=>delayed=r)}
  })
  await engine.start()
  const step=(val,n)=>{level=val;for(let i=0;i<n;i++){time+=50;tick()}}
  step(128,45)
  assert.equal(count,0)
  step(145,9);step(128,16)
  assert.equal(count,1)
  assert.equal(states.at(-1),'transcribing')
  step(150,10);step(128,20)
  assert.equal(count,1)
  engine.stop();delayed(true)
  await new Promise(res=>setImmediate(res))
  assert.equal(states.at(-1),'idle')
  assert.equal(trackStops,1)
  assert.equal(tick,null)
  assert.equal(seen.aborted,true)
})

const { definition, plugin } = loadPlugin()
const { createVoiceController } = plugin.__test

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function createFakeTimers() {
  let nextId = 1
  const active = new Map()
  const cleared = { timeouts: [], intervals: [] }
  return {
    active,
    cleared,
    setTimeout(fn, ms) {
      const id = nextId
      nextId += 1
      active.set(id, { type: 'timeout', fn, ms })
      return id
    },
    clearTimeout(id) {
      if (!active.has(id)) return
      active.delete(id)
      cleared.timeouts.push(id)
    },
    setInterval(fn, ms) {
      const id = nextId
      nextId += 1
      active.set(id, { type: 'interval', fn, ms })
      return id
    },
    clearInterval(id) {
      if (!active.has(id)) return
      active.delete(id)
      cleared.intervals.push(id)
    },
  }
}

class FakeBlob {
  constructor(parts, options = {}) {
    this.parts = parts
    this.type = options.type || ''
    this.size = parts.reduce((total, part) => total + (part?.size || 0), 0)
  }
}

function createHarness(options = {}) {
  let sessionId = options.sessionId || 'session-a'
  let autoSend = options.autoSend ?? true
  const events = {
    phases: [],
    seconds: [],
    notices: [],
    drafts: [],
    submits: [],
    transcriptions: [],
    recorderInstances: [],
  }
  const timers = options.timers || createFakeTimers()
  const tracks = options.tracks || [{ stopped: 0, stop() { this.stopped += 1 } }]
  const stream = { getTracks: () => tracks }
  const mediaDevices = options.mediaDevices || { getUserMedia: async () => stream }
  const speech = options.speech || {
    async transcribe(args, signal) {
      events.transcriptions.push({ args, signal })
      return { ok: true, value: { text: 'hello world' } }
    },
  }
  class FakeMediaRecorder {
    constructor(mediaStream) {
      this.stream = mediaStream
      this.state = 'inactive'
      this.mimeType = 'audio/webm'
      this.ondataavailable = null
      this.onerror = null
      this.onstop = null
      events.recorderInstances.push(this)
    }
    start() {
      this.state = 'recording'
    }
    stop() {
      if (this.state === 'inactive') return
      this.state = 'inactive'
      this.ondataavailable?.({ data: { size: 4 } })
      queueMicrotask(() => this.onstop?.())
    }
  }
  const submit = options.submit || (async (text, meta) => {
    events.submits.push({ text, meta })
    return true
  })
  const controller = createVoiceController({
    getSessionId: () => sessionId,
    getSpeech: () => speech,
    getAutoSend: () => autoSend,
    translateKey: (key) => key,
    formatFailure: (failure) => failure?.message || failure?.voiceCode || 'voice failed',
    setDraft: (text) => events.drafts.push(text),
    submit,
    onPhase: (phase) => events.phases.push(phase),
    onSeconds: (seconds) => events.seconds.push(seconds),
    onNotice: (notice) => events.notices.push(notice),
    toWav: options.toWav || (async () => new Uint8Array([1, 2, 3])),
    encodeAudio: options.encodeAudio || (() => 'encoded-audio'),
    mediaDevices: () => mediaDevices,
    getMediaRecorder: () => FakeMediaRecorder,
    timers,
    Blob: FakeBlob,
    now: () => 0,
  })
  return {
    controller,
    events,
    timers,
    tracks,
    stream,
    speech,
    setSessionId(value) { sessionId = value },
    setAutoSend(value) { autoSend = value },
  }
}

test('normal path auto-sends once, follows the switch, and releases resources', async () => {
  const harness = createHarness({ autoSend: true })
  const recording = harness.controller.start()
  await tick()
  assert.equal(harness.controller.getPhase(), 'recording')
  assert.equal(harness.events.recorderInstances.length, 1)
  assert.equal(harness.timers.active.size, 2, 'recording timer and max-duration timer should be active')
  assert.equal(harness.tracks[0].stopped, 0)

  assert.equal(harness.controller.finish(), true)
  await recording
  await tick()

  assert.deepEqual(harness.events.drafts, ['hello world'])
  assert.equal(harness.events.submits.length, 1, 'auto-send must submit exactly once')
  assert.equal(harness.events.submits[0].text, 'hello world')
  assert.equal(harness.events.submits[0].meta.sessionId, 'session-a')
  assert.equal(harness.events.submits[0].meta.signal.aborted, false)
  assert.equal(harness.events.transcriptions.length, 1)
  assert.equal(harness.events.transcriptions[0].args.language, 'auto')
  assert.equal(harness.events.transcriptions[0].args.signal, undefined, 'abort signal must be passed as the second argument')
  assert.equal(harness.events.transcriptions[0].signal.aborted, false)
  assert.equal(harness.tracks[0].stopped, 1, 'audio track should be released')
  assert.equal(harness.timers.active.size, 0, 'timers should be cleared')
  assert.equal(harness.controller.getPhase(), 'idle')
  assert.equal(harness.events.notices.some((notice) => notice?.kind === 'error'), false)
})

test('auto-send switch off only fills the draft', async () => {
  const harness = createHarness({ autoSend: false })
  const recording = harness.controller.start()
  await tick()
  harness.controller.finish()
  await recording
  await tick()

  assert.deepEqual(harness.events.drafts, ['hello world'])
  assert.equal(harness.events.submits.length, 0)
  assert.equal(harness.tracks[0].stopped, 1)
  assert.equal(harness.timers.active.size, 0)
  assert.equal(harness.controller.getPhase(), 'idle')
})

test('auto-send switch is read when transcription completes', async () => {
  const harness = createHarness({ autoSend: true })
  const recording = harness.controller.start()
  await tick()
  harness.setAutoSend(false)
  harness.controller.finish()
  await recording
  await tick()

  assert.deepEqual(harness.events.drafts, ['hello world'])
  assert.equal(harness.events.submits.length, 0, 'turning auto-send off before completion must be respected')
})

test('late transcription after stop cannot write draft or submit', async () => {
  const pending = deferred()
  const harness = createHarness({
    speech: {
      transcribe(args, signal) {
        harness.events.transcriptions.push({ args, signal })
        return pending.promise
      },
    },
  })
  const recording = harness.controller.start()
  await tick()
  harness.controller.finish()
  await tick()
  assert.equal(harness.controller.getPhase(), 'transcribing')
  assert.equal(harness.events.transcriptions.length, 1)
  const signal = harness.events.transcriptions[0].signal

  assert.equal(harness.controller.cancel('stop'), true)
  assert.equal(signal.aborted, true, 'transcription abort signal should be aborted')
  assert.equal(harness.controller.getPhase(), 'idle')
  assert.equal(harness.tracks[0].stopped, 1)
  assert.equal(harness.timers.active.size, 0)

  pending.resolve({ ok: true, value: { text: 'restart the stopped task' } })
  await recording
  await tick()

  assert.deepEqual(harness.events.drafts, [], 'late transcript must not modify the draft')
  assert.equal(harness.events.submits.length, 0, 'late transcript must not submit a command after stop')
  assert.equal(harness.controller.getPhase(), 'idle')
})

test('stopping aborts an in-flight voice auto-send and ignores its result', async () => {
  const submitStarted = deferred()
  const submitAborted = deferred()
  let submitSignal = null
  const harness = createHarness({
    autoSend: true,
    submit: (text, meta) => new Promise((resolve, reject) => {
      submitSignal = meta.signal
      submitStarted.resolve(text)
      meta.signal.addEventListener('abort', () => {
        const error = new Error('aborted')
        error.name = 'AbortError'
        submitAborted.resolve()
        reject(error)
      })
      void resolve
    }),
  })
  const recording = harness.controller.start()
  await tick()
  harness.controller.finish()
  assert.equal(await submitStarted.promise, 'hello world')
  assert.equal(submitSignal.aborted, false)

  harness.controller.cancel('stop')
  await submitAborted.promise
  await recording
  await tick()

  assert.equal(submitSignal.aborted, true)
  assert.equal(harness.controller.getPhase(), 'idle')
  assert.equal(harness.events.submits.length, 0)
  assert.equal(harness.events.notices.some((notice) => notice?.kind === 'error'), false)
})

test('cancel while recording releases track, stops recorder, clears timers, and skips transcription', async () => {
  const harness = createHarness()
  const recording = harness.controller.start()
  await tick()
  assert.equal(harness.controller.getPhase(), 'recording')
  const recorder = harness.events.recorderInstances[0]
  assert.equal(recorder.state, 'recording')
  assert.equal(harness.timers.active.size, 2)

  assert.equal(harness.controller.cancel('collapse'), true)
  assert.equal(recorder.state, 'inactive')
  assert.equal(harness.tracks[0].stopped, 1)
  assert.equal(harness.timers.active.size, 0)
  assert.equal(harness.controller.getPhase(), 'idle')

  await recording
  await tick()
  assert.equal(harness.events.transcriptions.length, 0)
  assert.deepEqual(harness.events.drafts, [])
  assert.equal(harness.events.submits.length, 0)
})

test('cancel while waiting for getUserMedia releases the late stream', async () => {
  const permission = deferred()
  const harness = createHarness({
    mediaDevices: { getUserMedia: () => permission.promise },
  })
  const recording = harness.controller.start()
  await tick()
  assert.equal(harness.controller.getPhase(), 'starting')

  assert.equal(harness.controller.cancel('hide'), true)
  assert.equal(harness.controller.getPhase(), 'idle')
  assert.equal(harness.events.recorderInstances.length, 0)

  permission.resolve(harness.stream)
  await recording
  await tick()
  assert.equal(harness.tracks[0].stopped, 1, 'stream obtained after cancel must be stopped')
  assert.equal(harness.events.recorderInstances.length, 0)
  assert.equal(harness.events.transcriptions.length, 0)
  assert.deepEqual(harness.events.drafts, [])
  assert.equal(harness.events.submits.length, 0)
})

test('old session transcription cannot modify the new session draft or submit', async () => {
  const pending = deferred()
  const harness = createHarness({
    speech: {
      transcribe(args, signal) {
        harness.events.transcriptions.push({ args, signal })
        return pending.promise
      },
    },
  })
  const recording = harness.controller.start()
  await tick()
  harness.controller.finish()
  await tick()
  assert.equal(harness.controller.getPhase(), 'transcribing')

  harness.setSessionId('session-b')
  pending.resolve({ ok: true, value: { text: 'old session text' } })
  await recording
  await tick()

  assert.deepEqual(harness.events.drafts, [], 'old session transcript must not touch the new draft')
  assert.equal(harness.events.submits.length, 0, 'old session transcript must not send into the new session')
  assert.equal(harness.controller.getPhase(), 'idle')
})

test('session-bound cancel aborts transcription and stale operations cannot start', async () => {
  const pending = deferred()
  const harness = createHarness({
    speech: {
      transcribe(args, signal) {
        harness.events.transcriptions.push({ args, signal })
        return pending.promise
      },
    },
  })
  const recording = harness.controller.start()
  await tick()
  harness.controller.finish()
  await tick()
  const signal = harness.events.transcriptions[0].signal

  harness.controller.cancel('session')
  assert.equal(signal.aborted, true)
  harness.controller.dispose()
  pending.resolve({ ok: true, value: { text: 'stale' } })
  await recording
  await tick()

  assert.deepEqual(harness.events.drafts, [])
  assert.equal(harness.events.submits.length, 0)
  assert.equal(harness.timers.active.size, 0)
  assert.equal(harness.tracks[0].stopped, 1)
})

test('max recording timeout stops recording and clears both timers', async () => {
  const harness = createHarness()
  const recording = harness.controller.start()
  await tick()
  const timers = harness.timers
  assert.equal(timers.active.size, 2)
  const limitEntry = [...timers.active.entries()].find(([, entry]) => entry.type === 'timeout')
  assert.ok(limitEntry, 'max-duration timeout should be registered')
  assert.equal(limitEntry[1].ms, 90000)
  limitEntry[1].fn()
  await recording
  await tick()
  assert.equal(harness.events.notices.some((notice) => notice?.text === 'voiceLimit'), true)
  assert.equal(harness.events.submits.length, 1)
  assert.equal(harness.timers.active.size, 0)
  assert.equal(harness.tracks[0].stopped, 1)
})

test('UI display name is SkyDrive while internal identifiers stay unchanged', () => {
  assert.equal(definition.id, '@local/dsh-skydive')
  assert.match(source, /const NS = 'skydive'/)
  assert.match(source, /const OPEN_KEY = 'dsh\.skydive\.open\.v1'/)
  assert.match(source, /\/skydive-api\/state/)
  assert.match(source, /\/skydive-api\/command/)
  assert.match(source, /\/skydive-api\/stop/)
  assert.match(source, /const ZH = \{[\s\S]*?title: 'SkyDrive'/)
  assert.match(source, /const EN = \{[\s\S]*?title: 'SkyDrive'/)
  assert.equal(source.includes('Skydive'), false, 'visible UI copy should no longer say Skydive')
})
