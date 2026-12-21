#nullable enable
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Automation;

namespace SkyDrive;

internal sealed record TargetInfo(int X, int Y, string App, string Name, string Role, int Left, int Top, int Width, int Height, bool Safe);

internal static class TargetProbe
{
    private const int MaxName = 60;
    private const int MaxWidth = 480;
    private const int MaxHeight = 320;
    private const int MaxArea = 100000;
    private const int FallbackWidth = 48;
    private const int FallbackHeight = 32;
    private const int MaxWalkDepth = 16;
    internal const string AreaRole = "Area";
    private static readonly string[] BlockedApps =
    {
        "keepass", "1password", "bitwarden", "dashlane", "lastpass", "enpass", "nordpass", "roboform",
        "keeper", "protonpass", "password", "passcode", "passwd", "pwsafe", "truekey", "terminal", "cmd",
        "powershell", "pwsh", "conhost", "mintty", "putty", "wezterm", "alacritty", "kitty", "xshell",
        "securecrt", "mobaxterm", "tabby", "wsl", "bash", "logonui", "lockapp", "consent", "credential",
        "securityhealth", "bitlocker"
    };

    public static TargetInfo Read(int x, int y)
    {
        try
        {
            var actualPid = WindowPidAt(x, y);
            if (actualPid <= 0) return Fallback(x, y, "");
            var app = AppName(actualPid);
            if (string.IsNullOrWhiteSpace(app) || IsBlockedApp(app)) return Fallback(x, y, app);
            var element = AutomationElement.FromPoint(new Point(x, y));
            if (element is null) return Fallback(x, y, app);
            var cur = element.Current;
            var pid = cur.ProcessId;
            var dsh = IsDshApp(app);
            // Chromium can expose a renderer-owned accessibility tree beneath its main window.
            if (!SameProcess(actualPid, pid) && !(dsh && SameBinary(actualPid, pid)))
                return Fallback(x,y,app);
            AutomationElement? candidate = null;
            var candidateRole = "";
            Rect candidateRect = default;
            var node = element;
            for (int depth = 0; node is not null && depth <= MaxWalkDepth; depth++)
            {
                var info = node.Current;
                if (!SameProcess(pid, info.ProcessId)) return Fallback(x, y, app);
                var role = ShortRole(info.ControlType?.ProgrammaticName);
                // Never inspect names or values while walking; a control may be
                // wrapped by a text child, an overlay or an editable field.
                if (info.IsPassword || IsSensitiveRole(role)) return Fallback(x, y, app);
                if (candidate is null && IsSafeRole(role))
                {
                    var r = info.BoundingRectangle;
                    if (IsSmallRect(r, x, y))
                    {
                        candidate = node;
                        candidateRole = role;
                        candidateRect = r;
                    }
                }
                if (!dsh && candidate is null && !IsWrapperRole(role)) break;
                if (role == "Window" || role == "Document") break;
                if (depth == MaxWalkDepth) break;
                AutomationElement? parent;
                try { parent = TreeWalker.RawViewWalker.GetParent(node); }
                catch { break; }
                if (parent is null) break;
                int parentPid;
                try { parentPid = parent.Current.ProcessId; }
                catch { break; }
                if (!SameProcess(pid, parentPid)) break;
                node = parent;
            }
            if (candidate is not null)
            {
                var name = Truncate(candidate.Current.Name);
                var left = (int)Math.Round(candidateRect.Left);
                var top = (int)Math.Round(candidateRect.Top);
                var width = Math.Max(1, (int)Math.Round(candidateRect.Width));
                var height = Math.Max(1, (int)Math.Round(candidateRect.Height));
                return new TargetInfo(x, y, app, name, candidateRole, left, top, width, height, true);
            }
            return SafeAreaOrReject(x, y, app);
        }
        catch
        {
            return Fallback(x, y, AppNameAt(x, y));
        }
    }

    private static string Truncate(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return "";
        var text = value!.Trim();
        return text.Length <= MaxName ? text : text.Substring(0, MaxName);
    }

    private static string ShortRole(string? role)
    {
        if (string.IsNullOrEmpty(role)) return "";
        const string prefix = "ControlType.";
        return role.StartsWith(prefix, StringComparison.Ordinal) ? role.Substring(prefix.Length) : role;
    }

    private static bool IsSafeRole(string role) =>
        role is "Button" or "CheckBox" or "RadioButton"
            or "MenuItem" or "TabItem" or "Hyperlink";

    private static bool IsWrapperRole(string role) =>
        role is "Text" or "Image" or "Custom" or "Pane";

    internal static bool IsSensitiveRole(string? role)
    {
        var shortRole = ShortRole(role);
        return shortRole is "Edit" or "PasswordEdit" or "ComboBox";
    }

    private static bool IsSmallRect(Rect r, int x, int y)
    {
        if (!double.IsFinite(r.Left) || !double.IsFinite(r.Top) || !double.IsFinite(r.Width) || !double.IsFinite(r.Height)) return false;
        if (r.Width <= 0 || r.Height <= 0 || r.Width > MaxWidth || r.Height > MaxHeight || r.Width * r.Height > MaxArea) return false;
        return x >= r.Left && x <= r.Right && y >= r.Top && y <= r.Bottom;
    }

    private static bool IsBlockedApp(string app)
    {
        foreach (var token in BlockedApps)
            if (app.Contains(token, StringComparison.OrdinalIgnoreCase)) return true;
        return false;
    }

    internal static bool IsDshApp(string? app)
    {
        if (string.IsNullOrWhiteSpace(app)) return false;
        var key = new System.Text.StringBuilder(app!.Length);
        foreach (var c in app)
        {
            if (char.IsLetterOrDigit(c)) key.Append(char.ToLowerInvariant(c));
        }
        var normalized = key.ToString();
        return normalized is "dsh" or "deepseekharness";
    }

    private static bool SameBinary(int first, int second)
    {
        if (first <= 0 || second <= 0) return false;
        try {
            using var a = Process.GetProcessById(first);
            using var b = Process.GetProcessById(second);
            var p = a.MainModule?.FileName;
            return !String.IsNullOrEmpty(p) && p.Equals(b.MainModule?.FileName, StringComparison.OrdinalIgnoreCase);
        } catch { return false; }
    }

    internal static bool SameProcess(int actualPid, int elementPid) =>
        actualPid > 0 && elementPid == actualPid;

    private static string AppName(int pid)
    {
        try
        {
            using var process = Process.GetProcessById(pid);
            return process.ProcessName;
        }
        catch
        {
            return "";
        }
    }

    private static string AppNameAt(int x, int y)
    {
        try
        {
            var pid = WindowPidAt(x, y);
            return pid == 0 ? "" : AppName(pid);
        }
        catch
        {
            return "";
        }
    }

    private static int WindowPidAt(int x, int y)
    {
        try
        {
            var hwnd = WindowFromPoint(new POINT { X = x, Y = y });
            if (hwnd == IntPtr.Zero) return 0;
            GetWindowThreadProcessId(hwnd, out var pid);
            return pid > int.MaxValue ? 0 : (int)pid;
        }
        catch
        {
            return 0;
        }
    }

    internal static TargetInfo SafeAreaOrReject(int x, int y, string app)
    {
        if (!IsDshApp(app) || IsBlockedApp(app)) return Fallback(x, y, app);
        var left = x - FallbackWidth / 2;
        var top = y - FallbackHeight / 2;
        return new TargetInfo(x, y, app, "", AreaRole, left, top, FallbackWidth, FallbackHeight, true);
    }

    private static TargetInfo Fallback(int x, int y, string app)
    {
        var left = x - FallbackWidth / 2;
        var top = y - FallbackHeight / 2;
        return new TargetInfo(x, y, app, "", "", left, top, FallbackWidth, FallbackHeight, false);
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT
    {
        public int X;
        public int Y;
    }

    [DllImport("user32.dll")]
    private static extern IntPtr WindowFromPoint(POINT point);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
}
