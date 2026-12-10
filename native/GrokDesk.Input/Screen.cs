using System.Drawing;
using System.Drawing.Imaging;

namespace GrokDesk.Input;

internal sealed record CaptureInfo(
    string Path,
    int Width,
    int Height,
    double Scale,
    int OriginX,
    int OriginY,
    int MonitorCount,
    string Monitor,
    int Bytes);

internal static class Screen
{
    private static IntPtr SelectMonitor(string? monitor)
    {
        if (string.Equals(monitor, "primary", StringComparison.OrdinalIgnoreCase))
        {
            var primary = Native.PrimaryMonitor();
            if (primary != IntPtr.Zero) return primary;
        }

        var cursor = new POINT();
        Native.GetCursorPos(out cursor);
        var near = Native.MonitorForPoint(cursor.X, cursor.Y);
        if (near != IntPtr.Zero) return near;

        var monitors = Native.Monitors();
        return monitors.Count > 0 ? monitors[0] : IntPtr.Zero;
    }

    public static CaptureInfo Capture(string path, string? monitor)
    {
        var handle = SelectMonitor(monitor);
        RECT rect;
        if (handle != IntPtr.Zero && Native.TryGetMonitorInfo(handle, out var info))
        {
            rect = info.rcMonitor;
        }
        else
        {
            rect = Native.VirtualScreen();
        }

        if (rect.Width <= 0 || rect.Height <= 0)
        {
            throw new InvalidOperationException("no display to capture");
        }

        var directory = Path.GetDirectoryName(path);
        if (!string.IsNullOrEmpty(directory)) Directory.CreateDirectory(directory);

        using (var bitmap = new Bitmap(rect.Width, rect.Height, PixelFormat.Format32bppArgb))
        {
            using (var graphics = Graphics.FromImage(bitmap))
            {
                graphics.CopyFromScreen(rect.Left, rect.Top, 0, 0, new Size(rect.Width, rect.Height), CopyPixelOperation.SourceCopy);
            }
            bitmap.Save(path, ImageFormat.Png);
        }

        var bytes = new FileInfo(path).Exists ? (int)new FileInfo(path).Length : 0;
        var label = string.Equals(monitor, "virtual", StringComparison.OrdinalIgnoreCase) ? "virtual" : "monitor";

        return new CaptureInfo(
            Path: path,
            Width: rect.Width,
            Height: rect.Height,
            Scale: Native.MonitorScale(handle),
            OriginX: rect.Left,
            OriginY: rect.Top,
            MonitorCount: Math.Max(1, Native.Monitors().Count),
            Monitor: label,
            Bytes: bytes);
    }

    public static object Info()
    {
        var handle = SelectMonitor(null);
        var rect = handle != IntPtr.Zero && Native.TryGetMonitorInfo(handle, out var info) ? info.rcMonitor : Native.VirtualScreen();
        var cursor = new POINT();
        Native.GetCursorPos(out cursor);
        return new
        {
            width = rect.Width,
            height = rect.Height,
            scale = Native.MonitorScale(handle),
            originX = rect.Left,
            originY = rect.Top,
            monitorCount = Math.Max(1, Native.Monitors().Count),
            cursorX = cursor.X,
            cursorY = cursor.Y,
            virtualWidth = Native.VirtualScreen().Width,
            virtualHeight = Native.VirtualScreen().Height
        };
    }
}
