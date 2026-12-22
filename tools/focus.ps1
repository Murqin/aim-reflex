# The engine stops rendering while its window is covered (the Asset Browser opens on top of it in tools mode),
# so screenshots need the game window in front.
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public static class Win {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
}
"@
$ids = @(Get-Process cs2 -ErrorAction Stop | ForEach-Object Id)
[void][Win]::EnumWindows({ param($h, $l)
    $owner = 0; [void][Win]::GetWindowThreadProcessId($h, [ref]$owner)
    if ($ids -contains $owner -and [Win]::IsWindowVisible($h)) {
        $c = New-Object Text.StringBuilder 256; [void][Win]::GetClassName($h, $c, 256)
        if ("$c" -eq "SDL_app") { $script:game = $h }
        elseif ("$c" -like "Qt*") { [void][Win]::ShowWindow($h, 6) }
    }
    $true }, [IntPtr]::Zero)
if (-not $game) { throw "CS2 game window not found." }
[void][Win]::ShowWindow($game, 9)
[void][Win]::SetForegroundWindow($game)
"focused: $([Win]::GetForegroundWindow() -eq $game)"
