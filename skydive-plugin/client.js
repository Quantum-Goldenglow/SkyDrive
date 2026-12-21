window.__ModuleLoader__.load({
  id: '@local/dsh-skydive',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useRef, useState, useCallback } = React

    const NS = 'skydive'
    const OPEN_KEY = 'dsh.skydive.open.v1'
    const POS_KEY = 'dsh.skydive.position.v2'
    const DEFAULT_HOTKEY = 'Ctrl+Shift+Space'

    const ZH = {
      title: 'SkyDrive',
      subtitle: '专属对话 · 桌面助手',
      open: '打开 SkyDrive',
      openHint: '桌面副驾 · {hotkey}',
      close: '收起操作栏（任务继续）',
      expand: '展开输入与设置',
      collapse: '收起输入与设置',
      dragHint: '拖动可移动位置',
      inputLabel: 'SkyDrive 指令',
      placeholderIdle: '告诉 SkyDrive 你想做什么…',
      placeholderActive: '正在执行，可继续输入以调整方向…',
      placeholderStopping: '正在停止当前任务…',
      send: '发送给 SkyDrive',
      steer: '把补充要求送给 SkyDrive',
      stop: '停止',
      stopping: '正在停止…',
      stopAria: '停止当前任务',
      replyFrom: 'SkyDrive',
      activityGeneric: '正在操作电脑',
      activityToolGeneric: '正在使用 {name}',
      activityToolCua: '正在运行电脑操作程序',
      activityToolShell: '正在执行命令',
      activityToolFs: '正在查看文件',
      activityThinking: '思考中…',
      activityCuaScreenshot: '正在查看屏幕',
      activityCuaClick: '正在点击',
      activityCuaDrag: '正在拖动',
      activityCuaMouseMove: '正在移动指针',
      activityCuaScroll: '正在滚动页面',
      activityCuaType: '正在输入文字',
      activityCuaPaste: '正在粘贴文字',
      activityCuaKey: '正在按键',
      activityCuaSetValue: '正在填写输入框',
      activityCuaInvoke: '正在触发控件',
      activityCuaPerform: '正在操作控件',
      activityCuaSelect: '正在选择文字',
      activityCuaRead: '正在读取界面结构',
      activityCuaWindow: '正在查找应用窗口',
      activityCuaActivate: '正在切换窗口',
      activityCuaLaunch: '正在打开应用',
      activityCuaCapabilities: '正在检查桌面能力',
      statusIdle: '待命',
      statusQueued: '已排队',
      statusWorking: '正在操控',
      statusStopping: '正在停止',
      statusWaiting: '等待你的确认',
      statusBusy: '会话忙碌',
      statusDone: '已完成',
      statusStopped: '已停止',
      statusError: '出错了',
      statusQueuedDetail: '已交给专属会话，等待开始…',
      statusConnecting: '正在连接 SkyDrive 服务…',
      placeholderWaiting: '等待你在「SkyDrive · 桌面助手」会话中确认或回答…',
      placeholderBusy: '专属会话正忙，等它结束后再发送…',
      pendingApproval: '请在「SkyDrive · 桌面助手」会话的审批卡片中由你本人确认或拒绝。',
      pendingQuestion: '请在「SkyDrive · 桌面助手」会话中回答模型的问题。',
      pendingGeneric: '请在「SkyDrive · 桌面助手」会话中处理需要你确认的内容。',
      steerSent: '补充要求已送达，将在当前步骤结束时生效。',
      needSession: '正在加载专属会话，请稍后重试。',
      openNeedsSession: '正在加载 SkyDrive',
      resetPosition: '重置位置',
      offline: '本地服务离线',
      errorEmpty: '先告诉 SkyDrive 要做什么。',
      errorSessionNotLive: '专属会话未在运行。请重新打开这个会话，或稍后重试。',
      errorStopping: '正在停止上一个任务，请稍候再试。',
      errorAgentBusy: '专属会话正忙于其他任务。请等它完成，或先停止当前回复，再从 SkyDrive 启动。',
      errorFollowupFailed: '没能把任务交给专属会话。',
      errorSteerFailed: '没能送达补充要求。',
      errorStopFailed: '停止任务时出错。',
      errorNetwork: '无法连接 SkyDrive 的本地服务。请确认插件仍已启用，然后重试。',
      errorGeneric: '操作没有完成，请重试。',
      networkRetry: '正在重试…',
      dragTip: '拖动空白处可移动',
      dismissNotice: '关闭提示',
      closeSettings: '关闭设置',
      taskContinues: '面板已收起，任务仍在后台继续运行。',
      voiceCancelled: '已取消语音输入。',
      voiceCancelledTaskContinues: '已取消语音输入；当前任务仍在后台继续运行。',
      micCancel: '取消语音输入',
    }

    const EN = {
      title: 'SkyDrive',
      subtitle: 'Dedicated assistant chat',
      open: 'Open SkyDrive',
      openHint: 'Desktop copilot · {hotkey}',
      close: 'Hide bar (task continues)',
      expand: 'Expand input and settings',
      collapse: 'Collapse input and settings',
      dragHint: 'Drag to move',
      inputLabel: 'SkyDrive instruction',
      placeholderIdle: 'Tell SkyDrive what to do…',
      placeholderActive: 'In progress — type to steer…',
      placeholderStopping: 'Stopping the current task…',
      send: 'Send to SkyDrive',
      steer: 'Steer SkyDrive',
      stop: 'Stop',
      stopping: 'Stopping…',
      stopAria: 'Stop the current task',
      replyFrom: 'SkyDrive',
      activityGeneric: 'Working on the desktop',
      activityToolGeneric: 'Using {name}',
      activityToolCua: 'Running a computer-use program',
      activityToolShell: 'Running a command',
      activityToolFs: 'Looking at files',
      activityThinking: 'Thinking…',
      activityCuaScreenshot: 'Looking at the screen',
      activityCuaClick: 'Clicking',
      activityCuaDrag: 'Dragging',
      activityCuaMouseMove: 'Moving the pointer',
      activityCuaScroll: 'Scrolling',
      activityCuaType: 'Typing text',
      activityCuaPaste: 'Pasting text',
      activityCuaKey: 'Pressing a key',
      activityCuaSetValue: 'Filling a field',
      activityCuaInvoke: 'Activating a control',
      activityCuaPerform: 'Operating a control',
      activityCuaSelect: 'Selecting text',
      activityCuaRead: 'Reading the interface',
      activityCuaWindow: 'Finding an app window',
      activityCuaActivate: 'Switching windows',
      activityCuaLaunch: 'Opening an app',
      activityCuaCapabilities: 'Checking desktop capabilities',
      statusIdle: 'Ready',
      statusQueued: 'Queued',
      statusWorking: 'In action',
      statusStopping: 'Stopping',
      statusWaiting: 'Needs you',
      statusBusy: 'Session busy',
      statusDone: 'Done',
      statusStopped: 'Stopped',
      statusError: 'Error',
      statusQueuedDetail: 'Handed to the SkyDrive chat — waiting to begin…',
      statusConnecting: 'Connecting to SkyDrive…',
      placeholderWaiting: 'Waiting for you to confirm or answer below…',
      placeholderBusy: 'The SkyDrive chat is busy — wait for it to finish, then send…',
      pendingApproval: 'Confirm or reject in the SkyDrive chat — the choice is yours.',
      pendingQuestion: 'Answer the model in the SkyDrive chat to continue.',
      pendingGeneric: 'Something needs your confirmation in the SkyDrive chat.',
      steerSent: 'Steering sent — it takes effect at the next step boundary.',
      needSession: 'Send a message in this blank Session first to activate it, then open SkyDrive.',
      openNeedsSession: 'Send a message first to activate the SkyDrive chat, then open SkyDrive',
      resetPosition: 'Reset position',
      offline: 'Local service offline',
      errorEmpty: 'Tell SkyDrive what to do first.',
      errorSessionNotLive: 'The SkyDrive chat is not live. Reopen it and try again.',
      errorStopping: 'The previous task is still stopping. Try again in a moment.',
      errorAgentBusy: 'The SkyDrive chat is busy with another task. Wait for it, or stop the current response first.',
      errorFollowupFailed: 'Could not hand the task to the SkyDrive chat.',
      errorSteerFailed: 'Could not deliver the steering message.',
      errorStopFailed: 'Could not stop the task.',
      errorNetwork: 'Could not reach the local SkyDrive service. Check that the plugin is still enabled, then retry.',
      errorGeneric: 'That did not complete. Please try again.',
      networkRetry: 'Retrying…',
      dragTip: 'Drag a blank area to move',
      dismissNotice: 'Dismiss notice',
      closeSettings: 'Close settings',
      taskContinues: 'Panel collapsed — the task keeps running in the background.',
      voiceCancelled: 'Voice input cancelled.',
      voiceCancelledTaskContinues: 'Voice input cancelled; the current task keeps running in the background.',
      micCancel: 'Cancel voice input',
    }

    const CSS = `
      .sdv-side-btn {
        --sdv-accent: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary));
        display: flex; align-items: center; gap: 10px; width: 100%; height: 36px;
        padding: 0 10px; border: 0; border-radius: 10px; background: transparent;
        color: var(--dsw-alias-label-secondary); font: inherit; font-size: 13px;
        font-weight: 500; cursor: pointer; text-align: left; white-space: nowrap;
      }
      .sdv-side-btn:hover {
        color: var(--dsw-alias-label-primary);
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
      }
      .sdv-side-btn:focus-visible { outline: 2px solid var(--sdv-accent); outline-offset: 1px; }
      .sdv-side-btn[data-wide="false"] { width: 36px; padding: 0; justify-content: center; align-self: center; }
      .sdv-side-icon { position: relative; display: grid; place-items: center; flex: none; color: var(--sdv-accent); }
      .sdv-side-dot {
        position: absolute; top: -2px; right: -3px; width: 7px; height: 7px; border-radius: 50%;
        background: var(--sdv-accent);
        box-shadow: 0 0 0 2px var(--dsw-specific-sidebar-fill, var(--dsw-alias-bg-base));
        animation: sdv-pulse 1.2s ease-in-out infinite;
        display: none;
      }
      .sdv-side-dot[data-on="true"] { display: block; }
      .sdv-side-label { flex: 1; overflow: hidden; text-overflow: ellipsis; }
      .sdv-side-key { font-size: 10px; font-weight: 400; opacity: .62; letter-spacing: 0; }
      .sdv-root {
        --sdv-accent: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary));
        position: fixed; z-index: 68; box-sizing: border-box; width: min(720px, calc(100vw - 32px));
        max-height: calc(100vh - 24px); overflow: auto; pointer-events: auto;
        background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
        border: 1px solid var(--dsw-alias-border-l2); border-radius: 23px;
        box-shadow: 0 22px 70px rgba(0, 0, 0, .30), 0 3px 12px rgba(0, 0, 0, .14);
        font: inherit; font-size: 13px; line-height: 1.45; text-align: left;
      }
      .sdv-root * { box-sizing: border-box; }
      .sdv-root[data-expanded="true"] { width: min(780px, calc(100vw - 32px)); border-radius: 25px; }
      .sdv-top { display: flex; align-items: center; gap: 8px; padding: 10px 12px 5px 14px; min-height: 46px; }
      .sdv-drag {
        display: flex; align-items: center; gap: 9px; min-width: 0; flex: 1;
        user-select: none;
      }
      .sdv-brand-icon {
        width: 30px; height: 30px; flex: none; border-radius: 10px; display: grid; place-items: center;
        color: var(--sdv-accent);
        background: color-mix(in srgb, var(--sdv-accent) 13%, transparent);
        cursor: grab; touch-action: none;
      }
      .sdv-brand-icon:active, .sdv-root[data-dragging="true"] .sdv-brand-icon { cursor: grabbing; }
      .sdv-brand-copy { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
      .sdv-brand-name { font-size: 14px; font-weight: 680; letter-spacing: -.01em; }
      .sdv-brand-sub { color: var(--dsw-alias-label-secondary); font-size: 11px; white-space: nowrap; }
      .sdv-pill {
        flex: none; height: 24px; display: inline-flex; align-items: center; gap: 6px;
        padding: 0 9px; border-radius: 999px; white-space: nowrap; font-size: 11px; font-weight: 600;
        color: var(--dsw-alias-label-secondary);
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
      }
      .sdv-pill[data-phase="working"], .sdv-pill[data-phase="queued"] {
        color: var(--sdv-accent);
        background: color-mix(in srgb, var(--sdv-accent) 12%, transparent);
      }
      .sdv-pill[data-phase="done"] {
        color: var(--dsw-alias-state-success-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent);
      }
      .sdv-pill[data-phase="error"] {
        color: var(--dsw-alias-state-error-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 11%, transparent);
      }
      .sdv-pill[data-phase="stopping"], .sdv-pill[data-phase="stopped"] {
        color: var(--dsw-alias-state-warn-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent);
      }
      .sdv-pill[data-phase="waiting"], .sdv-pill[data-phase="busy"] {
        color: var(--dsw-alias-state-warn-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent);
      }
      .sdv-pill-dot { width: 6px; height: 6px; flex: none; border-radius: 50%; background: currentColor; }
      .sdv-pill[data-phase="working"] .sdv-pill-dot,
      .sdv-pill[data-phase="queued"] .sdv-pill-dot,
      .sdv-pill[data-phase="stopping"] .sdv-pill-dot,
      .sdv-pill[data-phase="waiting"] .sdv-pill-dot { animation: sdv-pulse 1.15s ease-in-out infinite; }
      .sdv-time { flex: none; color: var(--dsw-alias-label-secondary); font-size: 11px; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .sdv-iconbtn {
        width: 28px; height: 28px; flex: none; padding: 0; border: 0; border-radius: 9px;
        display: grid; place-items: center; background: transparent; color: var(--dsw-alias-label-secondary);
        cursor: pointer;
      }
      .sdv-iconbtn:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent); }
      .sdv-iconbtn:focus-visible { outline: 2px solid var(--sdv-accent); outline-offset: 1px; }
      .sdv-iconbtn[aria-expanded="true"] { color: var(--dsw-alias-label-primary); }
      .sdv-compose { display: flex; align-items: flex-end; gap: 8px; padding: 5px 12px 12px 14px; }
      .sdv-desktop-row {
        display: flex; align-items: center; gap: 8px; min-width: 0;
        padding: 0 14px 10px; color: var(--dsw-alias-label-secondary); font-size: 11px;
      }
      .sdv-desktop-toggle {
        flex: none; height: 24px; padding: 0 9px; border-radius: 999px; font: inherit; font-size: 11px;
        border: 1px solid var(--dsw-alias-border-l1); background: transparent;
        color: var(--dsw-alias-label-secondary); cursor: pointer;
      }
      .sdv-desktop-toggle[data-on="true"] {
        color: var(--sdv-accent);
        border-color: color-mix(in srgb, var(--sdv-accent) 45%, var(--dsw-alias-border-l1));
        background: color-mix(in srgb, var(--sdv-accent) 10%, transparent);
      }
      .sdv-desktop-toggle:disabled { opacity: .5; cursor: default; }
      .sdv-desktop-toggle:focus-visible, .sdv-desktop-read:focus-visible {
        outline: 2px solid var(--sdv-accent); outline-offset: 1px;
      }
      .sdv-desktop-target {
        flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        color: var(--dsw-alias-label-primary); font-size: 11px;
      }
      .sdv-desktop-read {
        flex: none; height: 24px; padding: 0 9px; border-radius: 8px; font: inherit; font-size: 11px;
        border: 1px solid var(--dsw-alias-border-l1); background: transparent;
        color: var(--dsw-alias-label-secondary); cursor: pointer;
      }
      .sdv-desktop-read:hover {
        color: var(--dsw-alias-label-primary);
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
      }
      .sdv-fieldwrap {
        display: flex; align-items: center; flex: 1; min-width: 0; min-height: 44px;
        padding: 0 5px 0 6px; border-radius: 15px;
        border: 1px solid var(--dsw-alias-border-l1);
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, var(--dsw-alias-bg-base));
        transition: border-color 120ms ease, box-shadow 120ms ease;
      }
      .sdv-fieldwrap:focus-within {
        border-color: color-mix(in srgb, var(--sdv-accent) 58%, var(--dsw-alias-border-l2));
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--sdv-accent) 12%, transparent);
      }
      .sdv-field {
        flex: 1; min-width: 0; width: 100%; border: 0; outline: 0; background: transparent;
        color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; line-height: 1.45;
        padding: 10px 5px; height: 40px; resize: none; overflow: auto;
      }
      .sdv-field::placeholder { color: var(--dsw-alias-label-secondary); opacity: .8; }
      .sdv-root[data-expanded="true"] .sdv-field { height: 78px; }
      .sdv-mic {
        width: 32px; height: 32px; flex: none; display: grid; place-items: center; padding: 0;
        border: 0; border-radius: 10px; background: transparent; color: var(--dsw-alias-label-secondary);
        cursor: pointer;
      }
      .sdv-mic:hover:not(:disabled) {
        color: var(--dsw-alias-label-primary);
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
      }
      .sdv-mic:focus-visible { outline: 2px solid var(--sdv-accent); outline-offset: 1px; }
      .sdv-mic:disabled { opacity: .48; cursor: default; }
      .sdv-mic[data-recording="true"] {
        color: var(--dsw-alias-state-error-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent);
        animation: sdv-mic-breathe 1.35s ease-in-out infinite;
      }
      .sdv-voice-time {
        flex: none; padding: 0 5px; color: var(--dsw-alias-state-error-primary);
        font-size: 11px; font-variant-numeric: tabular-nums; white-space: nowrap;
      }
      .sdv-voice-cancel {
        flex: none; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 7px;
        display: grid; place-items: center; background: transparent;
        color: var(--dsw-alias-label-secondary); cursor: pointer;
      }
      .sdv-voice-cancel:hover {
        color: var(--dsw-alias-label-primary);
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 9%, transparent);
      }
      .sdv-voice-cancel:focus-visible { outline: 2px solid var(--sdv-accent); outline-offset: 1px; }
      .sdv-send {
        width: 34px; height: 34px; flex: none; border: 0; border-radius: 11px; padding: 0;
        display: grid; place-items: center; cursor: pointer;
        background: var(--sdv-accent);
        color: var(--dsw-alias-label-on-color, #fff);
      }
      .sdv-send:hover:not(:disabled) { filter: brightness(1.06); }
      .sdv-send:active:not(:disabled) { transform: translateY(1px); }
      .sdv-send:disabled { opacity: .36; cursor: not-allowed; }
      .sdv-send:focus-visible, .sdv-stop:focus-visible { outline: 2px solid var(--sdv-accent); outline-offset: 2px; }
      .sdv-stop {
        height: 34px; flex: none; display: inline-flex; align-items: center; gap: 5px;
        padding: 0 11px; border-radius: 11px; font: inherit; font-size: 12px; font-weight: 600;
        color: var(--dsw-alias-state-error-primary); cursor: pointer;
        border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 48%, var(--dsw-alias-border-l2));
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 6%, transparent);
      }
      .sdv-stop:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent); }
      .sdv-stop:disabled { opacity: .55; cursor: default; }
      .sdv-live { border-top: 1px solid var(--dsw-alias-border-l1); padding: 9px 15px 12px; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
      .sdv-activity { display: flex; align-items: center; gap: 7px; color: var(--dsw-alias-label-secondary); font-size: 11px; min-width: 0; }
      .sdv-activity-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; background: var(--sdv-accent); animation: sdv-pulse 1.15s ease-in-out infinite; }
      .sdv-activity-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .sdv-activity[data-waiting="true"] .sdv-activity-dot { background: var(--dsw-alias-state-warn-primary); animation: none; }
      .sdv-activity[data-waiting="true"] .sdv-activity-text {
        color: var(--dsw-alias-state-warn-primary); white-space: normal; overflow: visible; text-overflow: clip;
      }
      .sdv-reply {
        margin: 0; color: var(--dsw-alias-label-primary); font-size: 12.5px; line-height: 1.55;
        white-space: pre-wrap; overflow-wrap: anywhere; max-height: 126px; overflow-y: auto;
      }
      .sdv-reply-label { font-size: 10px; font-weight: 650; color: var(--dsw-alias-label-secondary); letter-spacing: .035em; text-transform: uppercase; }
      .sdv-notice {
        display: flex; gap: 7px; margin: 0 14px 10px; padding: 8px 10px; border-radius: 11px;
        font-size: 12px; line-height: 1.42; color: var(--dsw-alias-label-secondary);
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
      }
      .sdv-notice[data-kind="error"] { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
      .sdv-notice[data-kind="success"] { color: var(--dsw-alias-state-success-primary); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent); }
      .sdv-notice-text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
      .sdv-linkbtn {
        flex: none; width: 24px; height: 24px; margin: -3px -3px -3px 0; padding: 0;
        display: grid; place-items: center; border: 0; border-radius: 7px; background: transparent;
        color: inherit; font: inherit; cursor: pointer;
      }
      .sdv-linkbtn:hover { background: color-mix(in srgb, currentColor 14%, transparent); }
      .sdv-linkbtn:focus-visible { outline: 2px solid var(--sdv-accent); outline-offset: 1px; }
      .sdv-extra { border-top: 1px solid var(--dsw-alias-border-l1); padding: 10px 15px 14px; display: flex; flex-direction: column; gap: 10px; }
      .sdv-extra-tools { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
      .sdv-textbtn {
        display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 9px;
        border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: transparent;
        color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; cursor: pointer;
      }
      .sdv-textbtn:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); }
      .sdv-textbtn:focus-visible { outline: 2px solid var(--sdv-accent); outline-offset: 1px; }
      .sdv-keycap {
        margin-left: auto; padding: 3px 7px; border-radius: 6px; color: var(--dsw-alias-label-secondary);
        font-size: 10px; line-height: 1.3; white-space: nowrap;
        border: 1px solid var(--dsw-alias-border-l1);
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent);
      }
      .sdv-privacy-line { display: flex; align-items: flex-start; gap: 7px; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.45; }
      .sdv-privacy-line svg { flex: none; margin-top: 1px; }
      .sdv-warning { display: flex; align-items: flex-start; gap: 7px; color: var(--dsw-alias-state-warn-primary); font-size: 11px; line-height: 1.45; }
      .sdv-warning svg { flex: none; margin-top: 1px; }
      .sdv-tips { display: flex; flex-direction: column; gap: 6px; }
      .sdv-tips-title { margin: 0; color: var(--dsw-alias-label-primary); font-size: 12px; font-weight: 650; }
      .sdv-tips-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; }
      .sdv-tips-list li { display: flex; gap: 8px; }
      .sdv-tip-mark { flex: none; width: 16px; height: 16px; margin-top: 4px; border-radius: 50%; display: grid; place-items: center; font-size: 9px; font-weight: 700; color: var(--sdv-accent); background: color-mix(in srgb, var(--sdv-accent) 12%, transparent); }
      .sdv-examples { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
      .sdv-examples-label { color: var(--dsw-alias-label-secondary); font-size: 11px; margin-right: 2px; }
      .sdv-chip {
        border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; padding: 4px 10px;
        background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11px;
        line-height: 1.45; cursor: pointer; text-align: left;
      }
      .sdv-chip:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); }
      .sdv-chip:focus-visible { outline: 2px solid var(--sdv-accent); outline-offset: 1px; }
      .sdv-settings { display: flex; flex-direction: column; gap: 12px; }
      .sdv-settings-head { display: flex; align-items: flex-start; gap: 8px; }
      .sdv-settings-title { flex: 1; margin: 0; font-size: 13px; font-weight: 680; color: var(--dsw-alias-label-primary); }
      .sdv-fieldgroup { display: flex; flex-direction: column; gap: 5px; }
      .sdv-setlabel { display: block; color: var(--dsw-alias-label-primary); font-size: 12px; font-weight: 600; }
      .sdv-help { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.45; }
      .sdv-help-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
      .sdv-counter { flex: none; color: var(--dsw-alias-label-secondary); font-size: 10px; font-variant-numeric: tabular-nums; }
      .sdv-textarea, .sdv-select {
        width: 100%; box-sizing: border-box; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px;
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, var(--dsw-alias-bg-base));
        color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; line-height: 1.5;
      }
      .sdv-textarea { min-height: 62px; padding: 8px 10px; resize: vertical; outline: 0; }
      .sdv-textarea:focus, .sdv-select:focus-visible { outline: 2px solid var(--sdv-accent); outline-offset: -1px; }
      .sdv-textarea::placeholder { color: var(--dsw-alias-label-secondary); opacity: .78; }
      .sdv-select { height: 34px; padding: 0 8px; cursor: pointer; }
      .sdv-segment { display: inline-flex; align-self: flex-start; padding: 3px; gap: 2px; border-radius: 10px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); }
      .sdv-segbtn { border: 0; border-radius: 8px; padding: 5px 11px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11px; cursor: pointer; }
      .sdv-segbtn:hover { color: var(--dsw-alias-label-primary); }
      .sdv-segbtn[aria-pressed="true"] {
        color: var(--dsw-alias-label-primary); font-weight: 600;
        background: var(--dsw-alias-bg-layer-1);
        box-shadow: 0 1px 3px rgba(0, 0, 0, .16);
      }
      .sdv-segbtn:focus-visible { outline: 2px solid var(--sdv-accent); outline-offset: 1px; }
      .sdv-switchrow { display: flex; align-items: center; gap: 14px; }
      .sdv-switchcopy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
      .sdv-switch {
        flex: none; width: 40px; height: 24px; padding: 3px; border: 0; border-radius: 999px;
        display: flex; align-items: center; background: color-mix(in srgb, var(--dsw-alias-label-secondary) 32%, transparent);
        cursor: pointer;
      }
      .sdv-switch[data-checked="true"] { background: var(--sdv-accent); justify-content: flex-end; }
      .sdv-switch:focus-visible { outline: 2px solid var(--sdv-accent); outline-offset: 2px; }
      .sdv-switch-thumb { width: 18px; height: 18px; border-radius: 50%; background: var(--dsw-alias-label-on-color, #fff); box-shadow: 0 1px 3px rgba(0, 0, 0, .24); }
      .sdv-settings-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
      .sdv-save {
        height: 32px; padding: 0 14px; border: 0; border-radius: 10px;
        background: var(--sdv-accent); color: var(--dsw-alias-label-on-color, #fff);
        font: inherit; font-size: 12px; font-weight: 650; cursor: pointer;
      }
      .sdv-save:hover:not(:disabled) { filter: brightness(1.06); }
      .sdv-save:disabled { opacity: .55; cursor: default; }
      .sdv-save:focus-visible { outline: 2px solid var(--sdv-accent); outline-offset: 2px; }
      .sdv-settings-done { color: var(--dsw-alias-state-success-primary); font-size: 11px; }
      .sdv-guide {
        position: fixed; z-index: 69; top: 16px; left: 50%; transform: translateX(-50%);
        max-width: min(560px, calc(100vw - 32px)); box-sizing: border-box; padding: 10px 16px;
        border-radius: 14px; pointer-events: none; font-size: 13px; line-height: 1.45; text-align: center;
        color: var(--dsw-alias-tooltip-label, var(--dsw-alias-label-primary));
        background: var(--dsw-alias-tooltip-bg, var(--dsw-alias-bg-overlay));
        border: 1px solid var(--dsw-alias-border-l2);
        box-shadow: 0 12px 40px rgba(0, 0, 0, .28);
      }
      .sdv-side-btn[data-ready="false"] { opacity: .78; }
      .sdv-spin { animation: sdv-spin .9s linear infinite; }
      @keyframes sdv-pulse { 0%, 100% { opacity: .45; transform: scale(.86); } 50% { opacity: 1; transform: scale(1.08); } }
      @keyframes sdv-spin { to { transform: rotate(360deg); } }
      @keyframes sdv-mic-breathe { 0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--dsw-alias-state-error-primary) 22%, transparent); } 50% { box-shadow: 0 0 0 4px color-mix(in srgb, var(--dsw-alias-state-error-primary) 0%, transparent); } }
      @media (max-width: 580px) {
        .sdv-brand-sub { display: none; }
        .sdv-side-key { display: none; }
        .sdv-time { display: none; }
        .sdv-stop span { display: none; }
        .sdv-stop { padding: 0 9px; }
        .sdv-brand-copy { gap: 0; }
      }
      @media (prefers-reduced-motion: reduce) {
        .sdv-pill-dot, .sdv-activity-dot, .sdv-side-dot, .sdv-spin, .sdv-mic[data-recording="true"] { animation: none !important; }
      }
    `

    function createStore(initial) {
      let value = initial
      const listeners = new Set()
      return {
        getSnapshot: () => value,
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
        set(next) {
          value = typeof next === 'function' ? next(value) : next
          for (const fn of [...listeners]) fn()
        },
      }
    }

    function useStore(store) {
      return React.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
    }

    function clamp(value, min, max) { return Math.min(Math.max(value, min), Math.max(min, max)) }

    const DICT = {
      zh: {
        ...ZH,
        charCount: '{count}/2000',
        settings: '设置',
        settingsTitle: 'SkyDrive 设置',
        customInstructions: '自定义指令',
        customPlaceholder: '例如：优先使用资源管理器；回答尽量简短。',
        customHelp: '每次从 SkyDrive 提交时附带给模型的个人工作偏好。',
        pace: '操作节奏',
        paceHelp: '调整模型观察与动手的节奏，不改变系统权限或界面控件速度。',
        paceDeliberate: '从容',
        paceBalanced: '均衡',
        paceFast: '快速',
        hotkey: '打开快捷键',
        hotkeyHelp: '在 DeepSeek Harness 窗口内生效。',
        autoSendVoice: '语音识别后自动发送',
        autoSendVoiceHelp: '关闭后，识别结果只填入输入框，等你确认。',
        showHints: '显示使用提示',
        showHintsHelp: '展开面板时显示快速上手说明。',
        saveSettings: '保存设置',
        saving: '正在保存…',
        saved: '已保存',
        savedNote: '设置已保存。',
        settingsData: '只保存这些偏好设置；屏幕、录音与对话内容不会写入插件文件。',
        privacyBrief: '屏幕与桌面操作由 DSH 的 Computer Use 提供，并继续受其授权规则管理。',
        tipsTitle: '快速上手',
        tip1: '说清目标，或点麦克风说话。模型会在专属会话里直接查看屏幕并操作应用。',
        tip2: '首次访问某个应用时，DSH 会请你本人确认授权；SkyDrive 不会代你批准。',
        tip3: '执行中可继续输入来调整方向；点「停止」结束任务，收起面板不会停止任务。',
        exampleLabel: '试试这些',
        example1: '看看当前屏幕，告诉我可以做什么',
        example2: '帮我读一下屏幕上的主要内容',
        capabilityMissing: '未检测到 DSH 电脑操作服务，当前只能对话和指路。请检查 Computer Use 内置插件。',
        noSpeech: '语音输入尚未连接。请在「插件」中启用并配置官方「语音输入」实验插件；如果刚刚启用，请重启 DeepSeek Harness。',
        micDenied: '无法打开麦克风。请检查 Windows 的麦克风隐私权限，然后重试。',
        micStop: '结束录音并识别',
        micStart: '语音输入',
        micRecording: '正在聆听，说完后再点一次…',
        micStarting: '正在打开麦克风…',
        micTranscribing: '正在识别语音…',
        voiceEmpty: '没有听清，请再说一次。',
        voiceFailed: '语音识别失败：{message}',
        voiceSignIn: '语音识别需要 DeepSeek 账号或 API Key。请打开官方「语音输入」插件完成设置。',
        voiceQuota: '语音识别额度不足或服务暂时不可用，请稍后再试。',
        voiceInvalidAudio: '这段录音无法识别，请重试。',
        voiceLimit: '已达最长录音时长，自动停止并开始识别。',
        tryIt: '填入输入框',
        desktopToggle: '桌面浮条',
        desktopNoTarget: '未指向目标',
        desktopRead: '朗读',
        desktopHint: 'Ctrl+Shift+F8 指向 · Ctrl+Shift+F9 说话 · Ctrl+Shift+F10 急停',
        desktopError: '桌面浮条操作失败：{message}',
        desktopNoVoice: '未找到可用的本地中文语音。',
        desktopEmpty: '当前没有可朗读的内容。',
        desktopStatusRecording: '正在录音',
        desktopStatusTranscribing: '正在识别语音',
      },
      en: {
        ...EN,
        charCount: '{count}/2000',
        settings: 'Settings',
        settingsTitle: 'SkyDrive settings',
        customInstructions: 'Custom instructions',
        customPlaceholder: 'For example: prefer File Explorer; keep answers short.',
        customHelp: 'Personal working preferences attached to each SkyDrive submission.',
        pace: 'Action pace',
        paceHelp: 'Tunes how deliberately the model observes and acts. It does not change permissions or native control speed.',
        paceDeliberate: 'Deliberate',
        paceBalanced: 'Balanced',
        paceFast: 'Fast',
        hotkey: 'Open shortcut',
        hotkeyHelp: 'Works while the DeepSeek Harness window is active.',
        autoSendVoice: 'Send after voice transcription',
        autoSendVoiceHelp: 'When off, the transcript only fills the field for you to confirm.',
        showHints: 'Show getting-started tips',
        showHintsHelp: 'Show the quick-start notes while the panel is expanded.',
        saveSettings: 'Save settings',
        saving: 'Saving…',
        saved: 'Saved',
        savedNote: 'Settings saved.',
        settingsData: 'Only these preferences are saved. Screen content, recordings, and conversations are never written to the plugin file.',
        privacyBrief: 'Screen access and desktop actions come from DSH Computer Use and stay under its permission rules.',
        tipsTitle: 'Quick start',
        tip1: 'Describe the goal, or use the microphone. The model inspects the screen and works in apps from the SkyDrive chat.',
        tip2: 'The first time it uses an app, DSH asks you to confirm access. SkyDrive never approves on your behalf.',
        tip3: 'Type again while it works to steer. Stop ends the task; hiding the bar does not.',
        exampleLabel: 'Try these',
        example1: 'Look at my screen and tell me what I can do here',
        example2: 'Read me the main content on my screen',
        capabilityMissing: 'DSH Computer Use was not detected, so SkyDrive can only chat and guide right now. Check the built-in Computer Use plugin.',
        noSpeech: 'Voice input is not connected yet. Enable and configure the official Voice input experimental plugin under Plugins; if you just enabled it, restart DeepSeek Harness.',
        micDenied: 'Could not open the microphone. Check the Windows microphone privacy setting and try again.',
        micStop: 'Stop recording and transcribe',
        micStart: 'Voice input',
        micRecording: 'Listening — click again when you finish…',
        micStarting: 'Opening the microphone…',
        micTranscribing: 'Transcribing…',
        voiceEmpty: 'I did not catch that. Please try again.',
        voiceFailed: 'Voice recognition failed: {message}',
        voiceSignIn: 'Voice recognition needs a DeepSeek account or API key. Open the official Voice input plugin to set it up.',
        voiceQuota: 'Voice recognition has no allowance left or the service is unavailable. Try again later.',
        voiceInvalidAudio: 'That recording could not be recognized. Please try again.',
        voiceLimit: 'Maximum recording length reached. Stopping and transcribing now.',
        tryIt: 'Fill the field',
        desktopToggle: 'Desktop bar',
        desktopNoTarget: 'No target',
        desktopRead: 'Read aloud',
        desktopHint: 'Ctrl+Shift+F8 point · Ctrl+Shift+F9 talk · Ctrl+Shift+F10 stop',
        desktopError: 'Desktop bar request failed: {message}',
        desktopNoVoice: 'No local Chinese voice is available.',
        desktopEmpty: 'Nothing to read aloud yet.',
        desktopStatusRecording: 'Recording',
        desktopStatusTranscribing: 'Transcribing',
      },
    }

    function currentLocale(ctx) {
      return ctx.locale.getSnapshot().active === 'zh' ? 'zh' : 'en'
    }

    function translate(ctx, key, params) {
      const dict = DICT[currentLocale(ctx)] || DICT.en
      let text = dict[key]
      if (text === undefined) text = key
      if (params) text = text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
      return text
    }

    function errorKey(code) {
      if (typeof code !== 'string') return ''
      return 'error' + code.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('')
    }

    function messageForError(ctx, error) {
      const key = errorKey(error?.code)
      const translated = key ? translate(ctx, key) : key
      if (translated && translated !== key) return translated
      if (error?.code === 'request-failed' || error?.code === 'missing-session') return error.message || translate(ctx, 'errorGeneric')
      return translate(ctx, 'errorGeneric')
    }

    function Icon({ name, size = 18, className }) {
      const common = {
        width: size, height: size, viewBox: name === 'brand' ? '0 0 36 36' : '0 0 24 24',
        fill: 'none', 'aria-hidden': true, focusable: false, className,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      }
      if (name === 'brand') {
        return h('svg', { ...common, viewBox: '0 0 36 36' },
          h('path', { d: 'M4 15.3C5.4 8.4 10.8 3.8 18 3.8C25.2 3.8 30.6 8.4 32 15.3C27.8 12.7 24.3 12.8 21.2 15.6C19.6 12.4 16.4 12.4 14.8 15.6C11.7 12.8 8.2 12.7 4 15.3Z', fill: 'currentColor' }),
          h('path', { d: 'M18 21.2L25.2 32.3L21.1 31.8L19.3 35L16.4 33.4L18.1 30.1L13.6 29.3L18 21.2Z', fill: 'currentColor' }),
        )
      }
      const stroke = { stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
      const paths = {
        mic: [h('rect', { key: 'r', x: 9, y: 3, width: 6, height: 11, rx: 3, ...stroke }), h('path', { key: 'p', d: 'M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8', ...stroke })],
        arrowUp: [h('path', { key: 'p', d: 'M12 19V5M6 11l6-6 6 6', ...stroke, strokeWidth: 2 })],
        stop: [h('rect', { key: 'r', x: 7, y: 7, width: 10, height: 10, rx: 2, fill: 'currentColor' })],
        chevronDown: [h('path', { key: 'p', d: 'M6 9l6 6 6-6', ...stroke, strokeWidth: 2 })],
        chevronUp: [h('path', { key: 'p', d: 'M6 15l6-6 6 6', ...stroke, strokeWidth: 2 })],
        x: [h('path', { key: 'p', d: 'M6 6l12 12M18 6L6 18', ...stroke, strokeWidth: 2 })],
        gear: [h('path', { key: 'p', d: 'M4 7h9M18 7h2M4 17h2M11 17h9', ...stroke }), h('circle', { key: 'a', cx: 15.5, cy: 7, r: 2.5, ...stroke }), h('circle', { key: 'b', cx: 8.5, cy: 17, r: 2.5, ...stroke })],
        eye: [h('path', { key: 'p', d: 'M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z', ...stroke }), h('circle', { key: 'c', cx: 12, cy: 12, r: 2.4, ...stroke })],
        shield: [h('path', { key: 'p', d: 'M12 3l7 3v5.2c0 4.4-2.9 7.8-7 9.8-4.1-2-7-5.4-7-9.8V6l7-3Z', ...stroke }), h('path', { key: 'c', d: 'M9 12l2.1 2.1L15.2 10', ...stroke, strokeWidth: 1.6 })],
        spinner: [h('circle', { key: 'c', cx: 12, cy: 12, r: 8.5, stroke: 'currentColor', strokeWidth: 2, opacity: .2 }), h('path', { key: 'p', d: 'M20.5 12a8.5 8.5 0 0 0-8.5-8.5', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' })],
      }
      return h('svg', { ...common, className }, ...(paths[name] || paths.eye))
    }

    function matchesHotkey(event, combo) {
      if (event.code !== 'Space') return false
      if (combo === 'Ctrl+Alt+Space') return event.ctrlKey && event.altKey && !event.shiftKey && !event.metaKey
      if (combo === 'Alt+Shift+Space') return event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey
      return event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey
    }

    function formatElapsed(ms) {
      const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000))
      const minutes = Math.floor(total / 60)
      const seconds = String(total % 60).padStart(2, '0')
      return `${String(minutes).padStart(2, '0')}:${seconds}`
    }

    function cuaLabelFor(method) {
      switch (method) {
        case 'screenshot': case 'getScreenshot': return 'activityCuaScreenshot'
        case 'click': return 'activityCuaClick'
        case 'drag': return 'activityCuaDrag'
        case 'mouseMove': return 'activityCuaMouseMove'
        case 'scroll': return 'activityCuaScroll'
        case 'typeText': return 'activityCuaType'
        case 'paste': return 'activityCuaPaste'
        case 'pressKey': case 'sendKeyEvent': return 'activityCuaKey'
        case 'setValue': return 'activityCuaSetValue'
        case 'invoke': return 'activityCuaInvoke'
        case 'performAction': return 'activityCuaPerform'
        case 'selectText': return 'activityCuaSelect'
        case 'getAccessibilityTree': case 'getState': case 'listActions': case 'getActionSchema': return 'activityCuaRead'
        case 'getWindows': case 'listWindows': case 'getApp': case 'listApps': case 'findApps': return 'activityCuaWindow'
        case 'activate': case 'show': return 'activityCuaActivate'
        case 'launchApp': case 'launch': return 'activityCuaLaunch'
        case 'getCapabilities': return 'activityCuaCapabilities'
        default: return null
      }
    }

    function activityText(ctx, activity) {
      if (!activity) return ''
      if (activity.kind === 'thinking') return translate(ctx, 'activityThinking')
      if (activity.kind === 'tool') {
        if (activity.tool === 'cua_run_code') return translate(ctx, 'activityToolCua')
        if (['pwsh', 'bash', 'job_output', 'job_list'].includes(activity.tool)) return translate(ctx, 'activityToolShell')
        if (['read', 'write', 'edit', 'glob', 'grep', 'apply_patch'].includes(activity.tool)) return translate(ctx, 'activityToolFs')
        const key = `activityTool.${activity.tool}`
        const direct = translate(ctx, key)
        return direct === key ? translate(ctx, 'activityToolGeneric', { name: activity.tool }) : direct
      }
      if (activity.kind === 'cua') {
        const key = cuaLabelFor(activity.method)
        return translate(ctx, key || 'activityGeneric')
      }
      return translate(ctx, 'activityGeneric')
    }

    function readSavedPosition() {
      try {
        const raw = window.localStorage.getItem(POS_KEY)
        if (!raw) return null
        const value = JSON.parse(raw)
        if (Number.isFinite(value?.x) && Number.isFinite(value?.y)) return { x: value.x, y: value.y }
      } catch {}
      return null
    }

    function bytesToBase64(bytes) {
      let binary = ''
      const chunk = 0x8000
      for (let offset = 0; offset < bytes.length; offset += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + chunk))
      }
      return window.btoa(binary)
    }

    function writeAscii(view, offset, text) {
      for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i))
    }

    /**
     * Decode a browser recording, mix it down to mono, resample to the
     * canonical 16 kHz PCM16 WAV expected by DSH's speech controller and
     * return the ready-to-send bytes. Nothing is uploaded by this helper.
     */
    async function recordingToWav16k(blob) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext
      const OfflineCtor = window.OfflineAudioContext || window.webkitOfflineAudioContext
      if (!AudioCtor || !OfflineCtor) throw new Error('Web Audio is unavailable')
      const context = new AudioCtor()
      try {
        const decoded = await context.decodeAudioData(await blob.arrayBuffer())
        const rate = 16000
        const frames = Math.max(1, Math.ceil(decoded.duration * rate))
        const offline = new OfflineCtor(1, frames, rate)
        const source = offline.createBufferSource()
        source.buffer = decoded
        source.connect(offline.destination)
        source.start(0)
        const rendered = await offline.startRendering()
        const samples = rendered.getChannelData(0)
        const buffer = new ArrayBuffer(44 + samples.length * 2)
        const view = new DataView(buffer)
        writeAscii(view, 0, 'RIFF')
        view.setUint32(4, 36 + samples.length * 2, true)
        writeAscii(view, 8, 'WAVE')
        writeAscii(view, 12, 'fmt ')
        view.setUint32(16, 16, true)
        view.setUint16(20, 1, true)
        view.setUint16(22, 1, true)
        view.setUint32(24, rate, true)
        view.setUint32(28, rate * 2, true)
        view.setUint16(32, 2, true)
        view.setUint16(34, 16, true)
        writeAscii(view, 36, 'data')
        view.setUint32(40, samples.length * 2, true)
        for (let i = 0; i < samples.length; i += 1) {
          const sample = Math.max(-1, Math.min(1, samples[i] || 0))
          view.setInt16(44 + i * 2, sample < 0 ? Math.round(sample * 0x8000) : Math.round(sample * 0x7fff), true)
        }
        return new Uint8Array(buffer)
      } finally {
        try { await context.close() } catch {}
      }
    }

    function voiceFailure(ctx, failure) {
      const code = failure?.voiceCode
      if (code === 'sign-in-required' || code === 'api-key-invalid') return translate(ctx, 'voiceSignIn')
      if (['quota-exceeded', 'service-unavailable', 'rate-limited', 'timeout', 'service-error'].includes(code)) {
        return translate(ctx, 'voiceQuota')
      }
      if (code === 'invalid-audio') return translate(ctx, 'voiceInvalidAudio')
      return translate(ctx, 'voiceFailed', { message: failure?.message || translate(ctx, 'errorGeneric') })
    }

    function stopSpeaking() {
      try {
        const synth = typeof window !== 'undefined' ? window.speechSynthesis : null
        if (synth && typeof synth.cancel === 'function') synth.cancel()
      } catch {}
    }

    function speakLocalChinese(text) {
      const synth = typeof window !== 'undefined' ? window.speechSynthesis : null
      const Utterance = typeof window !== 'undefined' ? window.SpeechSynthesisUtterance : null
      if (!synth || typeof synth.speak !== 'function' || typeof Utterance !== 'function') return 'unavailable'
      const voices = typeof synth.getVoices === 'function' ? (synth.getVoices() || []) : []
      const chinese = voices.filter((voice) => voice
        && voice.localService === true
        && /^(zh|cmn|yue)([-_]|$)/i.test(String(voice.lang || '')))
      if (!chinese.length) return 'novoice'
      const voice = chinese.find((item) => /^zh[-_]?(CN|Hans)\b/i.test(String(item.lang || ''))) || chinese[0]
      try { if (typeof synth.cancel === 'function') synth.cancel() } catch {}
      const utterance = new Utterance(String(text))
      utterance.voice = voice
      if (voice.lang) utterance.lang = voice.lang
      synth.speak(utterance)
      return 'ok'
    }

    function desktopStatusText(ctx, voicePhase, pillPhase) {
      if (voicePhase === 'recording') return translate(ctx, 'desktopStatusRecording')
      if (voicePhase === 'starting') return translate(ctx, 'micStarting')
      if (voicePhase === 'transcribing') return translate(ctx, 'desktopStatusTranscribing')
      return translate(ctx, 'status' + pillPhase.charAt(0).toUpperCase() + pillPhase.slice(1))
    }

    /**
     * Session-bound, abortable voice input lifecycle. Every operation carries
     * a generation and its session id, and owns an AbortController. Cancelling
     * (stop, hide, collapse, unmount, session switch) invalidates the
     * generation, aborts pending transcription/submission, releases audio
     * tracks, and clears recording timers. Late async continuations re-check
     * the current generation/session before touching the draft or submitting.
     */
    function createHandsFree({ onSegment, onError, onState } = {}) {
      const THRESHOLD = 0.02, SILENCE_MS = 700, MAX_MS = 20000, MIN_VOICED = 150, TICK_MS = 50;
      const MIMES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
      let gen = 0, running = false, current = null;
      const emitState = (v) => { try { onState && onState(v); } catch (e) {} };
      const emitError = (e, id) => { if (id !== undefined && id !== gen) return; stopInternal(true); try { onError && onError(e); } catch (x) {} };
      const stopTracks = (stream) => { try { stream.getTracks().forEach((t) => t.stop()); } catch (e) {} };
      const closeCtx = (ctx) => { try { if (ctx && ctx.state !== 'closed') { const p = ctx.close(); p && p.catch && p.catch(() => {}); } } catch (e) {} };
      const pickMime = () => {
        try {
          if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
          return MIMES.find((m) => MediaRecorder.isTypeSupported(m)) || '';
        } catch (e) { return ''; }
      };
      const levelOf = (s) => {
        try {
          s.analyser.getByteTimeDomainData(s.data);
          let sum = 0;
          for (let i = 0; i < s.data.length; i++) { const v = (s.data[i] - 128) / 128; sum += v * v; }
          return Math.sqrt(sum / s.data.length);
        } catch (e) { return 0; }
      };
      const cleanup = (s) => {
        if (!s) return;
        if (s.timer) { clearInterval(s.timer); s.timer = null; }
        try { s.ac && s.ac.abort(); } catch (e) {}
        const rec = s.recorder;
        s.recorder = null; s.chunks = [];
        if (rec) {
          try { rec.ondataavailable = rec.onstop = rec.onerror = null; } catch (e) {}
          try { if (rec.state !== 'inactive') rec.stop(); } catch (e) {}
        }
        try { s.source && s.source.disconnect(); } catch (e) {} try { s.analyser && s.analyser.disconnect(); } catch (e) {} try { s.sink && s.sink.disconnect(); } catch (e) {}
        stopTracks(s.stream); closeCtx(s.ctx);
      };
      const stopInternal = (notify) => {
        const was = running || !!current;
        gen++; running = false;
        const s = current; current = null;
        cleanup(s);
        if (notify && was) emitState('idle');
      };
      const finishRecorder = (s, rec) => {
        const chunks = s.chunks, voiced = s.voicedMs, mime = rec.mimeType || rec.type || 'audio/webm';
        s.recorder = null; s.chunks = []; s.stopping = false; s.segStart = 0; s.voicedMs = 0;
        if (voiced < MIN_VOICED || !chunks.length) return emitState('listening');
        s.busy = true; emitState('transcribing');
        if (gen !== s.id || !running || s !== current) return;
        transcribe(s, new Blob(chunks, { type: mime }));
      };
      const startSegment = (s, now) => {
        if (!running || gen !== s.id || s !== current || s.recorder || s.busy) return;
        let rec;
        try {
          const mime = pickMime();
          rec = mime ? new MediaRecorder(s.stream, { mimeType: mime }) : new MediaRecorder(s.stream);
        } catch (e) { emitError(e, s.id); return; }
        s.recorder = rec; s.chunks = []; s.segStart = now; s.lastSpeechAt = now; s.voicedMs = TICK_MS; s.stopping = false;
        rec.ondataavailable = (ev) => {
          if (gen !== s.id || s !== current) return;
          if (ev.data && ev.data.size > 0) s.chunks.push(ev.data);
        };
        rec.onerror = (ev) => { if (gen === s.id && s === current) emitError(ev && ev.error ? ev.error : ev, s.id); };
        rec.onstop = () => { if (gen === s.id && s === current) finishRecorder(s, rec); };
        try { rec.start(); } catch (e) { s.recorder = null; s.chunks = []; emitError(e, s.id); return; }
        emitState('speaking');
      };
      const stopSegment = (s) => {
        const rec = s.recorder;
        if (!rec || s.stopping) return;
        s.stopping = true;
        try { if (rec.state !== 'inactive') { rec.stop(); return; } } catch (e) {}
        try { rec.ondataavailable = rec.onstop = rec.onerror = null; } catch (e) {}
        s.recorder = null; s.chunks = []; s.stopping = false; s.segStart = 0; s.voicedMs = 0;
        if (gen === s.id && s === current) emitState('listening');
      };
      const tick = (s) => {
        if (!running || gen !== s.id || s !== current || s.busy || s.stopping) return;
        const now = Date.now(), level = levelOf(s);
        if (s.recorder) {
          if (level >= THRESHOLD) { s.lastSpeechAt = now; s.voicedMs += TICK_MS; }
          if (now - s.segStart >= MAX_MS || now - s.lastSpeechAt >= SILENCE_MS) stopSegment(s);
        } else if (level >= THRESHOLD) startSegment(s, now);
      };
      const transcribe = async (s, blob) => {
        if (gen !== s.id || !running || s !== current) return;
        let result;
        try {
          result = typeof onSegment === 'function' ? await onSegment(blob, s.ac ? s.ac.signal : undefined) : undefined;
        } catch (e) {
          if (gen !== s.id || !running || s !== current) return;
          s.busy = false; emitState('listening'); emitError(e, s.id);
          return;
        }
        if (gen !== s.id || !running || s !== current) return;
        if (result === false) { stopInternal(true); return; }
        s.busy = false; emitState('listening');
      };
      const start = async () => {
        stopInternal(false);
        const my = ++gen;
        running = true;
        emitState('starting');
        if (my !== gen || !running) return;
        const md = typeof navigator !== 'undefined' && navigator.mediaDevices;
        if (!md || typeof md.getUserMedia !== 'function' || typeof MediaRecorder === 'undefined') {
          running = false; emitState('idle'); emitError(new Error('hands-free unavailable'), my); return;
        }
        let stream;
        try { stream = await md.getUserMedia({ audio: true }); }
        catch (e) { if (my !== gen || !running) return; running = false; emitState('idle'); emitError(e, my); return; }
        if (my !== gen || !running) { stopTracks(stream); return; }
        let ctx;
        try {
          const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
          if (!AC) throw new Error('AudioContext unavailable');
          ctx = new AC();
        } catch (e) { stopTracks(stream); if (my !== gen || !running) return; running = false; emitState('idle'); emitError(e, my); return; }
        const s = { id: my, stream, ctx, source: null, analyser: null, sink: null, data: null, ac: new AbortController(), timer: null, recorder: null, chunks: [], segStart: 0, lastSpeechAt: 0, voicedMs: 0, busy: false, stopping: false };
        current = s;
        try {
          if (ctx.state === 'suspended') await ctx.resume();
          if (my !== gen || !running || current !== s) return;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.3;
          const sink = ctx.createGain();
          sink.gain.value = 0;
          source.connect(analyser); analyser.connect(sink); sink.connect(ctx.destination);
          s.source = source; s.analyser = analyser; s.sink = sink; s.data = new Uint8Array(analyser.fftSize);
          s.timer = setInterval(() => tick(s), TICK_MS);
          emitState('listening');
        } catch (e) {
          if (my !== gen || !running || current !== s) return;
          current = null; running = false; cleanup(s); emitState('idle'); emitError(e, my);
        }
      };
      return { start, stop: () => stopInternal(true) };
    }

    function createVoiceController(options = {}) {
      const getSessionId = options.getSessionId || (() => '')
      const getSpeech = options.getSpeech || (() => null)
      const getAutoSend = options.getAutoSend || (() => true)
      const getEpoch = options.getEpoch || (() => 0)
      const translateKey = options.translateKey || ((key) => key)
      const formatFailure = options.formatFailure || ((failure) => failure?.message || '')
      const onPhase = options.onPhase || (() => {})
      const onSeconds = options.onSeconds || (() => {})
      const onNotice = options.onNotice || (() => {})
      const setDraft = options.setDraft || (() => {})
      const submit = options.submit || (async () => false)
      const toWav = options.toWav || recordingToWav16k
      const encodeAudio = options.encodeAudio || bytesToBase64
      const mediaDevices = options.mediaDevices || (() => (typeof navigator !== 'undefined' ? navigator.mediaDevices : null))
      const getMediaRecorder = options.getMediaRecorder || (() => (typeof MediaRecorder !== 'undefined' ? MediaRecorder : null))
      const now = options.now || (() => Date.now())
      const maxRecordMs = options.maxRecordMs ?? 90000
      const createAbort = options.createAbortController || (() => new AbortController())
      const BlobCtor = options.Blob || Blob
      const timers = options.timers || {
        setTimeout: (fn, ms) => setTimeout(fn, ms),
        clearTimeout: (id) => clearTimeout(id),
        setInterval: (fn, ms) => setInterval(fn, ms),
        clearInterval: (id) => clearInterval(id),
      }

      let generation = 0
      let phase = 'idle'
      let current = null
      let disposed = false

      const safeCall = (fn, ...args) => {
        try { return fn(...args) } catch { return undefined }
      }

      function isCurrent(op) {
        return Boolean(op)
          && current === op
          && !op.cancelled
          && !disposed
          && op.generation === generation
          && !op.abort.signal.aborted
          && op.sessionId === getSessionId()
      }

      function clearTimers(op) {
        if (!op?.timers) return
        if (op.timers.tick !== undefined) {
          timers.clearInterval(op.timers.tick)
          op.timers.tick = undefined
        }
        if (op.timers.limit !== undefined) {
          timers.clearTimeout(op.timers.limit)
          op.timers.limit = undefined
        }
      }

      function releaseStream(op) {
        const stream = op?.stream
        if (!stream) return
        op.stream = null
        try {
          stream.getTracks().forEach((track) => {
            try { track.stop() } catch {}
          })
        } catch {}
      }

      function stopRecorder(op) {
        try {
          if (op?.recorder && op.recorder.state !== 'inactive') op.recorder.stop()
        } catch {}
      }

      function notifyFailure(op, error) {
        if (!isCurrent(op)) return
        const text = safeCall(formatFailure, error || {}) || ''
        safeCall(onNotice, { kind: 'error', text })
      }

      function settleIdle(op) {
        if (!op || current !== op) return
        const wasCancelled = op.cancelled
        clearTimers(op)
        releaseStream(op)
        if (!wasCancelled && !disposed) {
          phase = 'idle'
          safeCall(onPhase, 'idle')
        }
        current = null
        if (!disposed) safeCall(onSeconds, 0)
      }

      function cancel(reason = 'cancel') {
        const op = current
        generation += 1
        let had = false
        if (op && !op.cancelled) {
          had = true
          op.cancelled = true
          op.cancelReason = reason
          current = null
          clearTimers(op)
          stopRecorder(op)
          releaseStream(op)
          try { op.abort.abort(reason) } catch {}
        }
        if (phase !== 'idle') {
          phase = 'idle'
          if (!disposed) safeCall(onPhase, 'idle')
        }
        if (had && !disposed) safeCall(onSeconds, 0)
        return had
      }

      function dispose() {
        if (disposed) return
        disposed = true
        const op = current
        generation += 1
        if (op) {
          op.cancelled = true
          op.cancelReason = 'dispose'
          current = null
          clearTimers(op)
          stopRecorder(op)
          releaseStream(op)
          try { op.abort.abort('dispose') } catch {}
        }
        phase = 'idle'
      }

      function finish() {
        const op = current
        if (!op || op.phase !== 'recording') return false
        if (!isCurrent(op)) {
          settleIdle(op)
          return false
        }
        op.phase = 'transcribing'
        clearTimers(op)
        phase = 'transcribing'
        safeCall(onPhase, 'transcribing')
        stopRecorder(op)
        return true
      }

      async function start() {
        if (disposed) return
        if (current) {
          if (current.phase === 'recording' && phase === 'recording') finish()
          return
        }
        if (phase !== 'idle') return
        let speech = null
        try { speech = getSpeech() } catch { speech = null }
        if (!speech || typeof speech.transcribe !== 'function') {
          safeCall(onNotice, { kind: 'error', text: translateKey('noSpeech') })
          return
        }
        const devices = safeCall(mediaDevices)
        const Recorder = safeCall(getMediaRecorder)
        if (!devices || typeof devices.getUserMedia !== 'function' || typeof Recorder !== 'function') {
          safeCall(onNotice, { kind: 'error', text: '此窗口无法使用麦克风录音，请在 Harness 桌面端检查麦克风。' })
          return
        }
        const op = {
          sessionId: getSessionId(),
          epoch: (() => {
            const value = Number(safeCall(getEpoch))
            return Number.isFinite(value) ? value : 0
          })(),
          generation: ++generation,
          abort: createAbort(),
          cancelled: false,
          phase: 'starting',
          recorder: null,
          stream: null,
          chunks: [],
          timers: {},
        }
        current = op
        safeCall(onNotice, null)
        safeCall(onSeconds, 0)
        phase = 'starting'
        safeCall(onPhase, 'starting')

        let stream = null
        try {
          stream = await devices.getUserMedia({ audio: true })
        } catch {
          if (!isCurrent(op)) {
            settleIdle(op)
            return
          }
          settleIdle(op)
          safeCall(onNotice, { kind: 'error', text: translateKey('micDenied') })
          return
        }
        if (!isCurrent(op)) {
          try {
            stream?.getTracks?.().forEach((track) => {
              try { track.stop() } catch {}
            })
          } catch {}
          settleIdle(op)
          return
        }
        op.stream = stream
        let recorder = null
        try {
          recorder = new Recorder(stream)
        } catch (error) {
          notifyFailure(op, { message: error instanceof Error ? error.message : String(error) })
          settleIdle(op)
          return
        }
        op.recorder = recorder
        let resolveStopped
        let rejectStopped
        const stopped = new Promise((resolve, reject) => {
          resolveStopped = resolve
          rejectStopped = reject
        })
        recorder.ondataavailable = (event) => {
          if (event?.data && event.data.size) op.chunks.push(event.data)
        }
        recorder.onerror = () => rejectStopped({ voiceCode: 'failed', message: 'MediaRecorder error' })
        recorder.onstop = () => resolveStopped()
        try {
          recorder.start()
        } catch (error) {
          op.recorder = null
          notifyFailure(op, { message: error instanceof Error ? error.message : String(error) })
          settleIdle(op)
          return
        }
        if (!isCurrent(op)) {
          stopRecorder(op)
          settleIdle(op)
          return
        }
        op.phase = 'recording'
        phase = 'recording'
        safeCall(onPhase, 'recording')
        const startedAt = now()
        op.timers.tick = timers.setInterval(() => {
          if (!isCurrent(op)) return
          safeCall(onSeconds, Math.floor((now() - startedAt) / 1000))
        }, 250)
        op.timers.limit = timers.setTimeout(() => {
          if (!isCurrent(op)) return
          safeCall(onNotice, { kind: 'info', text: translateKey('voiceLimit') })
          finish()
        }, maxRecordMs)
        try {
          await stopped
        } catch (error) {
          clearTimers(op)
          releaseStream(op)
          notifyFailure(op, error)
          settleIdle(op)
          return
        }
        clearTimers(op)
        releaseStream(op)
        if (!isCurrent(op)) {
          stopRecorder(op)
          settleIdle(op)
          return
        }
        op.phase = 'transcribing'
        phase = 'transcribing'
        safeCall(onPhase, 'transcribing')
        try {
          const blob = new BlobCtor(op.chunks, { type: recorder.mimeType || 'audio/webm' })
          if (!blob.size) throw { voiceCode: 'invalid-audio', message: 'empty recording' }
          const wav = await toWav(blob)
          if (!isCurrent(op)) return
          const result = await speech.transcribe({
            audioBase64: encodeAudio(wav),
            language: 'auto',
          }, op.abort.signal)
          if (!isCurrent(op)) return
          if (result && result.ok === false) {
            const failure = result.error || {}
            throw {
              voiceCode: failure.details?.code || failure.code,
              message: failure.message || '',
            }
          }
          const value = result?.value ?? result
          const text = String(value?.text ?? '').trim()
          if (!text) {
            safeCall(onNotice, { kind: 'info', text: translateKey('voiceEmpty') })
            return
          }
          if (!isCurrent(op)) return
          setDraft(text)
          if (getAutoSend() !== false) {
            if (!isCurrent(op)) return
            await submit(text, {
              signal: op.abort.signal,
              sessionId: op.sessionId,
              epoch: op.epoch,
              isCurrent: () => isCurrent(op),
            })
          }
        } catch (error) {
          notifyFailure(op, error)
        } finally {
          settleIdle(op)
        }
      }

      return {
        start,
        finish,
        cancel,
        dispose,
        isBusy: () => Boolean(current) || phase !== 'idle',
        getPhase: () => phase,
        isDisposed: () => disposed,
      }
    }

    const plugin = {
      inject: ['slots', 'locale', 'remote'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'skydive: dictionaries')
        // The optional remote is mounted after the main client in some profiles.
        const speechStatus = createStore('语音未连接')
        let speechRemote = null
        ctx.inject(['remote.speech'], scope => {
          scope.effect(() => {
            const api = scope.remote.speech
            speechRemote = api
            let attached = true
            speechStatus.set('语音已连接')
            Promise.resolve().then(() => api.catalog()).then(result => {
              if (!attached) return
              const catalog = result?.value ?? result
              const provider = catalog?.providers?.find(p=>p.id === catalog.selection?.providerId)
              if (provider?.preparation?.phase === 'ready') speechStatus.set('语音服务就绪')
              else if (!provider || result?.ok === false) speechStatus.set('请配置语音输入')
              else speechStatus.set('请检查语音服务')
            }).catch(()=>{ if (attached) speechStatus.set('语音服务待检查') })
            return () => {
              attached = false
              if (speechRemote === api) { speechRemote = null; speechStatus.set('语音未连接') }
            }
          }, 'SkyDrive speech availability')
        })

        ctx.effect(() => {
          const tag = document.createElement('style')
          tag.setAttribute('data-dsh-skydive', '')
          tag.textContent = CSS
          document.head.appendChild(tag)
          return () => tag.remove()
        }, 'skydive: styles')

        const initialOpen = (() => {
          try { return window.localStorage.getItem(OPEN_KEY) === '1' } catch { return false }
        })()
        const uiStore = createStore({ open: initialOpen, expanded: false, focusTick: 0 })
        const draftStore = createStore('')
        const hotkeyStore = createStore(DEFAULT_HOTKEY)
        const activeStore = createStore(false)
        const dockMountedStore = createStore(0)
        const guideStore = createStore(null)
        let previousFocus = null
        let guideTimer = 0
        let activeVoice = null
        let activeSessionId = ''

        function writeOpen(open) {
          try { window.localStorage.setItem(OPEN_KEY, open ? '1' : '0') } catch {}
        }
        function showGuide(key = 'needSession', global = false) {
          const entry = { id: Date.now(), key, global }
          guideStore.set(entry)
          window.clearTimeout(guideTimer)
          guideTimer = window.setTimeout(() => {
            const current = guideStore.getSnapshot()
            if (current && current.id === entry.id) guideStore.set(null)
          }, 4200)
        }
        function showToast(key) {
          showGuide(key, true)
        }
        function openPanel() {
          if (dockMountedStore.getSnapshot() <= 0) {
            showGuide()
            return
          }
          try {
            previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
          } catch {
            previousFocus = null
          }
          uiStore.set((current) => ({ ...current, open: true, focusTick: current.focusTick + 1 }))
          writeOpen(true)
        }
        function hidePanel() {
          const cancelled = activeVoice?.cancel?.('hide') ?? false
          stopSpeaking()
          const taskRunning = activeStore.getSnapshot()
          uiStore.set((current) => ({ ...current, open: false }))
          writeOpen(false)
          if (taskRunning && cancelled) showToast('voiceCancelledTaskContinues')
          else if (taskRunning) showToast('taskContinues')
          else if (cancelled) showToast('voiceCancelled')
          const previous = previousFocus
          previousFocus = null
          if (previous) {
            window.setTimeout(() => {
              try { if (previous.isConnected) previous.focus({ preventScroll: true }) } catch {}
            }, 0)
          }
        }
        function togglePanel() {
          if (uiStore.getSnapshot().open && dockMountedStore.getSnapshot() > 0) hidePanel()
          else openPanel()
        }

        function useLocaleRevision() {
          return React.useSyncExternalStore(
            useCallback((fn) => ctx.locale.subscribe(fn), []),
            () => ctx.locale.getSnapshot().revision,
          )
        }

        function SidebarEntry(props) {
          useLocaleRevision()
          const active = useStore(activeStore)
          const hotkey = useStore(hotkeyStore)
          const ready = useStore(dockMountedStore) > 0
          const wide = props.wide !== false
          return h('button', {
            type: 'button',
            className: 'sdv-side-btn',
            'data-wide': String(wide),
            'data-active': String(active),
            'data-ready': String(ready),
            title: ready ? translate(ctx, 'openHint', { hotkey }) : translate(ctx, 'openNeedsSession'),
            'aria-label': ready ? translate(ctx, 'open') : translate(ctx, 'openNeedsSession'),
            onClick: openPanel,
          },
            h('span', { className: 'sdv-side-icon' },
              h(Icon, { name: 'brand', size: 21 }),
              h('span', { className: 'sdv-side-dot', 'data-on': String(active) }),
            ),
            wide && h('span', { className: 'sdv-side-label' }, translate(ctx, 'title')),
            wide && h('span', { className: 'sdv-side-key' }, hotkey),
          )
        }

        function GlobalGuide() {
          useLocaleRevision()
          const guide = useStore(guideStore)
          const mounted = useStore(dockMountedStore)
          if (!guide || (!guide.global && mounted > 0)) return null
          return h('div', { className: 'sdv-guide', role: 'status', 'aria-live': 'polite' },
            translate(ctx, guide.key || 'needSession'))
        }

        // This lives in the shell, not in the chat composer's lifecycle. Chat switches
        // must never change the destination of pending transcriptions or commands.
        function AssistantRoot() {
          const ui = useStore(uiStore)
          const [sessionId, setSession] = useState('')
          const [fault, setFault] = useState('')
          const [attempt, setAttempt] = useState(0)
          useEffect(() => {
            dockMountedStore.set(count => count+1)
            return () => dockMountedStore.set(count => Math.max(0,count-1))
          }, [])
          useEffect(() => {
            if (!ui.open || sessionId) return
            let cancelled = false
            setFault('')
            void (async ()=>{
              try {
                const response = await fetch('/skydive-api/channel', {
                  method: 'POST', credentials:'same-origin',
                  headers:{'content-type':'application/json'},body:'{}',
                })
                const result = await response.json()
                if (!response.ok || !result.ok || !result.sessionId) throw Error(result.error?.message || '无法连接专属会话')
                if (!cancelled) { activeSessionId = result.sessionId; setSession(result.sessionId) }
              } catch(error) { if (!cancelled) setFault(String(error.message || error)) }
            })()
            return () => { cancelled = true }
          }, [ui.open,sessionId,attempt])
          return h(React.Fragment,null,
            h(GlobalGuide),
            sessionId ? h(Dock,{sessionId}) : ui.open && h('div',{className:'sdv-guide',style:{pointerEvents:'auto'},role:'status'},
              fault ? '未发送 · '+fault : '正在打开 SkyDrive 专属对话…',
              fault && h('button',{type:'button',className:'sdv-linkbtn',onClick:()=>setAttempt(i=>i+1)},'重试'),
              h('button',{type:'button',className:'sdv-linkbtn',onClick:hidePanel},'关闭')))
        }

        function Dock({sessionId}) {
          useLocaleRevision()
          const ui = useStore(uiStore)
          const [host, setHost] = useState(null)
          const [connectionError, setConnectionError] = useState(null)
          const hostRef = useRef(null)
          const refreshSequence = useRef(0)
          const uiRef = useRef(ui)
          hostRef.current = host
          uiRef.current = ui

          const refresh = useCallback(async () => {
            const seq = ++refreshSequence.current
            try {
              const response = await fetch(`/skydive-api/state?sessionId=${encodeURIComponent(sessionId)}`, {
                method: 'GET', credentials: 'same-origin', cache: 'no-store',
              })
              let data = null
              try { data = await response.json() } catch {}
              if (!response.ok || !data?.ok) {
                const error = new Error(data?.error?.message || `HTTP ${response.status}`)
                error.code = data?.error?.code
                throw error
              }
              if (seq !== refreshSequence.current || activeSessionId !== sessionId) return null
              setHost(data)
              hostRef.current = data
              setConnectionError(null)
              if (data.settings?.hotkey) hotkeyStore.set(data.settings.hotkey)
              activeStore.set(Boolean(data.state?.active))
              return data
            } catch (error) {
              if (seq === refreshSequence.current && activeSessionId === sessionId) setConnectionError(error)
              return null
            }
          }, [sessionId])

          useEffect(() => {
            let cancelled = false
            let timer = 0
            setHost(null)
            hostRef.current = null
            setConnectionError(null)
            draftStore.set('')
            hotkeyStore.set(DEFAULT_HOTKEY)
            activeStore.set(false)
            const loop = async () => {
              await refresh()
              if (cancelled) return
              const current = hostRef.current
              const desktopOn = Boolean(current?.desktop?.enabled)
              const delay = desktopOn ? 180 : (uiRef.current.open ? (current?.state?.active ? 480 : 850) : 1800)
              timer = window.setTimeout(loop, delay)
            }
            void loop()
            return () => {
              cancelled = true
              window.clearTimeout(timer)
              activeStore.set(false)
            }
          }, [sessionId, refresh])

          if (!ui.open) return null
          return h(Overlay, {
            key: sessionId,
            sessionId,
            host,
            connectionError,
            refresh,
          })
        }

        function Overlay(props) {
          const speechLabel = useStore(speechStatus)
          const { sessionId, host, connectionError, refresh } = props
          const attachTried = useRef(false)
          useEffect(() => {
            if (!host || host.sessionLive || attachTried.current || host.state?.sessionId !== sessionId) return
            attachTried.current = true
            void fetch('/skydive-api/attach', {
              method:'POST', credentials:'same-origin', headers:{'content-type':'application/json'},
              body: JSON.stringify({sessionId})
            }).then(async r => {
              if (!r.ok) throw Error((await r.json())?.error?.message || '请重新打开 SkyDrive。')
              if (aliveRef.current) await refresh()
            }).catch(e => { if (aliveRef.current) setNotice({kind:'error', text:e.message}) })
          }, [sessionId, host?.sessionLive, refresh])
          const ui = useStore(uiStore)
          const draft = useStore(draftStore)
          const [sending, setSending] = useState(false)
          const [stopBusy, setStopBusy] = useState(false)
          const [notice, setNotice] = useState(null)
          const [position, setPosition] = useState(readSavedPosition)
          const [dragging, setDragging] = useState(false)
          const [voicePhase, setVoicePhase] = useState('idle')
          const [voiceSeconds, setVoiceSeconds] = useState(0)
          const [desktopBusy, setDesktopBusy] = useState(false)
          const [settingsDraft, setSettingsDraft] = useState(null)
          const [settingsSaving, setSettingsSaving] = useState(false)
          const [settingsMsg, setSettingsMsg] = useState('')
          const rootRef = useRef(null)
          const inputRef = useRef(null)
          const dragRef = useRef(null)
          const voiceRef = useRef(null)
          const handsRef = useRef(null)
          const [handsState, setHandsState] = useState('idle')
          const listening = handsState !== 'idle'
          const endHands = () => {
            handsRef.current?.stop()
            handsRef.current = null
            if (aliveRef.current) setHandsState('idle')
          }
          const submitRef = useRef(null)
          const aliveRef = useRef(true)
          const sessionIdRef = useRef(sessionId)
          const autoSendRef = useRef(true)
          const desktopBusyRef = useRef(false)
          const desktopOnRef = useRef(false)
          const desktopDisableSentRef = useRef(false)
          const desktopReleasePendingRef = useRef(false)
          const desktopEpochRef = useRef(0)
          const desktopSeqRef = useRef(null)
          const desktopEventSessionRef = useRef(sessionId)
          const statusTextRef = useRef('')
          const statusSessionRef = useRef('')
          const statusRequestRef = useRef(0)
          const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '')
          sessionIdRef.current = sessionId

          const st = host?.state
          const desktopOn = Boolean(host?.desktop?.enabled)
          const desktopPoint = host?.desktop?.point || null
          const desktopTargetName = desktopPoint
            ? (desktopPoint.role === 'Area' ? '已指向 DSH 区域' : desktopPoint.name || desktopPoint.app || translate(ctx, 'desktopNoTarget'))
            : (desktopOn ? 'Ctrl+Shift+F8 指向' : speechLabel)
          const desktopTargetTitle = desktopPoint
            ? [desktopPoint.app, desktopPoint.name, desktopPoint.role].filter(Boolean).join(' · ')
            : translate(ctx, 'desktopNoTarget')
          const desktopEpochValue = Number(host?.desktop?.epoch)
          desktopEpochRef.current = Number.isFinite(desktopEpochValue) ? desktopEpochValue : 0
          const active = Boolean(st?.active)
          const stopping = stopBusy || st?.phase === 'stopping'
          const phase = stopping ? 'stopping' : (st?.phase || 'idle')
          const pending = Array.isArray(st?.pending) ? st.pending : []
          const waiting = active && pending.length > 0 && !stopping
          const sessionBusy = Boolean(host?.sessionBusy) && !active
          const pillPhase = waiting ? 'waiting' : sessionBusy ? 'busy' : phase
          const elapsed = Number(st?.elapsedMs) || 0
          const showTimer = Boolean(st && st.phase !== 'idle')
          const replyText = active ? (st?.liveText || '') : (st?.reply || '')
          const errorText = !active ? (st?.errorText || '') : ''
          const activity = active ? activityText(ctx, st?.activity) : ''
          const pendingMessage = waiting
            ? translate(ctx, pending[0]?.kind === 'approval'
              ? 'pendingApproval'
              : pending[0]?.kind === 'question'
                ? 'pendingQuestion'
                : 'pendingGeneric')
            : ''
          const expanded = Boolean(ui.expanded)
          const settingsOpen = settingsDraft !== null
          const voiceBusy = voicePhase !== 'idle'
          const currentSettings = host?.settings || {
            customInstructions: '', actionSpeed: 'balanced', hotkey: DEFAULT_HOTKEY,
            autoSendVoice: true, showHints: true,
          }
          autoSendRef.current = currentSettings.autoSendVoice !== false
          const buildVoiceController = () => createVoiceController({
            getSessionId: () => activeSessionId,
            getSpeech: () => {
              return speechRemote
            },
            getAutoSend: () => autoSendRef.current,
            getEpoch: () => desktopEpochRef.current,
            translateKey: (key) => translate(ctx, key),
            formatFailure: (failure) => voiceFailure(ctx, failure),
            setDraft: (text) => {
              if (!aliveRef.current || activeSessionId !== sessionId || sessionIdRef.current !== sessionId) return
              draftStore.set(text)
            },
            submit: (text, meta) => (submitRef.current ? submitRef.current(text, meta) : Promise.resolve(false)),
            onPhase: (next) => { if (aliveRef.current) setVoicePhase(next) },
            onSeconds: (value) => { if (aliveRef.current) setVoiceSeconds(value) },
            onNotice: (next) => { if (aliveRef.current) setNotice(next) },
            toWav: (blob) => recordingToWav16k(blob),
            encodeAudio: (wav) => bytesToBase64(wav),
            mediaDevices: () => (typeof navigator !== 'undefined' ? navigator.mediaDevices : null),
            getMediaRecorder: () => (typeof MediaRecorder !== 'undefined' ? MediaRecorder : null),
            timers: {
              setTimeout: (fn, ms) => window.setTimeout(fn, ms),
              clearTimeout: (id) => window.clearTimeout(id),
              setInterval: (fn, ms) => window.setInterval(fn, ms),
              clearInterval: (id) => window.clearInterval(id),
            },
          })
          if (!voiceRef.current) voiceRef.current = buildVoiceController()

          const releaseDesktop = useCallback(() => {
            stopSpeaking()
            if (!desktopOnRef.current || desktopDisableSentRef.current) return
            if (desktopBusyRef.current) {
              desktopReleasePendingRef.current = true
              return
            }
            desktopDisableSentRef.current = true
            desktopOnRef.current = false
            statusRequestRef.current++
            const requestSessionId = sessionId
            fetch('/skydive-api/desktop', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ sessionId: requestSessionId, enabled: false }),
            }).then(async (response) => {
              let data = null
              try { data = await response.json() } catch {}
              if (activeSessionId !== requestSessionId || sessionIdRef.current !== requestSessionId) return
              if (!response.ok || (data && data.ok === false)) {
                const error = new Error(data?.error?.message || `HTTP ${response.status}`)
                error.code = data?.error?.code
                throw error
              }
              desktopOnRef.current = false
              if (aliveRef.current) await refresh()
            }).catch((error) => {
              desktopDisableSentRef.current = false
              desktopOnRef.current = true
              if (activeSessionId === requestSessionId && sessionIdRef.current === requestSessionId && aliveRef.current) {
                setNotice({
                  kind: 'error',
                  text: translate(ctx, 'desktopError', { message: error?.message || translate(ctx, 'errorGeneric') }),
                })
              }
            })
          }, [sessionId])

          useEffect(() => {
            if (host?.desktop && !desktopBusyRef.current) {
              desktopOnRef.current = Boolean(host.desktop.enabled)
              if (!host.desktop.enabled) desktopDisableSentRef.current = false
            }
          }, [host?.desktop?.enabled])

          useEffect(() => {
            const timer = window.setTimeout(() => {
              const el = inputRef.current
              if (el) {
                el.focus({ preventScroll: true })
                const end = el.value.length
                try { el.setSelectionRange(end, end) } catch {}
              }
            }, 30)
            return () => window.clearTimeout(timer)
          }, [ui.open, ui.focusTick])

          useEffect(() => {
            if (connectionError) setNotice({ kind: 'connection', text: translate(ctx, 'errorNetwork') })
            else setNotice((old) => (old?.kind === 'connection' ? null : old))
          }, [connectionError])

          useEffect(() => {
            aliveRef.current = true
            if (!voiceRef.current || voiceRef.current.isDisposed?.()) {
              voiceRef.current = buildVoiceController()
            }
            activeVoice = voiceRef.current
            return () => {
              aliveRef.current = false
              endHands()
              stopSpeaking()
              releaseDesktop()
              if (activeVoice === voiceRef.current) activeVoice = null
              voiceRef.current?.dispose?.()
            }
          }, [])

          const collapsePanel = useCallback(() => {
            endHands()
            const cancelled = voiceRef.current?.cancel?.('collapse') ?? false
            stopSpeaking()
            releaseDesktop()
            setSettingsDraft(null)
            setSettingsMsg('')
            const taskRunning = active || stopping
            if (cancelled && taskRunning) setNotice({ kind: 'info', text: translate(ctx, 'voiceCancelledTaskContinues') })
            else if (cancelled) setNotice({ kind: 'info', text: translate(ctx, 'voiceCancelled') })
            else if (taskRunning) setNotice({ kind: 'info', text: translate(ctx, 'taskContinues') })
            uiStore.set((current) => ({ ...current, expanded: false, focusTick: current.focusTick + 1 }))
          }, [active, stopping, releaseDesktop])

          const updateSetting = useCallback((key, value) => {
            setSettingsDraft((current) => (current ? { ...current, [key]: value } : current))
            setSettingsMsg('')
          }, [])

          const toggleSettings = useCallback(() => {
            if (settingsDraft) {
              setSettingsDraft(null)
              setSettingsMsg('')
              return
            }
            setNotice(null)
            setSettingsDraft({ ...currentSettings })
            setSettingsMsg('')
            uiStore.set((current) => ({ ...current, expanded: true, focusTick: current.focusTick }))
          }, [settingsDraft, currentSettings])

          const saveSettings = useCallback(async () => {
            if (!settingsDraft || settingsSaving) return
            setSettingsSaving(true)
            setSettingsMsg('')
            try {
              const response = await fetch('/skydive-api/settings', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(settingsDraft),
              })
              let data = null
              try { data = await response.json() } catch {}
              if (!response.ok || !data?.ok) {
                const error = new Error(data?.error?.message || `HTTP ${response.status}`)
                error.code = data?.error?.code
                throw error
              }
              setSettingsDraft({ ...data.settings })
              setSettingsMsg(translate(ctx, 'savedNote'))
              setNotice({ kind: 'success', text: translate(ctx, 'savedNote') })
              await refresh()
            } catch (error) {
              setSettingsMsg(messageForError(ctx, error))
            } finally {
              setSettingsSaving(false)
            }
          }, [settingsDraft, settingsSaving, refresh])

          const finishDrag = useCallback(() => {
            const drag = dragRef.current
            if (!drag) return
            dragRef.current = null
            setDragging(false)
            if (Number.isFinite(drag.lastX)) {
              const centers = [8, (window.innerWidth - drag.width) / 2, window.innerWidth - drag.width - 8]
              let best = centers[0]
              for (const value of centers) if (Math.abs(value - drag.lastX) < Math.abs(best - drag.lastX)) best = value
              const snapped = {
                x: Math.round(clamp(best, 8, window.innerWidth - drag.width - 8)),
                y: Math.round(drag.lastY),
              }
              setPosition(snapped)
              try { window.localStorage.setItem(POS_KEY, JSON.stringify(snapped)) } catch {}
            }
          }, [])

          useEffect(() => {
            if (!dragging) return undefined
            const onMove = (event) => {
              const drag = dragRef.current
              if (!drag || drag.pointerId !== event.pointerId) return
              if (event.pointerType === 'mouse' && event.buttons === 0) {
                finishDrag()
                return
              }
              const x = clamp(drag.left + event.clientX - drag.startX, 8, window.innerWidth - drag.width - 8)
              const y = clamp(drag.top + event.clientY - drag.startY, 8, window.innerHeight - Math.min(drag.height, 72) - 8)
              drag.lastX = x
              drag.lastY = y
              setPosition({ x: Math.round(x), y: Math.round(y) })
            }
            const onUp = (event) => {
              const drag = dragRef.current
              if (!drag || (event.pointerId !== undefined && drag.pointerId !== event.pointerId)) return
              finishDrag()
            }
            window.addEventListener('pointermove', onMove, true)
            window.addEventListener('pointerup', onUp, true)
            window.addEventListener('pointercancel', onUp, true)
            window.addEventListener('blur', onUp, true)
            return () => {
              window.removeEventListener('pointermove', onMove, true)
              window.removeEventListener('pointerup', onUp, true)
              window.removeEventListener('pointercancel', onUp, true)
              window.removeEventListener('blur', onUp, true)
            }
          }, [dragging, finishDrag])

          const setDraft = (value) => draftStore.set(value)
          const submit = useCallback(async (raw, options = {}) => {
            const text = String(raw ?? draftStore.getSnapshot()).trim()
            if (!text || sending) return false
            const signal = options?.signal
            const stillValid = () => activeSessionId === sessionId
              && (!options?.isCurrent || options.isCurrent())
              && !(signal && signal.aborted)
            if (!stillValid()) return false
            setSending(true)
            setNotice(null)
            try {
              const epochValue = Number(options?.epoch)
              const epoch = Number.isFinite(epochValue) ? epochValue : desktopEpochRef.current
              const request = {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ sessionId, text, epoch }),
              }
              if (signal) request.signal = signal
              const response = await fetch('/skydive-api/command', request)
              let data = null
              try { data = await response.json() } catch {}
              if (!stillValid()) return false
              if (!response.ok || !data?.ok) {
                const error = new Error(data?.error?.message || `HTTP ${response.status}`)
                error.code = data?.error?.code
                throw error
              }
              if (!stillValid()) return false
              draftStore.set('')
              if (aliveRef.current) {
                setNotice(data?.mode === 'steer' ? { kind: 'success', text: translate(ctx, 'steerSent') } : null)
              }
              await refresh()
              return true
            } catch (error) {
              if (!stillValid() || error?.name === 'AbortError') return false
              if (error instanceof TypeError) {
                if (aliveRef.current) setNotice({ kind: 'error', text: translate(ctx, 'errorNetwork') })
              } else if (aliveRef.current) {
                setNotice({ kind: 'error', text: messageForError(ctx, error) })
              }
              return false
            } finally {
              if (aliveRef.current) setSending(false)
            }
          }, [sessionId, sending, refresh])
          submitRef.current = submit

          const stop = useCallback(async () => {
            endHands()
            voiceRef.current?.cancel?.('stop')
            stopSpeaking()
            if (stopBusy) return
            setStopBusy(true)
            try {
              const response = await fetch('/skydive-api/stop', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ sessionId }),
              })
              let data = null
              try { data = await response.json() } catch {}
              if (!response.ok || (data && data.ok === false)) {
                const error = new Error(data?.error?.message || `HTTP ${response.status}`)
                error.code = data?.error?.code
                throw error
              }
              if (activeSessionId !== sessionId) return
              await refresh()
            } catch (error) {
              if (activeSessionId === sessionId && aliveRef.current) {
                setNotice({ kind: 'error', text: messageForError(ctx, error) })
              }
            } finally {
              if (aliveRef.current) setStopBusy(false)
            }
          }, [sessionId, stopBusy, refresh])

          const cancelVoice = useCallback(() => {
            stopSpeaking()
            const cancelled = voiceRef.current?.cancel?.('cancel') ?? false
            if (cancelled) setNotice({ kind: 'info', text: translate(ctx, 'voiceCancelled') })
            return cancelled
          }, [])

          const startVoice = () => {
            if (handsRef.current) { endHands(); return }
            stopSpeaking()
            if (voicePhase === 'recording') {
              voiceRef.current?.finish?.()
              return
            }
            if (voicePhase === 'starting' || voicePhase === 'transcribing') {
              cancelVoice()
              return
            }
            if (voicePhase !== 'idle') return
            void voiceRef.current?.start?.()
          }

          const toggleDesktop = useCallback(() => {
            if (desktopBusyRef.current) return
            if (activeSessionId !== sessionId || sessionIdRef.current !== sessionId) return
            const previous = desktopOnRef.current
            const target = !previous
            desktopOnRef.current = target
            if (target) {
              desktopDisableSentRef.current = false
              statusTextRef.current = ''
              statusSessionRef.current = ''
            } else {
              stopSpeaking()
            }
            desktopBusyRef.current = true
            setDesktopBusy(true)
            const run = async () => {
              try {
                const response = await fetch('/skydive-api/desktop', {
                  method: 'POST',
                  credentials: 'same-origin',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ sessionId, enabled: target }),
                })
                let data = null
                try { data = await response.json() } catch {}
                if (activeSessionId !== sessionId || sessionIdRef.current !== sessionId) return
                if (!response.ok || (data && data.ok === false)) {
                  const error = new Error(data?.error?.message || `HTTP ${response.status}`)
                  error.code = data?.error?.code
                  throw error
                }
                if (aliveRef.current) await refresh()
              } catch (error) {
                desktopOnRef.current = previous
                if (activeSessionId === sessionId && sessionIdRef.current === sessionId && aliveRef.current) {
                  setNotice({
                    kind: 'error',
                    text: translate(ctx, 'desktopError', { message: error?.message || translate(ctx, 'errorGeneric') }),
                  })
                }
              } finally {
                desktopBusyRef.current = false
                if (aliveRef.current) setDesktopBusy(false)
                if (desktopReleasePendingRef.current) {
                  desktopReleasePendingRef.current = false
                  releaseDesktop()
                }
              }
            }
            void run()
          }, [sessionId, refresh, releaseDesktop])

          const readAloud = useCallback(() => {
            if (handsRef.current) endHands()
            const synth = typeof window !== 'undefined' ? window.speechSynthesis : null
            if (synth && synth.speaking && typeof synth.cancel === 'function') {
              synth.cancel()
              return
            }
            const text = String(replyText || host?.desktop?.message || desktopTargetName || '').trim()
            if (!text) {
              setNotice({ kind: 'info', text: translate(ctx, 'desktopEmpty') })
              return
            }
            const result = speakLocalChinese(text)
            if (result !== 'ok') {
              setNotice({ kind: 'error', text: translate(ctx, 'desktopNoVoice') })
            }
          }, [replyText, host?.desktop?.message, desktopTargetName])

          const postDesktopStatus = useCallback((text) => {
            const value = String(text || '').trim()
            if (!value || !desktopOnRef.current) return
            if (activeSessionId !== sessionId || sessionIdRef.current !== sessionId) return
            if (statusSessionRef.current === sessionId && statusTextRef.current === value) return
            statusSessionRef.current = sessionId
            statusTextRef.current = value
            const requestId = ++statusRequestRef.current
            fetch('/skydive-api/desktop-status', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ sessionId, text: value }),
            }).then(async (response) => {
              let data = null
              try { data = await response.json() } catch {}
              if (requestId !== statusRequestRef.current) return
              if (activeSessionId !== sessionId || sessionIdRef.current !== sessionId) return
              if (!response.ok || (data && data.ok === false)) {
                const error = new Error(data?.error?.message || `HTTP ${response.status}`)
                error.code = data?.error?.code
                throw error
              }
            }).catch((error) => {
              if (requestId !== statusRequestRef.current) return
              if (activeSessionId !== sessionId || sessionIdRef.current !== sessionId) return
              if (aliveRef.current) {
                setNotice({
                  kind: 'error',
                  text: translate(ctx, 'desktopError', { message: error?.message || translate(ctx, 'errorGeneric') }),
                })
              }
            })
          }, [sessionId])

          const handsLabel = ({starting:'请求麦克风',listening:'免提聆听中',speaking:'正在收音',transcribing:'语音转写中'})[handsState]
          const currentDesktopStatus = handsLabel || desktopStatusText(ctx, voicePhase, pillPhase)
          const toggleHands = () => {
            if (handsRef.current) { endHands(); return }
            if (!host?.sessionLive || connectionError || voiceRef.current?.isBusy()) return
            stopSpeaking()
            let speech
            speech = speechRemote
            if (!speech?.transcribe) {
              setNotice({kind:'error',text:translate(ctx,'noSpeech')})
              return
            }
            setNotice(null)
            const epoch = desktopEpochRef.current
            const engine = createHandsFree({
              onState: next => {
                if (handsRef.current !== engine) return
                if (next === 'idle') handsRef.current = null
                if (aliveRef.current) setHandsState(next)
              },
              onError: e => {
                if (aliveRef.current) setNotice({kind:'error',text: String(e?.message || '无法开始语音输入')})
              },
              onSegment: async (blob,signal) => {
                const valid = () => handsRef.current === engine && !signal.aborted &&
                  activeSessionId === sessionId && aliveRef.current && epoch === desktopEpochRef.current
                if (!valid()) return false
                const wav = await recordingToWav16k(blob)
                if (!valid()) return false
                const r = await speech.transcribe({audioBase64:bytesToBase64(wav),language:'auto'},signal)
                if (!valid()) return false
                if (r?.ok === false) throw Error(r.error?.message || '转写未完成，请检查语音输入服务')
                const text = String((r?.value ?? r)?.text || '').trim()
                if (!text) return true
                if (/^(停|停下|停一下|先别点|停止|暂停|停止操作|别动|取消任务|等一下|stop|cancel)$/i.test(text.replace(/[\s\p{P}]/gu,''))) {
                  await stop()
                  return false
                }
                draftStore.set(text)
                if (!autoSendRef.current) {
                  setNotice({kind:'info',text:'已暂停免提，请确认转写内容后发送。'})
                  return false
                }
                return submitRef.current?.(text,{epoch, signal, isCurrent:valid})
              }
            })
            handsRef.current = engine
            void engine.start()
          }
          useEffect(() => {
            if (connectionError) { endHands(); voiceRef.current?.cancel?.('connection') }
          }, [connectionError])

          useEffect(() => {
            if (!desktopOn) return
            postDesktopStatus(currentDesktopStatus)
          }, [desktopOn, currentDesktopStatus, postDesktopStatus])

          useEffect(() => {
            const desktop = host?.desktop
            if (!desktop) {
              desktopSeqRef.current = null
              return
            }
            if (desktopEventSessionRef.current !== sessionId) {
              desktopEventSessionRef.current = sessionId
              desktopSeqRef.current = null
            }
            const seqValue = Number(desktop.seq)
            const seq = Number.isFinite(seqValue) ? seqValue : 0
            if (desktopSeqRef.current === null) {
              desktopSeqRef.current = seq
              return
            }
            if (seq <= desktopSeqRef.current) return
            desktopSeqRef.current = seq
            if (!ui.open) return
            if (desktop.event === 'voice') {
              startVoice()
            } else if (desktop.event === 'stop' || desktop.event === 'close') {
              endHands()
              voiceRef.current?.cancel?.(desktop.event)
              stopSpeaking()
            } else if (desktop.event === 'error') {
              setNotice({
                kind: 'error',
                text: desktop.message
                  ? translate(ctx, 'desktopError', { message: desktop.message })
                  : translate(ctx, 'errorGeneric'),
              })
            } else if (desktop.event === 'ready') {
              statusTextRef.current = ''
              postDesktopStatus(currentDesktopStatus)
            }
          }, [host?.desktop, ui.open, sessionId, voicePhase, pillPhase, currentDesktopStatus, postDesktopStatus])

          const onKeyDown = (event) => {
            if (event.repeat) return
            if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              if (handsRef.current) { endHands(); return }
              if (voiceRef.current?.isBusy?.()) {
                cancelVoice()
                return
              }
              if (settingsOpen) {
                setSettingsDraft(null)
                setSettingsMsg('')
              } else if (expanded) collapsePanel()
              else hidePanel()
              return
            }
            if (event.key === 'Enter' && !event.shiftKey) {
              if (event.nativeEvent?.isComposing || event.keyCode === 229) return
              if (voicePhase !== 'idle' || sending || stopping) return
              event.preventDefault()
              void submit(draft)
            }
          }

          const onPointerDown = (event) => {
            if (event.button !== 0) return
            const rect = rootRef.current?.getBoundingClientRect()
            if (!rect) return
            event.preventDefault()
            event.stopPropagation()
            dragRef.current = {
              pointerId: event.pointerId,
              startX: event.clientX, startY: event.clientY,
              left: rect.left, top: rect.top, width: rect.width, height: rect.height,
            }
            try { event.currentTarget.setPointerCapture(event.pointerId) } catch {}
            setDragging(true)
          }

          const placeholder = voicePhase === 'recording'
            ? translate(ctx, 'micRecording')
            : voicePhase === 'starting'
              ? translate(ctx, 'micStarting')
              : voicePhase === 'transcribing'
                ? translate(ctx, 'micTranscribing')
                : stopping
                  ? translate(ctx, 'placeholderStopping')
                  : active
                    ? translate(ctx, waiting ? 'placeholderWaiting' : 'placeholderActive')
                    : sessionBusy
                      ? translate(ctx, 'placeholderBusy')
                      : translate(ctx, 'placeholderIdle')
          const statusLabel = translate(ctx, 'status' + pillPhase.charAt(0).toUpperCase() + pillPhase.slice(1))
          const canSubmit = Boolean(draft.trim()) && !sending && !stopping && !sessionBusy && voicePhase === 'idle'
          const fixedStyle = position
            ? { left: `${position.x}px`, top: `${position.y}px` }
            : { left: '50%', top: '18px', transform: 'translateX(-50%)' }

          const fieldProps = {
            ref: inputRef,
            className: 'sdv-field',
            value: draft,
            placeholder,
            'aria-label': translate(ctx, 'inputLabel'),
            autoComplete: 'off', spellCheck: false,
            readOnly: voicePhase !== 'idle',
            onChange: (event) => { setDraft(event.target.value); if (notice) setNotice(null) },
            onKeyDown,
          }

          const micBusy = voicePhase === 'starting' || voicePhase === 'transcribing'
          const micLabel = translate(ctx, voicePhase === 'recording'
            ? 'micStop'
            : micBusy
              ? 'micCancel'
              : 'micStart')
          const micNode = h('button', {
            type: 'button', className: 'sdv-mic',
            'data-recording': String(voicePhase === 'recording'),
            'aria-label': micLabel, title: micLabel,
            onClick: startVoice,
          }, micBusy
            ? h(Icon, { name: 'spinner', size: 17, className: 'sdv-spin' })
            : h(Icon, { name: 'mic', size: 17 }))

          const settingsPanel = settingsOpen ? h(SettingsPanel, {
            form: settingsDraft,
            onChange: updateSetting,
            onSave: saveSettings,
            saving: settingsSaving,
            message: settingsMsg,
            idBase: uid,
            onClose: () => { setSettingsDraft(null); setSettingsMsg('') },
          }) : null

          const exampleTexts = [translate(ctx, 'example1'), translate(ctx, 'example2')]
          const examplesNode = !active ? h('div', { className: 'sdv-examples' },
            h('span', { className: 'sdv-examples-label' }, translate(ctx, 'exampleLabel')),
            ...exampleTexts.map((text, index) => h('button', {
              key: `example-${index}`, type: 'button', className: 'sdv-chip',
              onClick: () => {
                setDraft(text)
                setNotice(null)
                inputRef.current?.focus()
              },
            }, text)),
          ) : null
          const tipsNode = currentSettings.showHints && !active ? h('div', { className: 'sdv-tips' },
            h('div', { className: 'sdv-tips-title' }, translate(ctx, 'tipsTitle')),
            h('ul', { className: 'sdv-tips-list' },
              ...[translate(ctx, 'tip1'), translate(ctx, 'tip2'), translate(ctx, 'tip3')].map((text, index) => h('li', { key: `tip-${index}` },
                h('span', { className: 'sdv-tip-mark', 'aria-hidden': true }, index + 1),
                h('span', null, text),
              )),
            ),
          ) : null
          const capabilityWarning = host?.capabilities && host.capabilities.computerUse === false
            ? h('div', { className: 'sdv-warning', role: 'status' },
              h(Icon, { name: 'shield', size: 15 }),
              h('span', null, translate(ctx, 'capabilityMissing')),
            )
            : null
          const extraNode = expanded ? h('div', { className: 'sdv-extra' },
            settingsOpen ? settingsPanel : h(React.Fragment, null,
              h('div', { className: 'sdv-extra-tools' },
                h('button', { type: 'button', className: 'sdv-textbtn', onClick: toggleSettings },
                  h(Icon, { name: 'gear', size: 15 }),
                  h('span', null, translate(ctx, 'settings')),
                ),
                h('button', {
                  type: 'button', className: 'sdv-textbtn',
                  onClick: () => {
                    setPosition(null)
                    try { window.localStorage.removeItem(POS_KEY) } catch {}
                    inputRef.current?.focus()
                  },
                }, translate(ctx, 'resetPosition')),
                h('span', { className: 'sdv-keycap' }, currentSettings.hotkey),
              ),
              capabilityWarning,
              h('div', { className: 'sdv-privacy-line' },
                h(Icon, { name: 'shield', size: 15 }),
                h('span', null, translate(ctx, 'privacyBrief')),
              ),
              tipsNode,
              examplesNode,
            ),
          ) : null

          return h('section', {
            ref: rootRef,
            className: 'sdv-root',
            style: fixedStyle,
            role: 'region',
            'aria-label': 'SkyDrive',
            'data-expanded': String(expanded),
            'data-dragging': String(dragging),
            onKeyDown: (event) => {
              if (event.key === 'Escape' && event.target !== inputRef.current) {
                event.preventDefault()
                event.stopPropagation()
                if (voiceRef.current?.isBusy?.()) {
                  cancelVoice()
                  return
                }
                if (settingsOpen) {
                  setSettingsDraft(null)
                  setSettingsMsg('')
                } else if (expanded) collapsePanel()
                else hidePanel()
              }
            },
          },
            h('div', { className: 'sdv-top' },
              h('div', { className: 'sdv-drag' },
                h('div', {
                  className: 'sdv-brand-icon', title: translate(ctx, 'dragHint'),
                  onPointerDown,
                }, h(Icon, { name: 'brand', size: 25 })),
                h('div', { className: 'sdv-brand-copy' },
                  h('span', { className: 'sdv-brand-name' }, translate(ctx, 'title')),
                  h('span', { className: 'sdv-brand-sub' }, translate(ctx, 'subtitle')),
                ),
                h('span', { className: 'sdv-pill', 'data-phase': pillPhase, role: 'status', 'aria-live': 'polite' },
                  h('span', { className: 'sdv-pill-dot' }),
                  h('span', null, statusLabel),
                ),
              ),
              showTimer && h('span', { className: 'sdv-time', title: statusLabel }, formatElapsed(elapsed)),
              h('button', {
                type: 'button', className: 'sdv-iconbtn',
                'aria-label': translate(ctx, expanded ? 'collapse' : 'expand'),
                'aria-expanded': expanded,
                title: translate(ctx, expanded ? 'collapse' : 'expand'),
                onClick: () => {
                  if (expanded) collapsePanel()
                  else uiStore.set((current) => ({ ...current, expanded: true, focusTick: current.focusTick + 1 }))
                },
              }, h(Icon, { name: expanded ? 'chevronUp' : 'chevronDown', size: 17 })),
              h('button', {
                type: 'button', className: 'sdv-iconbtn', 'aria-label': translate(ctx, 'close'), title: translate(ctx, 'close'),
                onClick: hidePanel,
              }, h(Icon, { name: 'x', size: 17 })),
            ),
            h('div', { className: 'sdv-compose' },
              h('div', { className: 'sdv-fieldwrap' },
                micNode,
                expanded
                  ? h('textarea', { ...fieldProps, rows: 3 })
                  : h('input', { ...fieldProps, type: 'text', enterKeyHint: 'send' }),
                voicePhase === 'recording' && h('span', { className: 'sdv-voice-time' }, formatElapsed(voiceSeconds * 1000)),
                voiceBusy && h('button', {
                  type: 'button', className: 'sdv-voice-cancel',
                  'aria-label': translate(ctx, 'micCancel'), title: translate(ctx, 'micCancel'),
                  onClick: (event) => { event.preventDefault(); cancelVoice() },
                }, h(Icon, { name: 'x', size: 13 })),
              ),
              (active || stopping) && h('button', {
                type: 'button', className: 'sdv-stop', disabled: stopping,
                'aria-label': translate(ctx, 'stopAria'), title: translate(ctx, stopping ? 'stopping' : 'stopAria'),
                onClick: stop,
              }, h(Icon, { name: 'stop', size: 14 }), h('span', null, translate(ctx, stopping ? 'stopping' : 'stop'))),
              h('button', {
                type: 'button', className: 'sdv-send',
                'aria-label': translate(ctx, active ? 'steer' : 'send'),
                title: translate(ctx, active ? 'steer' : 'send'),
                disabled: !canSubmit || voiceBusy,
                onClick: () => { void submit(draft) },
              }, sending ? h(Icon, { name: 'spinner', size: 17, className: 'sdv-spin' }) : h(Icon, { name: 'arrowUp', size: 18 })),
            ),
            h('div', { className: 'sdv-desktop-row', title: translate(ctx, 'desktopHint') },
              h('button', {
                type: 'button', role: 'switch', className: 'sdv-desktop-toggle',
                'aria-checked': desktopOn, 'aria-label': translate(ctx, 'desktopToggle'),
                'data-on': String(desktopOn), disabled: desktopBusy,
                title: translate(ctx, 'desktopHint'),
                onClick: toggleDesktop,
              }, translate(ctx, 'desktopToggle')),
              h('span', { className: 'sdv-desktop-target', title: desktopTargetTitle }, desktopTargetName),
              h('button', {
                type:'button', className:'sdv-desktop-toggle', 'aria-pressed':listening,
                'data-on':String(listening), onClick:toggleHands,
                disabled:!listening && (!host?.sessionLive || voiceBusy || stopping || sessionBusy || Boolean(connectionError) || !!draft.trim()),
                title: listening ? '点击结束免提。语音转写期间暂停收音。' : '开启麦克风，停顿分句并交给已配置的语音服务。沿用语音自动发送设置。',
              }, listening ? handsLabel + ' · 停' : '免提'),
              h('button', {
                type: 'button', className: 'sdv-desktop-read',
                'aria-label': translate(ctx, 'desktopRead'), title: translate(ctx, 'desktopRead'),
                onClick: readAloud,
              }, translate(ctx, 'desktopRead')),
            ),
            (active || replyText || errorText) && h('div', { className: 'sdv-live' },
              active && h('div', { className: 'sdv-activity', 'data-waiting': String(waiting), role: 'status', 'aria-live': 'polite' },
                h('span', { className: 'sdv-activity-dot' }),
                h('span', { className: 'sdv-activity-text' }, waiting ? pendingMessage : (activity || translate(ctx, 'statusQueuedDetail'))),
              ),
              replyText && h('div', { className: 'sdv-reply-label' }, translate(ctx, 'replyFrom')),
              replyText && h('p', { className: 'sdv-reply', 'aria-live': active ? undefined : 'polite' }, replyText),
              errorText && h('p', { className: 'sdv-reply', role: 'alert' }, errorText),
            ),
            notice && h('div', {
              className: 'sdv-notice',
              'data-kind': notice.kind === 'connection' ? 'error' : (notice.kind || 'info'),
              role: notice.kind === 'error' || notice.kind === 'connection' ? 'alert' : 'status',
            },
              h('span', { className: 'sdv-notice-text' }, notice.text),
              h('button', { type: 'button', className: 'sdv-linkbtn', 'aria-label': translate(ctx, 'dismissNotice'), title: translate(ctx, 'dismissNotice'), onClick: () => setNotice(null) },
                h(Icon, { name: 'x', size: 13 }),
              ),
            ),
            extraNode,
          )
        }

        function SwitchControl(props) {
          const { checked, label, help, onChange } = props
          return h('div', { className: 'sdv-switchrow' },
            h('div', { className: 'sdv-switchcopy' },
              h('span', { className: 'sdv-setlabel' }, label),
              h('span', { className: 'sdv-help' }, help),
            ),
            h('button', {
              type: 'button', role: 'switch', className: 'sdv-switch',
              'aria-checked': checked, 'aria-label': label,
              'data-checked': String(checked),
              onClick: () => onChange(!checked),
            }, h('span', { className: 'sdv-switch-thumb' })),
          )
        }

        function SettingsPanel(props) {
          const { form, onChange, onSave, saving, message, idBase, onClose } = props
          const paces = [
            ['deliberate', 'paceDeliberate'],
            ['balanced', 'paceBalanced'],
            ['fast', 'paceFast'],
          ]
          const hotkeys = ['Ctrl+Shift+Space', 'Ctrl+Alt+Space', 'Alt+Shift+Space']
          return h('div', { className: 'sdv-settings', role: 'group', 'aria-label': translate(ctx, 'settingsTitle') },
            h('div', { className: 'sdv-settings-head' },
              h('h3', { className: 'sdv-settings-title' }, translate(ctx, 'settingsTitle')),
              h('button', {
                type: 'button', className: 'sdv-iconbtn',
                'aria-label': translate(ctx, 'closeSettings'), title: translate(ctx, 'closeSettings'),
                onClick: onClose,
              }, h(Icon, { name: 'x', size: 15 })),
            ),
            h('div', { className: 'sdv-fieldgroup' },
              h('label', { className: 'sdv-setlabel', htmlFor: `${idBase}-custom` }, translate(ctx, 'customInstructions')),
              h('textarea', {
                id: `${idBase}-custom`, className: 'sdv-textarea', rows: 3, maxLength: 2000,
                placeholder: translate(ctx, 'customPlaceholder'), value: form.customInstructions,
                onChange: (event) => onChange('customInstructions', event.target.value),
              }),
              h('div', { className: 'sdv-help-row' },
                h('span', { className: 'sdv-help' }, translate(ctx, 'customHelp')),
                h('span', { className: 'sdv-counter' }, translate(ctx, 'charCount', { count: form.customInstructions.length })),
              ),
            ),
            h('div', { className: 'sdv-fieldgroup' },
              h('span', { className: 'sdv-setlabel' }, translate(ctx, 'pace')),
              h('div', { className: 'sdv-segment', role: 'group', 'aria-label': translate(ctx, 'pace') },
                ...paces.map(([value, key]) => h('button', {
                  key: value, type: 'button', className: 'sdv-segbtn',
                  'aria-pressed': form.actionSpeed === value,
                  onClick: () => onChange('actionSpeed', value),
                }, translate(ctx, key))),
              ),
              h('div', { className: 'sdv-help' }, translate(ctx, 'paceHelp')),
            ),
            h('div', { className: 'sdv-fieldgroup' },
              h('label', { className: 'sdv-setlabel', htmlFor: `${idBase}-hotkey` }, translate(ctx, 'hotkey')),
              h('select', {
                id: `${idBase}-hotkey`, className: 'sdv-select', value: form.hotkey,
                onChange: (event) => onChange('hotkey', event.target.value),
              }, ...hotkeys.map((value) => h('option', { key: value, value }, value))),
              h('div', { className: 'sdv-help' }, translate(ctx, 'hotkeyHelp')),
            ),
            h(SwitchControl, {
              checked: form.autoSendVoice,
              label: translate(ctx, 'autoSendVoice'),
              help: translate(ctx, 'autoSendVoiceHelp'),
              onChange: (value) => onChange('autoSendVoice', value),
            }),
            h(SwitchControl, {
              checked: form.showHints,
              label: translate(ctx, 'showHints'),
              help: translate(ctx, 'showHintsHelp'),
              onChange: (value) => onChange('showHints', value),
            }),
            h('div', { className: 'sdv-settings-actions' },
              h('button', {
                type: 'button', className: 'sdv-save', disabled: saving, onClick: onSave,
              }, translate(ctx, saving ? 'saving' : 'saveSettings')),
              message && h('span', { className: 'sdv-settings-done', role: 'status' }, message),
            ),
            h('div', { className: 'sdv-help' }, translate(ctx, 'settingsData')),
          )
        }

        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'skydive',
          order: 10,
          label: () => translate(ctx, 'title'),
        }, SidebarEntry))

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'skydive-guide',
          order: 95,
          label: () => translate(ctx, 'title'),
        }, AssistantRoot))

        ctx.effect(() => {
          const onGlobalKey = (event) => {
            if (event.repeat) return
            if (!matchesHotkey(event, hotkeyStore.getSnapshot())) return
            event.preventDefault()
            event.stopPropagation()
            togglePanel()
          }
          window.addEventListener('keydown', onGlobalKey, true)
          return () => window.removeEventListener('keydown', onGlobalKey, true)
        }, 'skydive: hotkey')
      },
    }
    if (typeof globalThis !== 'undefined' && globalThis.__SKYDRIVE_TEST__) {
      plugin.__test = { createVoiceController, createHandsFree }
    }
    return plugin
  },
})
