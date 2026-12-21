# SkyDrive 1.1.1 · Windows 公开预览

> **作者原话**
>
> 人弱智一枚，该插件全称由ChatGPT6.3Astra指挥DeepSeek1214开发，受限于plus的额度，本插件功能拉胯，甚是难用，我对于我占用公共资源的行为表示道歉。你可以提意见，但你不能骂我呀，你一骂我，我的小脑袋就会晕乎乎的。

SkyDrive 是 DeepSeek Harness 的第三方桌面助手。你可以用鼠标指向一个按钮，再用文字或语音问“这个怎么用”。浮条发出的指令统一保存在 **SkyDrive · 桌面助手**，切换普通对话不会改变保存位置。

[下载 1.1.1 Windows x64 插件包](https://github.com/Quantum-Goldenglow/SkyDrive/raw/refs/heads/downloads/SkyDrive-1.1.1-Windows-x64.zip) · [全部版本](https://github.com/Quantum-Goldenglow/SkyDrive/releases) · [使用说明](使用说明.md) · [更新记录](CHANGELOG.md)

## 安装和第一次使用

在 Windows 11 x64、DeepSeek Harness 0.3.0-rc.4 和 .NET Desktop Runtime 10 环境中测试。若只想用插件，请下载上面的 Windows 包。GitHub 自动提供的 Source code 不含编译后的桌面浮条。

1. 把压缩包解压到固定目录，确认根目录中有 `package.json` 和 `native` 文件夹。用 Harness 的插件管理功能加载本地插件目录。加载后保留这个文件夹。
2. 在 Harness 窗口按 **Ctrl + Shift + Space**。首次打开时，插件会创建专属对话。之后可以在左侧搜索“SkyDrive · 桌面助手”查看历史、回答追问或核对审批。
3. 打开「桌面浮条」。把鼠标停在按钮上，按 **Ctrl + Shift + F8**，或点「指向 · 2 秒」后将鼠标移到目标上。在 15 秒内通过插件提问。
4. 初次使用建议先关掉「语音识别后自动发送」，核对转写结果。语音依赖官方 Voice Input。开启自动发送后，语音识别结果会直接提交到专属对话。

| 浮条运行时 | 用途 |
| --- | --- |
| Ctrl + Shift + F8 | 标记鼠标下的控件。遇到可识别的 DSH 普通区域时只标记位置 |
| Ctrl + Shift + F9 | 开始或结束单次录音 |
| Ctrl + Shift + F10 | 请求取消当前插件任务并清除标记，无法撤销已执行的操作 |

## 使用边界

- **对话隔离**　普通主输入框照常写入当前聊天。专属会话无法恢复时插件会停止发送。不要归档或删除仍在使用的专属对话。旧版本产生的记录留在原对话里。
- **鼠标指向**　只保存最近几次主动标记，没有持续录屏。DSH 的正文和空白区可能只显示区域，不读取整段聊天文字。密码框、输入区域及部分自绘控件仍可能被拒绝。
- **语音与隐私**　免提根据停顿分句，转写期间暂停接收下一句。录音经过配置的语音服务，可能使用云端。目标名称、位置与问题会交给 Harness。电脑操作和按需截图沿用 Computer Use 的授权。请避开敏感窗口，仔细核对审批。
- **关闭与停止**　收起操作栏不会撤销已提交的任务。需要中止时请先点红色停止或使用急停快捷键。

## 从源码构建

使用 .NET 10 SDK 和 Node.js 24。在 Windows 上从项目根目录执行以下命令。

```powershell
dotnet publish native/SkyDrive.Native.csproj -c Release --self-contained false -o skydive-plugin/native
node --test tests/*.test.mjs
dotnet run --project tests/desktop/ProbeSmoke.csproj -c Release
```

欢迎通过 [Issues](https://github.com/Quantum-Goldenglow/SkyDrive/issues) 反馈问题。请说明应用版本、触发步骤和实际表现，并移除个人信息、凭据、录音和聊天内容。
