#nullable enable
using System;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Threading;

namespace SkyDrive;

internal sealed class Highlight : Window
{
    private const int GWL_EXSTYLE = -20;
    private const int WS_EX_TRANSPARENT = 0x20, WS_EX_TOOLWINDOW = 0x80, WS_EX_LAYERED = 0x80000, WS_EX_NOACTIVATE = 0x08000000;
    private const int SM_XVIRTUALSCREEN = 76, SM_YVIRTUALSCREEN = 77, SM_CXVIRTUALSCREEN = 78, SM_CYVIRTUALSCREEN = 79;
    private const uint SWP_NOSIZE = 0x1, SWP_NOMOVE = 0x2, SWP_NOZORDER = 0x4, SWP_NOACTIVATE = 0x10, SWP_SHOWWINDOW = 0x40, SWP_HIDEWINDOW = 0x80;
    private static readonly nint HwndTopmost = (nint)(-1);
    private static readonly Brush FrameBrush = Frozen(new SolidColorBrush(Color.FromRgb(56, 229, 255)));
    private static readonly Pen FramePen = Frozen(new Pen(FrameBrush, 1.6));
    private static readonly Pen FrameGlowPen = Frozen(new Pen(Frozen(new SolidColorBrush(Color.FromArgb(46, 56, 229, 255))), 6));
    private static readonly Pen ArrowPen = Frozen(new Pen(FrameBrush, 1.4));
    private static readonly Brush DotBrush = Frozen(new SolidColorBrush(Color.FromRgb(246, 253, 255)));
    private static readonly Pen DotPen = Frozen(new Pen(FrameBrush, 1.2));
    private static readonly Brush GlowBrush = Frozen(new RadialGradientBrush(new GradientStopCollection { new GradientStop(Color.FromArgb(190, 72, 231, 255), 0), new GradientStop(Color.FromArgb(0, 72, 231, 255), 1) }));
    private static readonly Brush BadgeFill = Frozen(new LinearGradientBrush(Color.FromArgb(240, 24, 45, 74), Color.FromArgb(240, 9, 19, 36), 90));
    private static readonly Pen BadgePen = Frozen(new Pen(Frozen(new SolidColorBrush(Color.FromArgb(150, 108, 224, 255))), 1));
    private static readonly Brush ShadowBrush = Frozen(new SolidColorBrush(Color.FromArgb(60, 0, 0, 0)));
    private static readonly Brush HintBrush = Frozen(new SolidColorBrush(Color.FromRgb(241, 248, 255)));
    private static readonly Typeface HintFace = new(new FontFamily("Microsoft YaHei UI, Segoe UI"), FontStyles.Normal, FontWeights.Normal, FontStretches.Normal);

    private readonly DispatcherTimer _timer;
    private nint _hwnd;
    private int _vx, _vy, _vw = 1, _vh = 1;
    private int _fx, _fy, _fw, _fh, _ax, _ay;
    private bool _hasFrame;
    private string _hint = "";

    [DllImport("user32.dll")] private static extern int GetSystemMetrics(int nIndex);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongW")] private static extern int GetWindowLong(nint hWnd, int nIndex);
    [DllImport("user32.dll", EntryPoint = "SetWindowLongW")] private static extern int SetWindowLong(nint hWnd, int nIndex, int dwNewLong);
    [DllImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] private static extern bool SetWindowPos(nint hWnd, nint hWndInsertAfter, int x, int y, int cx, int cy, uint flags);

    public Highlight()
    {
        WindowStyle = WindowStyle.None; ResizeMode = ResizeMode.NoResize; AllowsTransparency = true; Background = Brushes.Transparent;
        ShowInTaskbar = false; ShowActivated = false; Topmost = true; Focusable = false; IsHitTestVisible = false;
        WindowStartupLocation = WindowStartupLocation.Manual;
        _timer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(5) };
        _timer.Tick += (_, _) => ClearMark();
    }

    public void Mark(int x, int y, int left, int top, int width, int height, string hint)
    {
        int x0 = Math.Min(left, left + width), x1 = Math.Max(left, left + width);
        int y0 = Math.Min(top, top + height), y1 = Math.Max(top, top + height);
        _fx = x0; _fy = y0; _fw = x1 - x0; _fh = y1 - y0; _hasFrame = _fw > 0 || _fh > 0;
        _ax = x; _ay = y; _hint = Clean(hint);
        Present();
    }

    public void MoveBadge(int x, int y, string hint)
    {
        _hasFrame = false;
        _ax = x; _ay = y; _hint = Clean(hint);
        if (_hint.Length == 0 && !_hasFrame) { ClearMark(); return; }
        Present();
    }

    public void ClearMark()
    {
        _timer.Stop(); _hasFrame = false; _hint = ""; _fw = _fh = 0;
        InvalidateVisual();
        if (_hwnd != 0) SetWindowPos(_hwnd, 0, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_HIDEWINDOW);
    }

    private void Present()
    {
        if (!IsVisible) Show();
        if (Owner is null && Application.Current?.MainWindow is { IsVisible: true } mw && !ReferenceEquals(mw, this)) Owner = mw;
        ApplyBounds(); InvalidateVisual();
        _timer.Stop(); _timer.Start();
    }

    protected override void OnSourceInitialized(EventArgs e)
    {
        base.OnSourceInitialized(e);
        _hwnd = new WindowInteropHelper(this).Handle;
        if (_hwnd == 0) return;
        int ex = GetWindowLong(_hwnd, GWL_EXSTYLE);
        SetWindowLong(_hwnd, GWL_EXSTYLE, ex | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW | WS_EX_LAYERED | WS_EX_NOACTIVATE);
        ApplyBounds();
    }

    private void ApplyBounds()
    {
        _vx = GetSystemMetrics(SM_XVIRTUALSCREEN); _vy = GetSystemMetrics(SM_YVIRTUALSCREEN);
        _vw = Math.Max(1, GetSystemMetrics(SM_CXVIRTUALSCREEN)); _vh = Math.Max(1, GetSystemMetrics(SM_CYVIRTUALSCREEN));
        if (_hwnd != 0) SetWindowPos(_hwnd, HwndTopmost, _vx, _vy, _vw, _vh, SWP_NOACTIVATE | SWP_SHOWWINDOW);
    }

    private static string Clean(string? hint)
    {
        if (string.IsNullOrWhiteSpace(hint)) return "";
        string s = hint.Replace('\r', ' ').Replace('\n', ' ').Trim();
        if (s.Length > 40) s = s[..40];
        if (s.Length <= 20) return s;
        int cut = (s.Length + 1) / 2;
        return s[..cut] + "\n" + s[cut..];
    }

    protected override void OnRender(DrawingContext dc)
    {
        base.OnRender(dc);
        if (!_hasFrame && _hint.Length == 0) return;
        DpiScale dpi = VisualTreeHelper.GetDpi(this);
        double sx = dpi.DpiScaleX > 0 ? dpi.DpiScaleX : 1, sy = dpi.DpiScaleY > 0 ? dpi.DpiScaleY : 1;
        double ax = (_ax - _vx) / sx, ay = (_ay - _vy) / sy;
        if (_hasFrame)
        {
            var fr = new Rect((_fx - _vx) / sx, (_fy - _vy) / sy, _fw / sx, _fh / sy);
            dc.DrawRoundedRectangle(null, FrameGlowPen, fr, 10, 10);
            dc.DrawRoundedRectangle(null, FramePen, fr, 10, 10);
        }
        FormattedText? ft = null;
        double bx = 0, by = 0, bw = 0, bh = 0;
        if (_hint.Length > 0)
        {
            ft = new FormattedText(_hint, CultureInfo.CurrentUICulture, FlowDirection.LeftToRight, HintFace, 14, HintBrush, dpi.PixelsPerDip);
            bw = ft.WidthIncludingTrailingWhitespace + 24; bh = ft.Height + 16;
            double maxX = _vw / sx - 8, maxY = _vh / sy - 8;
            bx = ax + 18; if (bx + bw > maxX) bx = ax - 18 - bw;
            by = ay + 18; if (by + bh > maxY) by = ay - 18 - bh;
            bx = Math.Clamp(bx, 8, Math.Max(8, maxX - bw)); by = Math.Clamp(by, 8, Math.Max(8, maxY - bh));
        }
        if (ft != null)
        {
            double px = Math.Clamp(ax, bx, bx + bw), py = Math.Clamp(ay, by, by + bh);
            double dx = ax - px, dy = ay - py, len = Math.Sqrt(dx * dx + dy * dy);
            if (len > 20)
            {
                dx /= len; dy /= len;
                var p0 = new Point(px + dx * 2, py + dy * 2);
                var p1 = new Point(ax - dx * 10, ay - dy * 10);
                dc.DrawLine(ArrowPen, p0, p1);
                double nx = -dy * 4.5, ny = dx * 4.5;
                dc.DrawLine(ArrowPen, p1, new Point(p1.X - dx * 7 + nx, p1.Y - dy * 7 + ny));
                dc.DrawLine(ArrowPen, p1, new Point(p1.X - dx * 7 - nx, p1.Y - dy * 7 - ny));
            }
            dc.DrawRoundedRectangle(ShadowBrush, null, new Rect(bx, by + 3, bw, bh), 9, 9);
            dc.DrawRoundedRectangle(BadgeFill, BadgePen, new Rect(bx, by, bw, bh), 9, 9);
            dc.DrawText(ft, new Point(bx + 12, by + 8));
        }
        var dot = new Point(ax, ay);
        dc.DrawEllipse(GlowBrush, null, dot, 12, 12);
        dc.DrawEllipse(DotBrush, DotPen, dot, 3.6, 3.6);
    }

    private static T Frozen<T>(T value) where T : Freezable { value.Freeze(); return value; }
}
