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
            var element = AutomationElement.FromPoint(new Point(x, y));
            if (element is null) return Fallback(x, y, AppNameAt(x, y));
            var cur = element.Current;
            var pid = cur.ProcessId;
            var app = pid > 0 ? AppName(pid) : AppNameAt(x, y);
            if (string.IsNullOrWhiteSpace(app) || IsBlockedApp(app)) return Fallback(x, y, app);
            var role = cur.ControlType?.ProgrammaticName ?? "";
            // A button's label or glyph can be the deepest accessible object.
            // Do not read the child text or cross a field, document or application boundary.
            for (int n = 0; n < 3 && !IsSafeRole(role); n++)
            {
                if (cur.IsPassword || role is not ("ControlType.Text" or "ControlType.Image" or "ControlType.Custom" or "ControlType.Pane"))
                    return Fallback(x, y, app);
                var parent = TreeWalker.RawViewWalker.GetParent(element);
                if (parent is null || parent.Current.ProcessId != pid) return Fallback(x, y, app);
                element = parent;
                cur = element.Current;
                role = cur.ControlType?.ProgrammaticName ?? "";
            }
            var rect = cur.BoundingRectangle;
            if (cur.IsPassword || !IsSafeRole(role) || !IsSmallRect(rect, x, y))
                return Fallback(x, y, app);
            var name = Truncate(cur.Name);
            var left = (int)Math.Round(rect.Left);
            var top = (int)Math.Round(rect.Top);
            var width = Math.Max(1, (int)Math.Round(rect.Width));
            var height = Math.Max(1, (int)Math.Round(rect.Height));
            if (role.StartsWith("ControlType.", StringComparison.Ordinal))
                role = role.Substring("ControlType.".Length);
            return new TargetInfo(x, y, app, name, role, left, top, width, height, true);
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

    private static bool IsSafeRole(string role) =>
        role is "ControlType.Button" or "ControlType.CheckBox" or "ControlType.RadioButton"
            or "ControlType.MenuItem" or "ControlType.TabItem" or "ControlType.Hyperlink";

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
            var hwnd = WindowFromPoint(new POINT { X = x, Y = y });
            if (hwnd == IntPtr.Zero) return "";
            GetWindowThreadProcessId(hwnd, out var pid);
            return pid == 0 ? "" : AppName((int)pid);
        }
        catch
        {
            return "";
        }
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
