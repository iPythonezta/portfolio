import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import { VoiceVisual } from "@/components/site/ProjectCard";
import { getProject, projects } from "@/content/projects";
import { Chars, Words, highlightLines, pad } from "@/lib/format";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getProject(slug);
  return p ? { title: `${p.title} | Huzaifa Azhar`, description: p.summary } : {};
}

/** Which pipeline stages each "how it works" step lights: the stages are spread evenly over the steps. */
function stageMap(steps: number, stages: number): number[][] {
  return Array.from({ length: steps }, (_, i) => {
    const a = Math.floor((i * stages) / steps);
    const b = Math.max(a + 1, Math.floor(((i + 1) * stages) / steps));
    return Array.from({ length: b - a }, (_, k) => a + k);
  });
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) notFound();
  const idx = projects.findIndex((x) => x.slug === p.slug);
  const prev = projects[(idx - 1 + projects.length) % projects.length];
  const next = projects[(idx + 1) % projects.length];
  const lights = stageMap(p.solution.length, p.flow.length);
  const lines = highlightLines(p.snippet.code, p.snippet.lang);

  return (
    <>
      <Nav home={false} />
      <header className="cs-hero" id="top">
        <div className="wrap">
          <div className="cs-top">
            <Link className="btn sm" href="/#work">← All work</Link>
            <div className="chips2">
              <span>{p.category}</span>
              <span>{p.year}</span>
              {p.team && <span>{p.team}</span>}
              <span>{pad(idx + 1)} / {pad(projects.length)}</span>
            </div>
          </div>
          <h1 className="cs"><span className="line"><Chars text={p.title} /><span className="ch" style={{ color: "var(--tang)" }}>.</span></span></h1>
          <div className="cs-sub"><p className="tag">{p.tagline}</p><p>{p.summary}</p></div>

          <div className="device">
            <div className="screen">
              {p.media ? (
                <video src={p.media.loop} poster={p.media.poster} muted loop playsInline autoPlay aria-label={`${p.title} demo`} />
              ) : (
                <VoiceVisual large quote={p.tagline} />
              )}
            </div>
            {p.media && <button className="btn pri sm play" type="button" data-demo={p.media.demo}>▶ Watch full demo</button>}
            {p.media && p.note && <span className="note">{p.note}</span>}
          </div>

          <div className="facts">
            <div className="tile"><b>{p.year}</b><span>Year</span></div>
            <div className="tile"><b>{p.flow.length}</b><span>pipeline stages</span></div>
            <div className="tile"><b>{p.stack.length}</b><span>technologies in the stack</span></div>
            <div className="tile txt"><b>{p.team ?? "Solo project"}</b><span>Team</span></div>
          </div>
        </div>
      </header>

      <main>
        <section className="sec">
          <div className="wrap">
            <div className="grid2">
              <div className="tile"><span className="label">The problem</span><p className="statement" data-words><Words text={p.problem} /></p></div>
              <div className="tile role"><span className="label">My role</span><p style={{ marginTop: 16, fontSize: 18 }}>{p.role}</p></div>
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <div className="sec-head">
              <h2 className="reveal"><span className="reveal-line"><span>How it</span></span><span className="reveal-line"><span><em>works</em></span></span></h2>
              <p>Scroll through the steps. The pipeline lights up as you go.</p>
            </div>
            <div className="how">
              <div className="tile diagram">
                <span className="label">Architecture</span>
                <div className="dg" data-dg>
                  <svg aria-hidden="true" />
                  {p.flow.map((f, i) => (
                    <div key={f.label} className="node" data-i={i}><b>{f.label}</b><span>{f.detail}</span></div>
                  ))}
                </div>
                <div className="progress"><i data-prog /></div>
              </div>
              <div className="steps">
                {p.solution.map((s, i) => (
                  <div key={i} className="tile step" data-lights={lights[i].join(",")}>
                    <span className="n">{pad(i + 1)}</span>
                    <p>{s}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <div className="sec-head"><h2 className="reveal"><span className="reveal-line"><span>What</span></span><span className="reveal-line"><span><em>stands out</em></span></span></h2></div>
            <div className="hls">
              {p.highlights.map((h, i) => (
                <div key={h} className="tile lift"><span className="label">Highlight {pad(i + 1)}</span><b>{h}</b></div>
              ))}
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <div className="sec-head"><h2 className="reveal"><span className="reveal-line"><span>Under the</span></span><span className="reveal-line"><span><em>hood</em></span></span></h2></div>
            <div className="codewrap">
              <div className="tile code">
                <div className="bar"><span>{p.snippet.file}</span><button type="button" data-copy={p.snippet.code} data-copy-msg="Code copied ✓">Copy</button></div>
                <pre data-code>{lines.map((l, i) => <span key={i} className="ln" dangerouslySetInnerHTML={{ __html: l }} />)}</pre>
              </div>
              <div className="tile src">
                <span className="label">Stack</span>
                <div className="pills">{p.stack.map((s) => <span key={s} className="pill">{s}</span>)}</div>
                {p.links && (
                  <>
                    <span className="label" style={{ marginTop: 12 }}>Links</span>
                    {p.links.map((l) => (
                      <a key={l.href} className="btn" href={l.href} target="_blank" rel="noopener noreferrer">{l.label} <span className="arr">↗</span></a>
                    ))}
                  </>
                )}
                {!p.media && p.note && <p className="note">{p.note}</p>}
              </div>
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <div className="pn">
              <Link className="tile prev lift" href={`/projects/${prev.slug}`}><span className="label">Previous</span><b>{prev.title}</b></Link>
              <Link className="tile next" href={`/projects/${next.slug}`} data-cursor="↗" data-hover-video={next.media ? "" : undefined}>
                <div className="t"><span className="label">Next project</span><b>{next.title}</b><span className="mono">{next.tagline}</span></div>
                <div className="media">
                  {next.media ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={next.media.poster} alt={`${next.title} screenshot`} loading="lazy" />
                      <video data-src={next.media.loop} muted loop playsInline preload="none" aria-hidden="true" />
                    </>
                  ) : (
                    <VoiceVisual quote={next.tagline} />
                  )}
                </div>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer home={false} slim />
    </>
  );
}
