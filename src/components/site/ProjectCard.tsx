import Link from "next/link";
import type { Project } from "@/content/projects";
import { pad } from "@/lib/format";

export const CAT_CLASS: Record<Project["category"], string> = {
  "AI / ML": "cat-ai",
  Systems: "cat-sys",
  "Full-stack": "cat-full",
  Automation: "cat-auto",
};

/** The animated "voice" visual stands in for projects without a demo video. */
export function VoiceVisual({ large = false, quote }: { large?: boolean; quote: string }) {
  return (
    <div className={`voice${large ? " lg" : ""}`}>
      <div>
        <p className="q">{quote}</p>
        <div className="wave" aria-hidden="true">
          {Array.from({ length: 14 }, (_, k) => <i key={k} style={{ animationDelay: `${(k % 7) * -0.13}s` }} />)}
        </div>
      </div>
    </div>
  );
}

export default function ProjectCard({ p, i, big = false }: { p: Project; i: number; big?: boolean }) {
  return (
    <Link className={`tile proj${big ? " big" : ""}`} href={`/projects/${p.slug}`} data-cursor="↗" data-hover-video={p.media ? "" : undefined}>
      <div className="media">
        {p.media ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.media.poster} alt={`${p.title} screenshot`} loading={big ? "eager" : "lazy"} />
            <video data-src={p.media.loop} muted loop playsInline preload="none" aria-hidden="true" />
            <span className="live"><i />Live demo</span>
          </>
        ) : (
          <VoiceVisual quote={p.tagline} />
        )}
      </div>
      <div className="body">
        <div className="meta">
          <span className={`cat ${CAT_CLASS[p.category]}`}>{p.category}</span>
          <span>{pad(i + 1)} · {p.year}</span>
        </div>
        <h3>{p.title}<span className="go" aria-hidden="true">↗</span></h3>
        <p>{p.tagline}</p>
        {big && (
          <>
            <p className="sum">{p.summary}</p>
            <ul className="hl">
              {p.highlights.slice(0, 3).map((h) => <li key={h}>{h}</li>)}
            </ul>
          </>
        )}
        <div className="stack">{p.stack.slice(0, 4).map((s) => <span key={s} className="pill">{s}</span>)}</div>
      </div>
    </Link>
  );
}
