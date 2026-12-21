using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Effects;

namespace SkyDrive;

internal static class LineWriter
{
    private static readonly object Gate = new();
    private static readonly Stream StandardOut = Console.OpenStandardOutput();
    private static readonly UTF8Encoding Utf8 = new(false);

    public static void WriteLine(string json)
    {
        var bytes = Utf8.GetBytes(json + "\n");
        lock (Gate)
        {
            try
            {
                StandardOut.Write(bytes, 0, bytes.Length);
                StandardOut.Flush();
            }
            catch { }
        }
    }
}

internal static class Protocol
{
    private static readonly JsonSerializerOptions Options = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        WriteIndented = false,
    };

    public static string Ready() => Simple("ready");
    public static string Voice() => Simple("voice");
    public static string Stop() => Simple("stop");
    public static string Close() => Simple("close");
    public static string Blocked() => Simple("blocked");

    public static string Error(string message) =>
        JsonSerializer.Serialize(new { type = "error", message = message ?? string.Empty }, Options);

    public static string Point(TargetInfo target) =>
        JsonSerializer.Serialize(new
        {
            type = "point",
            target = new
            {
                x = target.X,
                y = target.Y,
                app = target.App ?? string.Empty,
                name = target.Safe ? (target.Name ?? string.Empty) : "不可用",
                role = target.Role ?? string.Empty,
                left = target.Left,
                top = target.Top,
                width = target.Width,
                height = target.Height,
                safe = target.Safe,
            },
        }, Options);

    public static string Serialize<T>(T value) => JsonSerializer.Serialize(value, Options);

    public static bool TryParseInput(string line, out string type, out string text)
    {
        type = string.Empty;
        text = string.Empty;
        try
        {
            using var doc = JsonDocument.Parse(line);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return false;
            if (!root.TryGetProperty("type", out var typeEl) || typeEl.ValueKind != JsonValueKind.String) return false;
            type = typeEl.GetString() ?? string.Empty;
            if (root.TryGetProperty("text", out var textEl) && textEl.ValueKind == JsonValueKind.String)
            {
                text = textEl.GetString() ?? string.Empty;
            }
            return type.Length > 0;
        }
        catch (JsonException)
        {
            return false;
        }
    }

    private static string Simple(string type) => JsonSerializer.Serialize(new { type }, Options);
}

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        if (Array.IndexOf(args, "--self-test") >= 0) return RunSelfTest();
        try
        {
            var app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
            var bar = new BarWindow();
            bar.Show();
            return app.Run();
        }
        catch (Exception ex)
        {
            LineWriter.WriteLine(Protocol.Error("启动失败：" + ex.Message));
            return 1;
        }
    }

    private static int RunSelfTest()
    {
        var checks = new List<string>();
        var errors = new List<string>();
        void Check(string name, bool ok, string? detail = null)
        {
            if (ok) checks.Add(name);
            else errors.Add(detail is null ? name : name + ": " + detail);
        }

        Check("ready", Protocol.Ready() == "{\"type\":\"ready\"}");
        Check("voice", Protocol.Voice() == "{\"type\":\"voice\"}");
        Check("stop", Protocol.Stop() == "{\"type\":\"stop\"}");
        Check("close", Protocol.Close() == "{\"type\":\"close\"}");
        Check("blocked", Protocol.Blocked() == "{\"type\":\"blocked\"}");

        var errorLine = Protocol.Error("失败：\"测试\"\n下一行");
        using (var errorDoc = JsonDocument.Parse(errorLine))
        {
            var root = errorDoc.RootElement;
            Check("error",
                root.GetProperty("type").GetString() == "error" &&
                root.GetProperty("message").GetString() == "失败：\"测试\"\n下一行");
        }

        var sample = new TargetInfo(120, 340, "记事本", "保存", "Button", 100, 320, 80, 30, true);
        var pointLine = Protocol.Point(sample);
        using (var pointDoc = JsonDocument.Parse(pointLine))
        {
            var root = pointDoc.RootElement;
            var target = root.GetProperty("target");
            var names = new List<string>();
            foreach (var prop in target.EnumerateObject()) names.Add(prop.Name);
            var expected = new[] { "x", "y", "app", "name", "role", "left", "top", "width", "height", "safe" };
            var allPresent = names.Count == expected.Length;
            foreach (var name in expected)
            {
                if (!target.TryGetProperty(name, out _)) allPresent = false;
            }
            Check("point-camelCase",
                root.GetProperty("type").GetString() == "point" &&
                allPresent &&
                target.GetProperty("x").GetInt32() == 120 &&
                target.GetProperty("y").GetInt32() == 340 &&
                target.GetProperty("app").GetString() == "记事本" &&
                target.GetProperty("name").GetString() == "保存" &&
                target.GetProperty("role").GetString() == "Button" &&
                target.GetProperty("left").GetInt32() == 100 &&
                target.GetProperty("top").GetInt32() == 320 &&
                target.GetProperty("width").GetInt32() == 80 &&
                target.GetProperty("height").GetInt32() == 30 &&
                target.GetProperty("safe").GetBoolean(),
                "properties=" + string.Join(",", names));
        }

        Check("point-utf8", pointLine.Contains("记事本") && pointLine.Contains("保存"));
        var unsafeLine = Protocol.Point(sample with { Safe = false, Name = "密码框" });
        using (var unsafeDoc = JsonDocument.Parse(unsafeLine))
        {
            Check("unsafe-name-hidden",
                unsafeDoc.RootElement.GetProperty("target").GetProperty("name").GetString() == "不可用");
        }

        var parseOk =
            Protocol.TryParseInput("{\"type\":\"status\",\"text\":\"正在思考\"}", out var t1, out var x1) &&
            t1 == "status" && x1 == "正在思考" &&
            Protocol.TryParseInput("{\"type\":\"hint\",\"text\":\"按这里\"}", out var t2, out var x2) &&
            t2 == "hint" && x2 == "按这里" &&
            Protocol.TryParseInput("{\"type\":\"quit\"}", out var t3, out _) && t3 == "quit" &&
            !Protocol.TryParseInput("not json", out _, out _);
        Check("input-parse", parseOk);
        Check("dependencies",
            typeof(TargetProbe).FullName == "SkyDrive.TargetProbe" &&
            typeof(Highlight).FullName == "SkyDrive.Highlight");

        var ok = errors.Count == 0;
        LineWriter.WriteLine(Protocol.Serialize(new { selfTest = true, ok, checks, errors }));
        return ok ? 0 : 1;
    }
}

internal sealed class BarWindow : Window
{
    private const int WM_HOTKEY = 0x0312;
    private const int WM_MOUSEACTIVATE = 0x0021;
    private const int MA_NOACTIVATE = 3;
    private const int GWL_EXSTYLE = -20;
    private const long WS_EX_TOOLWINDOW = 0x00000080L;
    private const long WS_EX_TOPMOST = 0x00000008L;
    private const long WS_EX_NOACTIVATE = 0x08000000L;
    private const uint MOD_SHIFT = 0x0004;
    private const uint MOD_CONTROL = 0x0002;
    private const uint MOD_NOREPEAT = 0x4000;
    private const uint VK_F8 = 0x77;
    private const uint VK_F9 = 0x78;
    private const uint VK_F10 = 0x79;
    private const int ProbeTimeoutMs = 1500;

    private static readonly FontFamily UiFont = new("Microsoft YaHei UI, Microsoft YaHei, Segoe UI");
    private static readonly ControlTemplate PillButtonTemplate = BuildButtonTemplate();

    private readonly TextBlock _status;
    private readonly List<int> _registered = new();
    private Highlight? _highlight;
    private HwndSource? _source;
    private IntPtr _hwnd;
    private bool _started;
    private bool _hotkeysRegistered;
    private bool _exiting;
    private bool _cleaned;
    private bool _closeSent;
    private bool _probeBusy;
    private int _probeSeq;
    private bool _hasSafe;
    private int _lastSafeX;
    private int _lastSafeY;
    private bool _dragging;
    private NativePoint _dragCursor;
    private double _dragLeft;
    private double _dragTop;

    public BarWindow()
    {
        Title = "SkyDrive";
        WindowStyle = WindowStyle.None;
        AllowsTransparency = true;
        Background = Brushes.Transparent;
        Topmost = true;
        ShowInTaskbar = false;
        ShowActivated = false;
        ResizeMode = ResizeMode.NoResize;
        SizeToContent = SizeToContent.WidthAndHeight;
        WindowStartupLocation = WindowStartupLocation.Manual;
        Focusable = false;
        UseLayoutRounding = true;

        _status = new TextBlock
        {
            Text = "就绪 · 可拖动",
            Foreground = new SolidColorBrush(Color.FromRgb(219, 234, 254)),
            FontFamily = UiFont,
            FontSize = 11,
            Margin = new Thickness(2, 4, 0, 0),
            MaxWidth = 460,
            TextTrimming = TextTrimming.CharacterEllipsis,
            HorizontalAlignment = HorizontalAlignment.Left,
        };
        Content = BuildRoot();
        Loaded += OnLoaded;
    }

    protected override void OnSourceInitialized(EventArgs e)
    {
        base.OnSourceInitialized(e);
        _hwnd = new WindowInteropHelper(this).Handle;
        var exStyle = GetWindowLongPtr(_hwnd, GWL_EXSTYLE).ToInt64();
        exStyle |= WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW | WS_EX_TOPMOST;
        SetWindowLongPtr(_hwnd, GWL_EXSTYLE, exStyle);
        _source = HwndSource.FromHwnd(_hwnd);
        _source?.AddHook(WndProc);
    }

    protected override void OnClosing(CancelEventArgs e)
    {
        if (!_exiting)
        {
            _exiting = true;
            NotifyClose();
            Cleanup();
        }
        base.OnClosing(e);
    }

    protected override void OnClosed(EventArgs e)
    {
        if (_source != null)
        {
            _source.RemoveHook(WndProc);
            _source = null;
        }
        base.OnClosed(e);
        Application.Current?.Shutdown();
    }

    private static ControlTemplate BuildButtonTemplate()
    {
        var border = new FrameworkElementFactory(typeof(Border));
        border.SetValue(Border.CornerRadiusProperty, new CornerRadius(6));
        border.SetValue(Border.BackgroundProperty, new TemplateBindingExtension(Control.BackgroundProperty));
        border.SetValue(Border.PaddingProperty, new TemplateBindingExtension(Control.PaddingProperty));
        border.SetValue(UIElement.SnapsToDevicePixelsProperty, true);
        var presenter = new FrameworkElementFactory(typeof(ContentPresenter));
        presenter.SetValue(ContentPresenter.HorizontalAlignmentProperty, HorizontalAlignment.Center);
        presenter.SetValue(ContentPresenter.VerticalAlignmentProperty, VerticalAlignment.Center);
        border.AppendChild(presenter);
        var template = new ControlTemplate(typeof(Button)) { VisualTree = border };
        var hover = new Trigger { Property = UIElement.IsMouseOverProperty, Value = true };
        hover.Setters.Add(new Setter(UIElement.OpacityProperty, 0.82));
        template.Triggers.Add(hover);
        var pressed = new Trigger { Property = ButtonBase.IsPressedProperty, Value = true };
        pressed.Setters.Add(new Setter(UIElement.OpacityProperty, 0.65));
        template.Triggers.Add(pressed);
        return template;
    }

    private static Button MakeButton(string text, Color background, string tooltip, RoutedEventHandler onClick)
    {
        var button = new Button
        {
            Content = text,
            Foreground = Brushes.White,
            Background = new SolidColorBrush(background),
            BorderThickness = new Thickness(0),
            Padding = new Thickness(9, 4, 9, 4),
            Margin = new Thickness(4, 0, 0, 0),
            FontFamily = UiFont,
            FontSize = 12,
            FontWeight = FontWeights.SemiBold,
            Cursor = Cursors.Hand,
            Focusable = false,
            IsTabStop = false,
            Template = PillButtonTemplate,
            ToolTip = tooltip,
            VerticalAlignment = VerticalAlignment.Center,
        };
        button.Click += onClick;
        return button;
    }

    private Border BuildRoot()
    {
        var row = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
        row.Children.Add(new TextBlock
        {
            Text = "SkyDrive",
            Foreground = Brushes.White,
            FontFamily = UiFont,
            FontSize = 14,
            FontWeight = FontWeights.Bold,
            VerticalAlignment = VerticalAlignment.Center,
            Margin = new Thickness(0, 0, 8, 0),
        });
        row.Children.Add(new Border
        {
            Width = 1,
            Height = 15,
            Background = new SolidColorBrush(Color.FromArgb(80, 255, 255, 255)),
            Margin = new Thickness(0, 0, 8, 0),
            VerticalAlignment = VerticalAlignment.Center,
        });
        row.Children.Add(MakeButton("指向 · 2 秒", Color.FromArgb(70, 255, 255, 255),
            "点击后两秒内把鼠标移到目标上，或按 Ctrl+Shift+F8 直接标记", async (_, _) =>
            {
                if (_exiting || _probeBusy) return;
                var request = ++_probeSeq;
                ShowStatus("请把鼠标放到目标上，2 秒后标记");
                await Task.Delay(2000);
                if (!_exiting && request == _probeSeq) await RequestPointAsync();
            }));
        row.Children.Add(MakeButton("麦克风", Color.FromArgb(70, 255, 255, 255),
            "按一次开始录音，再按一次转写 · Ctrl+Shift+F9", (_, _) => TriggerVoice()));
        row.Children.Add(MakeButton("急停", Color.FromRgb(220, 38, 38),
            "急停 (Ctrl+Shift+F10)，发送停止并清除标注", (_, _) => TriggerStop()));
        row.Children.Add(MakeButton("关闭", Color.FromArgb(60, 255, 255, 255),
            "关闭 SkyDrive 助手", (_, _) => CloseAssistant(true)));

        var stack = new StackPanel { Orientation = Orientation.Vertical };
        stack.Children.Add(row);
        stack.Children.Add(_status);

        var root = new Border
        {
            CornerRadius = new CornerRadius(14),
            Padding = new Thickness(12, 8, 10, 8),
            Margin = new Thickness(12),
            Background = new LinearGradientBrush(
                Color.FromRgb(37, 99, 235), Color.FromRgb(14, 165, 233),
                new Point(0, 0), new Point(1, 1)),
            BorderBrush = new SolidColorBrush(Color.FromArgb(110, 255, 255, 255)),
            BorderThickness = new Thickness(1),
            Effect = new DropShadowEffect
            {
                BlurRadius = 12,
                ShadowDepth = 3,
                Direction = 270,
                Opacity = 0.35,
                Color = Colors.Black,
            },
            Child = stack,
        };
        root.MouseLeftButtonDown += OnDragStart;
        root.MouseMove += OnDragMove;
        root.MouseLeftButtonUp += OnDragEnd;
        root.LostMouseCapture += OnDragLost;
        return root;
    }

    private void OnLoaded(object sender, RoutedEventArgs e)
    {
        if (_started) return;
        _started = true;
        var area = SystemParameters.WorkArea;
        Left = area.Left + (area.Width - ActualWidth) / 2.0;
        Top = area.Bottom - ActualHeight - 72;
        if (Top < area.Top) Top = area.Top + 24;

        try
        {
            _highlight = new Highlight();
            // The first actual mark opens the click-through overlay.
        }
        catch (Exception ex)
        {
            _highlight = null;
            SetStatus("标注层不可用");
            LineWriter.WriteLine(Protocol.Error("标注层初始化失败：" + ex.Message));
        }

        RegisterHotkeys();
        LineWriter.WriteLine(Protocol.Ready());
        StartInputLoop();
    }

    private void StartInputLoop()
    {
        Task.Run(() =>
        {
            try
            {
                using var input = Console.OpenStandardInput();
                using var reader = new StreamReader(input, new UTF8Encoding(false, false), false, 4096, leaveOpen: true);
                string? line;
                while ((line = reader.ReadLine()) != null)
                {
                    if (!HandleInputLine(line)) return;
                }
            }
            catch { }
            Post(ExitFromHost);
        });
    }

    private bool HandleInputLine(string raw)
    {
        var line = raw.Trim();
        if (line.Length == 0) return true;
        if (!Protocol.TryParseInput(line, out var type, out var text)) return true;
        switch (type)
        {
            case "quit":
                Post(ExitFromHost);
                return false;
            case "status":
                Post(() => ShowStatus(text));
                break;
            case "hint":
                Post(() => ShowHint(text));
                break;
        }
        return true;
    }

    private void RegisterHotkeys()
    {
        if (_hotkeysRegistered) return;
        _hotkeysRegistered = true;
        var failures = new List<string>();
        TryRegisterHotkey(1, "Ctrl+Shift+F8", VK_F8, failures);
        TryRegisterHotkey(2, "Ctrl+Shift+F9", VK_F9, failures);
        TryRegisterHotkey(3, "Ctrl+Shift+F10", VK_F10, failures);
        if (failures.Count > 0)
        {
            var message = "热键注册失败：" + string.Join("；", failures);
            ShowStatus(message);
            LineWriter.WriteLine(Protocol.Error(message));
        }
    }

    private void TryRegisterHotkey(int id, string combo, uint vk, List<string> failures)
    {
        if (RegisterHotKey(_hwnd, id, MOD_CONTROL | MOD_SHIFT | MOD_NOREPEAT, vk))
        {
            _registered.Add(id);
        }
        else
        {
            var code = Marshal.GetLastWin32Error();
            failures.Add($"{combo}({code})");
        }
    }

    private void UnregisterHotkeys()
    {
        if (_hwnd != IntPtr.Zero)
        {
            foreach (var id in _registered)
            {
                UnregisterHotKey(_hwnd, id);
            }
        }
        _registered.Clear();
    }

    private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (msg == WM_MOUSEACTIVATE)
        {
            handled = true;
            return new IntPtr(MA_NOACTIVATE);
        }
        if (msg == WM_HOTKEY)
        {
            var id = wParam.ToInt32();
            handled = true;
            Post(() => HandleHotkey(id));
        }
        return IntPtr.Zero;
    }

    private void HandleHotkey(int id)
    {
        if (_exiting) return;
        switch (id)
        {
            case 1:
                _ = RequestPointAsync();
                break;
            case 2:
                TriggerVoice();
                break;
            case 3:
                TriggerStop();
                break;
        }
    }

    private async Task RequestPointAsync()
    {
        if (_probeBusy || _exiting) return;
        _probeBusy = true;
        var token = ++_probeSeq;
        try
        {
            if (!GetCursorPos(out var cursor))
            {
                if (token == _probeSeq) RejectPoint("无法获取指针位置");
                return;
            }
            if (IsOwnBarPoint(cursor.X, cursor.Y))
            {
                if (token == _probeSeq) RejectPoint("已忽略助手自身窗口");
                return;
            }
            ShowStatus("正在识别指针目标…");
            var readTask = Task.Run(() => TargetProbe.Read(cursor.X, cursor.Y));
            var finished = await Task.WhenAny(readTask, Task.Delay(ProbeTimeoutMs));
            if (finished != readTask)
            {
                _ = readTask.ContinueWith(t => { _ = t.Exception; }, TaskScheduler.Default);
                if (token == _probeSeq && !_exiting) RejectPoint("识别超时，请重试");
                return;
            }
            TargetInfo target;
            try
            {
                target = await readTask;
            }
            catch (Exception)
            {
                if (token == _probeSeq && !_exiting) RejectPoint("无法读取目标，请重试");
                return;
            }
            if (token != _probeSeq || _exiting) return;
            ApplyTarget(target);
        }
        finally
        {
            _probeBusy = false;
        }
    }

    private void RejectPoint(string reason)
    {
        _hasSafe = false;
        _highlight?.ClearMark();
        ShowStatus(reason);
        LineWriter.WriteLine(Protocol.Blocked());
    }

    private void ApplyTarget(TargetInfo target)
    {
        var app = CleanLine(target.App);
        if (app.StartsWith("SkyDrive.Native", StringComparison.OrdinalIgnoreCase) ||
            app.Equals("SkyDrive", StringComparison.OrdinalIgnoreCase))
        {
            RejectPoint("已忽略助手自身窗口");
            return;
        }
        if (!target.Safe)
        {
            RejectPoint("输入框或不支持的控件，请改指按钮");
            return;
        }
        var name = CleanLine(target.Name);
        if (name.Length == 0) name = target.Role == "Area" ? "DSH 区域（未读取文字）" : "目标控件";
        if (name.Length > 40) name = name[..40];
        _lastSafeX = target.X;
        _lastSafeY = target.Y;
        _hasSafe = true;
        MarkTarget(target, name);
        ShowStatus("已指向：" + name);
        LineWriter.WriteLine(Protocol.Point(target));
    }

    private void MarkTarget(TargetInfo target, string hint)
    {
        if (_highlight == null) return;
        try
        {
            _highlight.Mark(target.X, target.Y, target.Left, target.Top, target.Width, target.Height, hint);
        }
        catch { }
    }

    private void ShowHint(string? raw)
    {
        if (_exiting) return;
        var text = CleanLine(raw);
        if (text.Length == 0) return;
        if (text.Length > 40) text = text[..40];
        if (_highlight == null)
        {
            ShowStatus(text);
            return;
        }
        try
        {
            if (_hasSafe)
            {
                _highlight.MoveBadge(_lastSafeX, _lastSafeY, text);
            }
            else
            {
                var center = PointToScreen(new Point(ActualWidth / 2, ActualHeight / 2));
                _highlight.MoveBadge((int)Math.Round(center.X), (int)Math.Round(center.Y), text);
            }
        }
        catch
        {
            ShowStatus(text);
        }
    }

    private void TriggerVoice()
    {
        if (_exiting) return;
        LineWriter.WriteLine(Protocol.Voice());
        ShowStatus("已向宿主发送语音请求");
    }

    private void TriggerStop()
    {
        if (_exiting) return;
        _probeSeq++;
        _hasSafe = false;
        if (_highlight != null)
        {
            try { _highlight.ClearMark(); }
            catch { }
        }
        LineWriter.WriteLine(Protocol.Stop());
        ShowStatus("已请求停止，标注已清除");
    }

    private void CloseAssistant(bool notifyHost)
    {
        if (_exiting) return;
        _exiting = true;
        if (notifyHost) NotifyClose();
        Cleanup();
        try { Close(); }
        catch { Application.Current?.Shutdown(); }
    }

    private void ExitFromHost()
    {
        if (_exiting) return;
        _exiting = true;
        Cleanup();
        try { Close(); }
        catch { Application.Current?.Shutdown(); }
    }

    private void NotifyClose()
    {
        if (_closeSent) return;
        _closeSent = true;
        LineWriter.WriteLine(Protocol.Close());
    }

    private void Cleanup()
    {
        if (_cleaned) return;
        _cleaned = true;
        _probeSeq++;
        UnregisterHotkeys();
        if (_highlight != null)
        {
            try { _highlight.ClearMark(); }
            catch { }
            try { _highlight.Close(); }
            catch { }
            _highlight = null;
        }
    }

    private void ShowStatus(string? text)
    {
        if (_exiting) return;
        SetStatus(text);
    }

    private void SetStatus(string? raw)
    {
        var line = CleanLine(raw);
        if (line.Length > 120) line = line[..120];
        _status.Text = line.Length == 0 ? "就绪 · 可拖动" : line;
        if (line.Length == 0) _status.ClearValue(FrameworkElement.ToolTipProperty);
        else _status.ToolTip = line;
    }

    private static string CleanLine(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return string.Empty;
        var clean = text.Replace('\r', ' ').Replace('\n', ' ').Replace('\t', ' ');
        return clean.Trim();
    }

    private bool IsOwnBarPoint(int px, int py)
    {
        if (_hwnd == IntPtr.Zero) return false;
        if (!GetWindowRect(_hwnd, out var rect)) return false;
        return px >= rect.Left && px < rect.Right && py >= rect.Top && py < rect.Bottom;
    }

    private void OnDragStart(object sender, MouseButtonEventArgs e)
    {
        if (e.ChangedButton != MouseButton.Left) return;
        if (!GetCursorPos(out _dragCursor)) return;
        _dragLeft = Left;
        _dragTop = Top;
        _dragging = true;
        if (sender is UIElement element) element.CaptureMouse();
        e.Handled = true;
    }

    private void OnDragMove(object sender, MouseEventArgs e)
    {
        if (!_dragging) return;
        if (e.LeftButton != MouseButtonState.Pressed)
        {
            EndDrag(sender);
            return;
        }
        if (!GetCursorPos(out var current)) return;
        var source = PresentationSource.FromVisual(this);
        var matrix = source?.CompositionTarget?.TransformFromDevice ?? Matrix.Identity;
        var from = matrix.Transform(new Point(_dragCursor.X, _dragCursor.Y));
        var to = matrix.Transform(new Point(current.X, current.Y));
        Left = _dragLeft + (to.X - from.X);
        Top = _dragTop + (to.Y - from.Y);
        e.Handled = true;
    }

    private void OnDragEnd(object sender, MouseButtonEventArgs e)
    {
        if (!_dragging) return;
        EndDrag(sender);
        e.Handled = true;
    }

    private void OnDragLost(object sender, MouseEventArgs e)
    {
        _dragging = false;
    }

    private static void EndDrag(object sender)
    {
        if (sender is UIElement element && element.IsMouseCaptured) element.ReleaseMouseCapture();
    }

    private void Post(Action action)
    {
        if (Dispatcher.HasShutdownStarted || Dispatcher.HasShutdownFinished) return;
        try { Dispatcher.InvokeAsync(action); }
        catch (InvalidOperationException) { }
    }

    private static IntPtr GetWindowLongPtr(IntPtr hwnd, int index) =>
        IntPtr.Size == 8 ? GetWindowLongPtr64(hwnd, index) : new IntPtr(GetWindowLong32(hwnd, index));

    private static void SetWindowLongPtr(IntPtr hwnd, int index, long value)
    {
        if (IntPtr.Size == 8) SetWindowLongPtr64(hwnd, index, new IntPtr(value));
        else SetWindowLong32(hwnd, index, unchecked((int)value));
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct NativePoint
    {
        public int X;
        public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct NativeRect
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnregisterHotKey(IntPtr hWnd, int id);

    [DllImport("user32.dll")]
    private static extern bool GetCursorPos(out NativePoint lpPoint);

    [DllImport("user32.dll")]
    private static extern bool GetWindowRect(IntPtr hWnd, out NativeRect lpRect);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW", SetLastError = true)]
    private static extern IntPtr GetWindowLongPtr64(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongW", SetLastError = true)]
    private static extern int GetWindowLong32(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW", SetLastError = true)]
    private static extern IntPtr SetWindowLongPtr64(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

    [DllImport("user32.dll", EntryPoint = "SetWindowLongW", SetLastError = true)]
    private static extern int SetWindowLong32(IntPtr hWnd, int nIndex, int dwNewLong);
}
