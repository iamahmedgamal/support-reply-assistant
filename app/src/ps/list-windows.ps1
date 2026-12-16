param([string]$OutFile)

$ErrorActionPreference = 'Stop'
$res = @{ ok = $false; stage = 'start'; windows = @(); error = $null }

try {
  $code = @'
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public class BxWin {
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowTextW(IntPtr h, StringBuilder s, int c);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassNameW(IntPtr h, StringBuilder s, int c);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();

  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

  public class Info {
    public long hwnd;
    public long pid;
    public string title;
    public string cls;
    public int left;
    public int top;
    public int width;
    public int height;
    public bool foreground;
  }

  public static List<Info> List() {
    var outp = new List<Info>();
    IntPtr fg = GetForegroundWindow();
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      if (!IsWindowVisible(h)) return true;
      var sb = new StringBuilder(512);
      GetWindowTextW(h, sb, 512);
      string title = sb.ToString();
      if (title.Length == 0) return true;
      var cb = new StringBuilder(256);
      GetClassNameW(h, cb, 256);
      uint pid = 0;
      GetWindowThreadProcessId(h, out pid);
      RECT r;
      GetWindowRect(h, out r);
      int w = r.Right - r.Left;
      int ht = r.Bottom - r.Top;
      if (w < 200 || ht < 200) return true;
      var i = new Info();
      i.hwnd = h.ToInt64();
      i.pid = (long)pid;
      i.title = title;
      i.cls = cb.ToString();
      i.left = r.Left;
      i.top = r.Top;
      i.width = w;
      i.height = ht;
      i.foreground = (h == fg);
      outp.Add(i);
      return true;
    }, IntPtr.Zero);
    return outp;
  }
}
'@
  Add-Type -TypeDefinition $code -Language CSharp | Out-Null
  $res.stage = 'enum'
  $all = [BxWin]::List()
  $list = New-Object System.Collections.ArrayList
  foreach ($w in $all) {
    $proc = $null
    try { $proc = (Get-Process -Id $w.pid -ErrorAction Stop).ProcessName } catch { $proc = '' }
    if ($proc -match 'chrome|msedge|brave|opera|vivaldi|chromium') {
      $list.Add([pscustomobject]@{
        hwnd = $w.hwnd; pid = $w.pid; process = $proc; title = $w.title; cls = $w.cls;
        left = $w.left; top = $w.top; width = $w.width; height = $w.height; foreground = $w.foreground
      }) | Out-Null
    }
  }
  $res.windows = @($list)
  $res.ok = $true
  $res.stage = 'done'
} catch {
  $res.ok = $false
  $res.error = $_.Exception.Message
} finally {
  $json = $res | ConvertTo-Json -Depth 6 -Compress
  [System.IO.File]::WriteAllText($OutFile, $json, (New-Object System.Text.UTF8Encoding($false)))
}
