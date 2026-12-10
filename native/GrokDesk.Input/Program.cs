using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace GrokDesk.Input;

internal static class Program
{
    private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = false };

    private static int Main()
    {
        try { Console.OutputEncoding = Encoding.UTF8; } catch { }
        Native.SetDpiAwareness();

        AppDomain.CurrentDomain.ProcessExit += (_, _) => SafeRelease();
        AppDomain.CurrentDomain.UnhandledException += (_, _) => SafeRelease();
        Console.CancelKeyPress += (_, _) => SafeRelease();

        WriteLog("input-host started");

        string? line;
        while ((line = Console.ReadLine()) is not null)
        {
            if (line.Length == 0) continue;
            try
            {
                Handle(line);
            }
            catch (Exception error)
            {
                WriteResponse(new
                {
                    id = 0,
                    ok = false,
                    error = new { code = "E_INTERNAL", message = error.Message }
                });
            }
        }

        SafeRelease();
        WriteLog("input-host stopped");
        return 0;
    }

    private static void SafeRelease()
    {
        try { Input.ReleaseAll(); } catch { }
    }

    private static void WriteLog(string message)
    {
        try
        {
            var directory = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "GrokDesk");
            Directory.CreateDirectory(directory);
            File.AppendAllText(
                Path.Combine(directory, "input-host.log"),
                $"{DateTime.Now:O} {message}{Environment.NewLine}");
        }
        catch { }
    }

    private static void WriteResponse(object payload)
    {
        var json = JsonSerializer.Serialize(payload, JsonOptions);
        Console.Out.WriteLine(json);
        Console.Out.Flush();
    }

    private static void Handle(string line)
    {
        using var document = JsonDocument.Parse(line);
        var root = document.RootElement;

        var id = root.TryGetProperty("id", out var idElement) && idElement.ValueKind == JsonValueKind.Number
            ? idElement.GetInt64()
            : 0;
        var command = root.TryGetProperty("cmd", out var commandElement) ? commandElement.GetString() ?? "" : "";
        var hasArgs = root.TryGetProperty("args", out var args) && args.ValueKind == JsonValueKind.Object;

        var watch = Stopwatch.StartNew();
        try
        {
            object result = command switch
            {
                "ping" => new { pong = true, version = "0.1.0" },
                "screen.info" => Screen.Info(),
                "screen.capture" => Capture(args, hasArgs),
                "input.move" => Move(args),
                "input.click" => Click(args),
                "input.type" => TypeText(args),
                "input.key" => PressKey(args),
                "input.scroll" => Scroll(args),
                "input.release_all" => ReleaseAll(),
                "cursor.get" => Input.Cursor(),
                "window.active" => WindowActive(),
                "window.focus" => WindowFocus(args),
                _ => throw new CommandException("E_UNKNOWN", $"unknown command '{command}'")
            };

            WriteResponse(new { id, ok = true, result, elapsedMs = watch.ElapsedMilliseconds });
        }
        catch (CommandException error)
        {
            WriteResponse(new { id, ok = false, error = new { code = error.Code, message = error.Message }, elapsedMs = watch.ElapsedMilliseconds });
        }
        catch (Exception error)
        {
            WriteResponse(new { id, ok = false, error = new { code = "E_FAILED", message = error.Message }, elapsedMs = watch.ElapsedMilliseconds });
        }
    }

    private static object Capture(JsonElement args, bool hasArgs)
    {
        var directory = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "GrokDesk",
            "shots");
        Directory.CreateDirectory(directory);
        var path = Path.Combine(directory, $"shot-{DateTime.UtcNow:yyyyMMdd-HHmmss-fff}.png");
        var monitor = hasArgs && args.TryGetProperty("monitor", out var m) ? m.GetString() : null;

        var info = Screen.Capture(path, monitor);
        return new
        {
            path = info.Path,
            width = info.Width,
            height = info.Height,
            scale = info.Scale,
            originX = info.OriginX,
            originY = info.OriginY,
            monitorCount = info.MonitorCount,
            monitor = info.Monitor,
            bytes = info.Bytes
        };
    }

    private static object Move(JsonElement args)
    {
        var x = RequireInt(args, "x");
        var y = RequireInt(args, "y");
        Input.Move(x, y);
        return new { x, y };
    }

    private static object Click(JsonElement args)
    {
        var button = args.TryGetProperty("button", out var b) ? b.GetString() ?? "left" : "left";
        var hold = args.TryGetProperty("hold", out var h) && h.ValueKind == JsonValueKind.True;
        var mods = ReadMods(args);

        void Body()
        {
            if (args.TryGetProperty("x", out _) && args.TryGetProperty("y", out _))
            {
                Input.Move(RequireInt(args, "x"), RequireInt(args, "y"));
                Thread.Sleep(20);
            }
            Input.Click(button, hold);
        }

        if (mods.Count > 0) Input.Modifiers(mods, Body);
        else Body();

        return new { button, hold, mods };
    }

    private static object TypeText(JsonElement args)
    {
        var text = args.TryGetProperty("text", out var t) ? t.GetString() ?? "" : "";
        if (text.Length == 0) return new { typed = 0 };
        Input.Type(text);
        return new { typed = text.Length };
    }

    private static object PressKey(JsonElement args)
    {
        var keys = new List<string>();
        if (args.TryGetProperty("keys", out var keysElement) && keysElement.ValueKind == JsonValueKind.Array)
        {
            foreach (var key in keysElement.EnumerateArray())
            {
                var name = key.GetString();
                if (!string.IsNullOrWhiteSpace(name)) keys.Add(name.Trim().ToLowerInvariant());
            }
        }
        else if (args.TryGetProperty("key", out var single) && single.ValueKind == JsonValueKind.String)
        {
            keys.Add((single.GetString() ?? "").Trim().ToLowerInvariant());
        }

        var mods = ReadMods(args);
        if (keys.Count == 0 && mods.Count == 0) return new { pressed = Array.Empty<string>() };

        void Body()
        {
            foreach (var key in keys)
            {
                Input.Key(key);
                Thread.Sleep(24);
            }
        }

        if (mods.Count > 0) Input.Modifiers(mods, Body);
        else Body();

        return new { pressed = keys, mods };
    }

    private static object Scroll(JsonElement args)
    {
        var dx = args.TryGetProperty("dx", out var x) && x.ValueKind == JsonValueKind.Number ? x.GetInt32() : 0;
        var dy = args.TryGetProperty("dy", out var y) && y.ValueKind == JsonValueKind.Number ? y.GetInt32() : 0;
        Input.Scroll(dx, dy);
        return new { dx, dy };
    }

    private static object ReleaseAll()
    {
        Input.ReleaseAll();
        return new { released = true };
    }

    private static object WindowActive()
    {
        var (handle, pid) = Native.ForegroundWindow();
        return new { handle = handle.ToInt64(), pid = (int)pid };
    }

    private static object WindowFocus(JsonElement args)
    {
        var pid = RequireInt(args, "pid");
        var handle = new IntPtr(args.TryGetProperty("handle", out var h) && h.ValueKind == JsonValueKind.Number ? h.GetInt64() : 0);
        if (handle != IntPtr.Zero) Native.BringToFront(handle);
        return new { pid, focused = handle != IntPtr.Zero };
    }

    private static List<string> ReadMods(JsonElement args)
    {
        var mods = new List<string>();
        if (!args.TryGetProperty("mods", out var element) || element.ValueKind != JsonValueKind.Array) return mods;
        foreach (var item in element.EnumerateArray())
        {
            var name = item.GetString();
            if (!string.IsNullOrWhiteSpace(name)) mods.Add(name.Trim().ToLowerInvariant());
        }
        return mods;
    }

    private static int RequireInt(JsonElement args, string name)
    {
        if (!args.TryGetProperty(name, out var element)) throw new CommandException("E_ARGS", $"missing '{name}'");
        if (element.ValueKind == JsonValueKind.Number) return element.GetInt32();
        if (element.ValueKind == JsonValueKind.String && int.TryParse(element.GetString(), out var parsed)) return parsed;
        throw new CommandException("E_ARGS", $"'{name}' must be a number");
    }

    private sealed class CommandException : Exception
    {
        public string Code { get; }
        public CommandException(string code, string message) : base(message) => Code = code;
    }
}
