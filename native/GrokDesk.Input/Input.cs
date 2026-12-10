using System.Runtime.InteropServices;

namespace GrokDesk.Input;

[StructLayout(LayoutKind.Sequential)]
internal struct MOUSEINPUT
{
    public int dx;
    public int dy;
    public uint mouseData;
    public uint dwFlags;
    public uint time;
    public IntPtr dwExtraInfo;
}

[StructLayout(LayoutKind.Sequential)]
internal struct KEYBDINPUT
{
    public ushort wVk;
    public ushort wScan;
    public uint dwFlags;
    public uint time;
    public IntPtr dwExtraInfo;
}

[StructLayout(LayoutKind.Explicit)]
internal struct INPUTUNION
{
    [FieldOffset(0)] public MOUSEINPUT mi;
    [FieldOffset(0)] public KEYBDINPUT ki;
}

[StructLayout(LayoutKind.Sequential)]
internal struct INPUT
{
    public uint type;
    public INPUTUNION u;
}

internal static class Input
{
    private static readonly HashSet<byte> HeldKeys = new();
    private static readonly HashSet<string> HeldButtons = new();
    private static readonly object Gate = new();

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint count, INPUT[] inputs, int size);

    public static void Move(int x, int y)
    {
        lock (Gate)
        {
            Native.SetCursorPos(x, y);
        }
    }

    public static void Click(string button, bool hold)
    {
        lock (Gate)
        {
            var (down, up) = button switch
            {
                "right" => (Native.MOUSEEVENTF_RIGHTDOWN, Native.MOUSEEVENTF_RIGHTUP),
                "middle" => (Native.MOUSEEVENTF_MIDDLEDOWN, Native.MOUSEEVENTF_MIDDLEUP),
                _ => (Native.MOUSEEVENTF_LEFTDOWN, Native.MOUSEEVENTF_LEFTUP)
            };

            Native.mouse_event(down, 0, 0, 0, IntPtr.Zero);
            if (hold)
            {
                HeldButtons.Add(button);
            }
            else
            {
                Thread.Sleep(12);
                Native.mouse_event(up, 0, 0, 0, IntPtr.Zero);
            }
        }
    }

    public static void Type(string text)
    {
        lock (Gate)
        {
            var inputs = new List<INPUT>(text.Length * 2);
            foreach (var character in text)
            {
                inputs.Add(UnicodeKey(character, 0));
                inputs.Add(UnicodeKey(character, Native.KEYEVENTF_KEYUP));
            }
            if (inputs.Count > 0)
            {
                SendInput((uint)inputs.Count, inputs.ToArray(), Marshal.SizeOf<INPUT>());
            }
        }
    }

    private static INPUT UnicodeKey(char character, uint flags) => new()
    {
        type = Native.INPUT_KEYBOARD,
        u = new INPUTUNION
        {
            ki = new KEYBDINPUT
            {
                wVk = 0,
                wScan = character,
                dwFlags = Native.KEYEVENTF_UNICODE | flags,
                time = 0,
                dwExtraInfo = IntPtr.Zero
            }
        }
    };

    public static void Key(string name)
    {
        var vk = Native.VirtualKey(name);
        if (vk == 0) throw new ArgumentException($"unknown key '{name}'");
        lock (Gate)
        {
            Native.keybd_event(vk, 0, 0, IntPtr.Zero);
            Thread.Sleep(14);
            Native.keybd_event(vk, 0, Native.KEYEVENTF_KEYUP, IntPtr.Zero);
        }
    }

    public static void Modifiers(IEnumerable<string> mods, Action body)
    {
        var pressed = new List<byte>();
        lock (Gate)
        {
            foreach (var mod in mods)
            {
                var vk = Native.VirtualKey(mod);
                if (vk == 0) continue;
                Native.keybd_event(vk, 0, 0, IntPtr.Zero);
                pressed.Add(vk);
                HeldKeys.Add(vk);
            }
        }

        try
        {
            body();
        }
        finally
        {
            lock (Gate)
            {
                foreach (var vk in Enumerable.Reverse(pressed))
                {
                    Native.keybd_event(vk, 0, Native.KEYEVENTF_KEYUP, IntPtr.Zero);
                    HeldKeys.Remove(vk);
                }
            }
        }
    }

    public static void Scroll(int dx, int dy)
    {
        lock (Gate)
        {
            if (dy != 0) Native.mouse_event(Native.MOUSEEVENTF_WHEEL, 0, 0, dy * 120, IntPtr.Zero);
            if (dx != 0) Native.mouse_event(Native.MOUSEEVENTF_HWHEEL, 0, 0, dx * 120, IntPtr.Zero);
        }
    }

    public static void ReleaseAll()
    {
        lock (Gate)
        {
            foreach (var vk in HeldKeys.ToArray())
            {
                Native.keybd_event(vk, 0, Native.KEYEVENTF_KEYUP, IntPtr.Zero);
            }
            HeldKeys.Clear();

            foreach (var button in HeldButtons.ToArray())
            {
                Native.mouse_event(button switch
                {
                    "right" => Native.MOUSEEVENTF_RIGHTUP,
                    "middle" => Native.MOUSEEVENTF_MIDDLEUP,
                    _ => Native.MOUSEEVENTF_LEFTUP
                }, 0, 0, 0, IntPtr.Zero);
            }
            HeldButtons.Clear();

            foreach (var vk in new byte[] { 0x10, 0x11, 0x12, 0x5B, 0x5C })
            {
                Native.keybd_event(vk, 0, Native.KEYEVENTF_KEYUP, IntPtr.Zero);
            }
        }
    }

    public static object Cursor()
    {
        var point = new POINT();
        Native.GetCursorPos(out point);
        return new { x = point.X, y = point.Y };
    }
}
