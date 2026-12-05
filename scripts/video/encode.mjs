// Turns timestamped screencast frames into the three site assets:
//   demo.mp4  1920x1080 H.264, constant 30 fps (frames held for their real on-screen time)
//   loop.mp4  short silent 1280x720 clip between the "loopStart" / "loopEnd" marks
//   poster.jpg 1600px still at the "poster" mark (or the middle of the loop)
import { spawnSync } from "node:child_process";
import { readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import ffmpeg from "ffmpeg-static";

const run = (args) => {
  const r = spawnSync(ffmpeg, ["-y", "-hide_banner", "-loglevel", "error", ...args], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg failed: " + args.join(" "));
};
const mb = (f) => (statSync(f).size / 1048576).toFixed(1) + " MB";

/** Blur boxes, each { x, y, w, h, from?, to? } in output pixels / seconds. */
function blurFilter(regions) {
  if (!regions.length) return { graph: "[0:v]scale=1920:1080,format=yuv420p[out]", label: "out" };
  const parts = ["[0:v]scale=1920:1080,format=yuv420p[v0]"];
  regions.forEach((r, i) => {
    const when = r.from != null || r.to != null ? `:enable='between(t,${r.from ?? 0},${r.to ?? 1e6})'` : "";
    parts.push(`[v${i}]split=2[a${i}][b${i}]`);
    parts.push(`[b${i}]crop=${r.w}:${r.h}:${r.x}:${r.y},boxblur=24:3[bl${i}]`);
    parts.push(`[a${i}][bl${i}]overlay=${r.x}:${r.y}${when}[v${i + 1}]`);
  });
  return { graph: parts.join(";"), label: `v${regions.length}` };
}

/**
 * Replace the captured frames in [from, to) (epoch seconds) with externally captured JPEGs (e.g. a gdigrab clip of a bot window),
 * played at `fps` (set it above the capture rate to speed the clip up). Everything after `to` is shifted earlier to close the gap.
 * Returns the new frames and a function that maps an original epoch time to the spliced timeline.
 */
function applySplices(frames, splices, tEnd, marks) {
  const sorted = [...splices].sort((a, b) => a.from - b.from);
  const shifts = []; // {at, delta}
  let out = frames;
  for (const s of sorted) {
    const files = readdirSync(s.dir).filter((f) => f.endsWith(".jpg")).sort();
    const play = files.length / s.fps;
    const delta = (s.to - s.from) - play; // seconds removed from the timeline
    out = out.filter((f) => f.t < s.from || f.t >= s.to);
    out = out.map((f) => (f.t >= s.to ? { ...f, t: f.t - delta } : f));
    out.push(...files.map((f, i) => ({ f: path.join(s.dir, f), t: s.from + i / s.fps })));
    out.sort((a, b) => a.t - b.t);
    shifts.push({ at: s.to, delta });
  }
  const map = (t) => shifts.reduce((acc, s) => (t >= s.at ? acc - s.delta : acc), t);
  return { frames: out, tEnd: map(tEnd), marks: Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, map(v)])) };
}

export function encode({ frames: rawFrames, tEnd: rawEnd, marks: rawMarks, out, work, blur = [], splices = [], loopSpeed = 1, crf = 20 }) {
  if (!rawFrames.length) throw new Error("no frames captured");
  const { frames, tEnd, marks } = applySplices(rawFrames, splices, rawEnd, rawMarks);
  const t0 = frames[0].t;
  const lines = [];
  frames.forEach((f, i) => {
    const next = i + 1 < frames.length ? frames[i + 1].t : tEnd;
    lines.push(`file '${f.f.replace(/\\/g, "/")}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
  });
  lines.push(`file '${frames.at(-1).f.replace(/\\/g, "/")}'`); // concat demuxer needs the last file twice
  const list = path.join(work, "frames.txt");
  writeFileSync(list, lines.join("\n"));

  const demo = path.join(out, "demo.mp4");
  const { graph, label } = blurFilter(blur);
  run(["-f", "concat", "-safe", "0", "-i", list, "-filter_complex", `${graph};[${label}]fps=30[final]`, "-map", "[final]",
    "-an", "-c:v", "libx264", "-preset", "slow", "-crf", String(crf), "-pix_fmt", "yuv420p", "-movflags", "+faststart", demo]);

  const rel = (name) => (marks[name] != null ? Math.max(0, marks[name] - t0) : null);
  const duration = tEnd - t0;
  const ls = rel("loopStart") ?? Math.max(0, duration / 2 - 5);
  const le = rel("loopEnd") ?? Math.min(duration, ls + 10);
  const loop = path.join(out, "loop.mp4");
  run(["-ss", ls.toFixed(3), "-to", le.toFixed(3), "-i", demo, "-vf", `setpts=PTS/${loopSpeed},scale=1280:-2,fps=30`,
    "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", loop]);

  const pt = rel("poster") ?? (ls + le) / 2;
  const poster = path.join(out, "poster.jpg");
  run(["-ss", pt.toFixed(3), "-i", demo, "-frames:v", "1", "-vf", "scale=1600:-2", "-q:v", "3", poster]);

  return { duration: +duration.toFixed(1), loop: [+ls.toFixed(1), +le.toFixed(1)], demo: mb(demo), loopSize: mb(loop), poster: mb(poster) };
}
