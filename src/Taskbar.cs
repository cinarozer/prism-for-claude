// Gives another process's windows their own taskbar identity and icon.
// Compiled on your PC by PowerShell (Add-Type). No binaries are shipped.
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class PrismTaskbar
{
    delegate bool EnumProc(IntPtr hwnd, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr l);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowTextLength(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr LoadImage(IntPtr inst, string name, uint type, int cx, int cy, uint flags);
    [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, IntPtr l, uint flags, uint ms, out IntPtr result);

    [StructLayout(LayoutKind.Sequential, Pack = 4)] struct PROPERTYKEY { public Guid fmtid; public uint pid; }
    [StructLayout(LayoutKind.Explicit)] struct PROPVARIANT
    {
        [FieldOffset(0)] public ushort vt;
        [FieldOffset(8)] public IntPtr p;
        [FieldOffset(16)] public IntPtr pad;
    }

    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyStore
    {
        [PreserveSig] int GetCount(out uint count);
        [PreserveSig] int GetAt(uint i, out PROPERTYKEY key);
        [PreserveSig] int GetValue(ref PROPERTYKEY key, out PROPVARIANT value);
        [PreserveSig] int SetValue(ref PROPERTYKEY key, ref PROPVARIANT value);
        [PreserveSig] int Commit();
    }

    [DllImport("shell32.dll")] static extern int SHGetPropertyStoreForWindow(IntPtr h, ref Guid iid, out IPropertyStore store);
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHGetPropertyStoreFromParsingName(string path, IntPtr bc, int flags, ref Guid iid, out IPropertyStore store);

    static void Set(IPropertyStore store, uint pid, string value)
    {
        var key = new PROPERTYKEY { fmtid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"), pid = pid };
        var v = new PROPVARIANT { vt = 31, p = Marshal.StringToCoTaskMemUni(value) };
        store.SetValue(ref key, ref v);
        Marshal.FreeCoTaskMem(v.p);
    }

    // The shortcut and the window share one ID, so a pinned shortcut and the running app are one button.
    public static bool SetShortcutId(string lnk, string appId)
    {
        var iid = typeof(IPropertyStore).GUID;
        IPropertyStore store;
        if (SHGetPropertyStoreFromParsingName(lnk, IntPtr.Zero, 2, ref iid, out store) != 0) return false;
        Set(store, 5, appId);
        int hr = store.Commit();
        Marshal.ReleaseComObject(store);
        return hr == 0;
    }

    static readonly Dictionary<string, IntPtr[]> icons = new Dictionary<string, IntPtr[]>();

    // Turns the coloured pixels of a picture into another colour. White stays white.
    public static void Recolor(System.Drawing.Bitmap picture, System.Drawing.Color to)
    {
        double hue = to.GetHue() / 360.0, strength = to.GetSaturation() / 0.65, shade = to.GetBrightness() - 0.60;
        for (int y = 0; y < picture.Height; y++)
            for (int x = 0; x < picture.Width; x++)
            {
                var c = picture.GetPixel(x, y);
                double s = c.GetSaturation(), l = c.GetBrightness();
                if (c.A == 0 || s < 0.2) continue;
                if (l < 0.75) l = Math.Max(0, Math.Min(1, l + shade));
                s = Math.Min(1, s * strength);
                double q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
                picture.SetPixel(x, y, System.Drawing.Color.FromArgb(c.A, Part(p, q, hue + 1.0 / 3), Part(p, q, hue), Part(p, q, hue - 1.0 / 3)));
            }
    }

    static int Part(double p, double q, double t)
    {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        double v = t < 1.0 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2.0 / 3 ? p + (q - p) * (2.0 / 3 - t) * 6 : p;
        return (int)Math.Round(v * 255);
    }

    // Returns how many windows of this process were dressed.
    public static int Dress(int processId, string appId, string icon, string name, string relaunch)
    {
        IntPtr[] handles;
        if (!icons.TryGetValue(icon, out handles))
        {
            handles = new[] { LoadImage(IntPtr.Zero, icon, 1, 16, 16, 0x10), LoadImage(IntPtr.Zero, icon, 1, 256, 256, 0x10) };
            icons[icon] = handles;
        }
        int count = 0;
        EnumWindows((h, l) =>
        {
            uint pid;
            GetWindowThreadProcessId(h, out pid);
            if (pid != processId || !IsWindowVisible(h) || GetWindow(h, 4) != IntPtr.Zero || GetWindowTextLength(h) == 0) return true;
            var iid = typeof(IPropertyStore).GUID;
            IPropertyStore store;
            if (SHGetPropertyStoreForWindow(h, ref iid, out store) != 0) return true;
            Set(store, 2, relaunch);
            Set(store, 3, icon + ",0");
            Set(store, 4, name);
            Set(store, 5, appId);
            Marshal.ReleaseComObject(store);
            IntPtr r;
            SendMessageTimeout(h, 0x80, (IntPtr)0, handles[0], 2, 500, out r);
            SendMessageTimeout(h, 0x80, (IntPtr)1, handles[1], 2, 500, out r);
            count++;
            return true;
        }, IntPtr.Zero);
        return count;
    }
}
