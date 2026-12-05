// Screen-grabs an external (non-Playwright) window, e.g. the Selenium Chrome the live bots open, as JPEG frames
// that recorder.splice() later inserts into the demo timeline.
//   const g = await startGrab({ dir, titleMatch: /facebook/i, blurBelow: 130 });
//   ... g.t0 (epoch seconds of first frame) ...
//   await g.stop();  ->  r.splice({ dir, from: g.t0, fps: g.fps })
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import ffmpeg from "ffmpeg-static";
import { chromium } from "playwright";

/** Render the recorder's caption lower-third (same look as overlay.js) to a transparent PNG. */
export async function captionPng({ n, title, text }, out) {
  const b = await chromium.launch({ channel: "chrome" });
  const pg = await b.newPage({ viewport: { width: 1300, height: 220 } });
  const esc = (v) => String(v).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  await pg.setContent(`<body style="margin:0;background:transparent;font-family:'Segoe UI',system-ui"><div id=c style="display:inline-flex;gap:22px;align-items:flex-start;padding:26px 34px 26px 26px;border-radius:26px;background:rgba(17,17,19,.86);color:#F4F2EC;max-width:1180px">
    <span style="flex:none;min-width:60px;height:60px;padding:0 12px;border-radius:16px;background:#CDFF52;color:#141414;display:grid;place-items:center;font:800 28px/1 'Segoe UI'">${esc(n)}</span>
    <div><div style="font:700 36px/1.18 'Segoe UI';letter-spacing:-.01em">${esc(title)}</div><div style="margin-top:8px;font:400 25px/1.4 'Segoe UI';color:rgba(244,242,236,.78)">${esc(text)}</div></div></div></body>`);
  await (await pg.$("#c")).screenshot({ path: out, omitBackground: true });
  await b.close();
}

const PS = `
Add-Type @"
using System; using System.Runtime.InteropServices; using System.Text;
public class W {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc p, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
}
"@
[W]::SetProcessDPIAware() | Out-Null
$re = $env:TITLE_RE
$found = $null
[W]::EnumWindows({ param($h,$l)
  if ([W]::IsWindowVisible($h)) {
    $sb = New-Object System.Text.StringBuilder 512
    [W]::GetWindowText($h,$sb,512) | Out-Null
    $t = $sb.ToString()
    if ($t -match $re -and $t -match 'Chrome') { $r = New-Object W+RECT; [W]::GetWindowRect($h,[ref]$r) | Out-Null; $script:found = "$($r.L),$($r.T),$($r.R),$($r.B),$t" }
  }
  return $true }, [IntPtr]::Zero) | Out-Null
if ($found) { $found }
`;

/** Find the bounds of a visible Chrome window whose title matches. Returns {x,y,w,h,title} or null. */
export function findWindow(titleRe) {
  const r = spawnSync("powershell", ["-NoProfile", "-Command", PS], { env: { ...process.env, TITLE_RE: titleRe.source }, encoding: "utf8" });
  const line = (r.stdout || "").trim().split(/\r?\n/).filter(Boolean).pop();
  if (!line) return null;
  const [l, t, rr, b, ...title] = line.split(",");
  return { x: +l, y: +t, w: +rr - +l, h: +b - +t, title: title.join(",") };
}

export async function waitForWindow(titleRe, ms = 120000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const w = findWindow(titleRe);
    if (w && w.w > 600) return w;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("window not found: " + titleRe);
}

/**
 * @param dir          where numbered jpgs go (emptied first)
 * @param win          rect from findWindow (x,y,w,h); captured and scaled to 1920x1080
 * @param blur         [{x,y,w,h}] boxes in window-relative pixels to blur (privacy); applied before scaling
 * @param caption      optional { png } lower-third image (see captionPng) overlaid bottom-left
 */
export async function startGrab({ dir, win, blur = [], caption, fps = 15 }) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const ev = (n) => n - (n % 2);
  const parts = [`crop=${ev(win.w)}:${ev(win.h)}:${win.x}:${win.y}`, "scale=1920:1080:flags=lanczos", "format=yuv420p"];
  let g = `[0:v]${parts.join(",")}[v0]`;
  const sx = 1920 / ev(win.w), sy = 1080 / ev(win.h);
  blur.forEach((b, i) => {
    const x = Math.round(b.x * sx), y = Math.round(b.y * sy), w = Math.round(b.w * sx), h = Math.round(b.h * sy);
    g += `;[v${i}]split=2[a${i}][b${i}];[b${i}]crop=${w}:${h}:${x}:${y},boxblur=28:4[bl${i}];[a${i}][bl${i}]overlay=${x}:${y}[v${i + 1}]`;
  });
  let last = `v${blur.length}`;
  if (caption) {
    g += `;[${last}][1:v]overlay=56:main_h-52-overlay_h:format=auto[vc]`;
    last = "vc";
  }
  const args = ["-hide_banner", "-loglevel", process.env.GRAB_LOG || "error", "-f", "gdigrab", "-framerate", String(fps), "-draw_mouse", "0", "-i", "desktop", ...(caption ? ["-i", caption.png] : []),
    "-filter_complex", g, "-map", `[${last}]`, "-q:v", "3", "-r", String(fps), path.join(dir, "%05d.jpg")];
  const p = spawn(ffmpeg, ["-y", ...args], { stdio: ["pipe", "inherit", "inherit"] });
  p.on("exit", (c) => { if (process.env.GRAB_LOG) console.log("grab exit", c); });
  for (let i = 0; i < 100 && !existsSync(path.join(dir, "00001.jpg")); i++) await new Promise((r) => setTimeout(r, 100));
  const t0 = Date.now() / 1000;
  return {
    t0, fps, dir,
    async stop() {
      if (p.exitCode === null) { p.stdin.write("q"); await Promise.race([new Promise((r) => p.on("close", r)), new Promise((r) => setTimeout(() => { p.kill(); r(); }, 8000))]); }
      return readdirSync(dir).filter((f) => f.endsWith(".jpg")).length;
    },
  };
}
