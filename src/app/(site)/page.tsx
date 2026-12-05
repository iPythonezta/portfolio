import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import ProjectCard from "@/components/site/ProjectCard";
import Logo, { type LogoName } from "@/components/site/Logo";
import { profile, experience, education, certifications, courseBadges, credlyProfile } from "@/content/profile";
import { projects } from "@/content/projects";
import { skillGroups } from "@/content/skills";
import { fiverrSummary, reviews } from "@/content/reviews";
import { Chars, Words, monthYear, pad } from "@/lib/format";

type Credly = { id: string; badge: string; issued: string; via: string; level?: string; skills?: string[] };
const verifyUrl = (id: string) => `https://www.credly.com/badges/${id}/public_url`;
const ISSUER_LOGO: Record<string, LogoName> = { Google: "google", Meta: "meta", IBM: "ibm", "Hack The Box": "hackthebox" };

const CHIPS: [string, string, number, number][] = [
  ["Python", "#3776AB", 8, 18], ["Django", "#0C4B33", 64, 12], ["FastAPI", "#009688", 2, 50],
  ["React", "#61DAFB", 72, 44], ["OpenAI", "#141414", 10, 82], ["C++", "#00599C", 66, 80],
];
const MARQUEE = ["Python", "AI agents", "Django", "Automation", "FastAPI", "Search engines", "React", "LLM pipelines"];
const SKILL_LABEL: Record<string, string> = { ai_ml: "AI / ML", cloud_devops: "Cloud & DevOps" };
const AVATAR_BG = ["var(--lime)", "var(--sky)", "var(--lilac)", "var(--sun)", "var(--tang)"];
const TERMINAL = [
  { cmd: "whoami", out: `${profile.name.toLowerCase()} — ${profile.title.toLowerCase()}` },
  { cmd: "cat now.txt", out: "studying     BE Software Engineering @ NUST\nfreelancing  Fiverr Level 2 · 90+ orders · 4.9★\nshipping     LLM agents & automation" },
  { cmd: "ls stack/", out: "python/  django/  fastapi/  react/  openai/  c++/" },
];

const Star = () => (
  <svg className="star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" />
  </svg>
);
const Heading = ({ a, b }: { a: string; b: React.ReactNode }) => (
  <h2 className="reveal">
    <span className="reveal-line"><span>{a}</span></span>
    <span className="reveal-line"><span>{b}</span></span>
  </h2>
);

export default function Home() {
  const jobs = experience.filter((e) => !e.role.includes("Imagine Cup"));
  const edu = education[0];
  const pro = certifications.filter((c) => "credly" in c && c.credly);
  const other = certifications.filter((c) => !("credly" in c && c.credly));
  const statText = (s: (typeof profile.stats)[number]) => `${s.value}${s.suffix}`;

  return (
    <>
      <Nav home />

      <header className="hero" id="top">
        <div className="wrap">
          <div className="tile intro" data-enter>
            <div className="top">
              <span className="badge"><Logo name="fiverr" size={12} brand labelled />Level 2 · 90+ orders · 4.9★</span>
              <span className="label">{profile.location}</span>
            </div>
            <h1 className="name">
              <span className="line"><Chars text={profile.name.split(" ")[0]} /></span>
              <span className="line"><Chars text={profile.name.split(" ")[1]} /><span className="ch dot">.</span></span>
            </h1>
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <p className="build">I build <span className="rot" data-rot="backends|AI agents|automation|search engines|LLM pipelines"><span>backends</span></span></p>
              <p className="lede">{profile.tagline}</p>
              <div className="cta">
                <a className="btn pri magnetic" href="#work">See my work <span className="arr">→</span></a>
                <button className="btn magnetic" type="button" data-copy={profile.email} data-copy-msg="Email copied ✓">Copy email</button>
              </div>
            </div>
          </div>

          <div className="tile stage" data-stage data-enter>
            <span className="hint">↖ drag the stickers</span>
            <span className="loc">NUST &apos;28</span>
            <div className="photo" data-photo>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/media/pfp-hero.jpg" alt={profile.name} />
              <span className="tag">hi, I&apos;m {profile.name.split(" ")[0]} 👋</span>
            </div>
            {CHIPS.map(([n, c, x, y], i) => (
              <span key={n} className="chip" style={{ left: `${x}%`, top: `${y}%` }} data-depth={0.4 + (i % 3) * 0.3}>
                <i style={{ background: c }} />{n}
              </span>
            ))}
          </div>

          <div className="stats">
            {profile.stats.map((s) => (
              <div key={s.label} className="tile stat" data-enter>
                <b data-count={statText(s)}>{statText(s)}</b>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </header>

      <div className="marquee" aria-hidden="true">
        <div className="track">
          {[0, 1].flatMap((k) => MARQUEE.map((w) => <span key={`${k}${w}`} className="item">{w}<Star /></span>))}
        </div>
      </div>

      <main>
        <section className="sec" id="about">
          <div className="wrap">
            <div className="sec-head"><Heading a="About" b={<><em>me</em>, briefly.</>} /><p>Student by day, freelance engineer since 2022.</p></div>
            <div className="about">
              <div className="tile words" data-words><Words text={profile.summary} /></div>
              <div className="tile term">
                <div className="bar"><i style={{ background: "#FF5F57" }} /><i style={{ background: "#FEBC2E" }} /><i style={{ background: "#28C840" }} />&nbsp; huzaifa@nust: ~</div>
                <div className="out" data-term={JSON.stringify(TERMINAL)} />
              </div>
              <div className="tile mini acc lift"><span className="label">Right now</span><b>BE Software Engineering @ NUST, expected 2028</b></div>
              <div className="tile mini acc2 lift"><span className="label">Volunteer</span><b>Teaching web development at App Dev League Inc</b></div>
            </div>
          </div>
        </section>

        <section className="sec" id="work">
          <div className="wrap">
            <div className="sec-head"><Heading a="Selected" b={<><em>work</em> ({pad(projects.length)})</>} /><p>Hover a project to play its demo. Every one has a full write-up.</p></div>
            <div className="work">{projects.map((p, i) => <ProjectCard key={p.slug} p={p} i={i} big={i === 0} />)}</div>
          </div>
        </section>

        <section className="sec" id="reviews">
          <div className="wrap">
            <div className="sec-head"><Heading a="Kind words" b={<>from <em>clients</em></>} /><p>Picked from {fiverrSummary.count} reviews on Fiverr, quoted as written.</p></div>
            <div className="reviews">
              <aside className="tile rsum">
                <span className="rlogo"><Logo name="fiverr" size={20} brand labelled /><span className="label">Rating</span></span>
                <div className="big"><b>{fiverrSummary.rating}</b><span className="stars" aria-hidden="true">★★★★★</span></div>
                <span className="count">{fiverrSummary.count} reviews · Level 2 seller · 90+ orders</span>
                <div className="bars" data-stars>
                  {fiverrSummary.stars.map((s) => (
                    <div key={s.stars} className="bar-row">
                      <span>{s.stars} stars</span>
                      <span className="track"><i style={{ width: `${(s.count / fiverrSummary.count) * 100}%` }} /></span>
                      <b>{s.count}</b>
                    </div>
                  ))}
                </div>
                <div className="bars">
                  {fiverrSummary.breakdown.map((b) => (
                    <div key={b.label} className="bar-row" style={{ gridTemplateColumns: "1fr 30px" }}>
                      <span>{b.label}</span><b>{b.value}</b>
                    </div>
                  ))}
                </div>
                <a className="btn sm magnetic" href={fiverrSummary.url} target="_blank" rel="noopener noreferrer">Read all on Fiverr ↗</a>
              </aside>
              <div className="rgrid">
                {reviews.map((r, i) => (
                  <figure key={r.user} className={`tile review lift${i === 0 ? " feat" : ""}`}>
                    <div className="head"><span className="stars" aria-label="5 out of 5 stars">★★★★★</span><span className="src"><Logo name="fiverr" size={13} brand labelled /></span></div>
                    <blockquote className="q">“{r.text}”</blockquote>
                    <figcaption className="who">
                      {r.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="av" src={r.avatar} alt={`@${r.user}`} loading="lazy" />
                      ) : (
                        <span className="av" style={{ background: AVATAR_BG[i % AVATAR_BG.length] }}>{r.user[0]}</span>
                      )}
                      <span><b>@{r.user}</b><span>{r.country}</span></span>
                      {r.repeat && <span className="rep">Repeat client</span>}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="sec" id="skills">
          <div className="wrap">
            <div className="sec-head"><Heading a="The" b={<em>toolbox</em>} /><p>Only what the projects actually use.</p></div>
            <div className="skills">
              {skillGroups.map((g) => (
                <div key={g.key} className="tile sk lift">
                  <div className="head"><h3>{SKILL_LABEL[g.key] ?? g.key}</h3><span className="n">{pad(g.items.length)}</span></div>
                  <div className="pills">{g.items.map((s) => <span key={s} className="pill">{s}</span>)}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="sec" id="journey">
          <div className="wrap">
            <div className="sec-head"><Heading a="The" b={<em>journey</em>} /><p>Work, study and the credentials behind them.</p></div>
            <div className="journey">
              <div className="rail"><i data-rail /></div>
              {jobs.map((e) => (
                <div key={e.role} className="tile job lift">
                  <span className="label">{e.when}</span>
                  <h3>{e.role}</h3>
                  <span className="org">{e.org.startsWith("Fiverr") ? <><Logo name="fiverr" size={14} brand labelled />{e.org.replace(/^Fiverr\s*·\s*/, "· ")}</> : e.org}</span>
                  <p>{e.points.join(" ")}</p>
                </div>
              ))}
              <div className="tile job deg lift">
                <span className="label">{edu.when}</span>
                <h3>{edu.degree}</h3>
                <span className="org">{edu.org}</span>
                <p>{edu.status}</p>
                <div className="pills">{edu.coursework.map((c) => <span key={c.name} className="pill">{c.name}</span>)}</div>
              </div>
            </div>

            <div className="sec-head" style={{ marginTop: 90 }}>
              <Heading a="Verified" b={<em>credentials</em>} />
              <p>Professional certificates, verifiable on <a href={credlyProfile} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>Credly</a>.</p>
            </div>
            <div className="creds">
              {pro.map((c) => {
                const cr = (c as { credly: Credly }).credly;
                return (
                  <article key={c.name} className="tile cred lift">
                    <div className="top">
                      <span className="badge-img">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={cr.badge} alt={`${c.name} badge`} loading="lazy" />
                      </span>
                      {cr.level && <span className="lvl">{cr.level}</span>}
                    </div>
                    <span className="label">{c.kind}</span>
                    <h3>{c.name}</h3>
                    <span className="by">
                      <span className="lg">{ISSUER_LOGO[c.issuer] && <Logo name={ISSUER_LOGO[c.issuer]} size={14} brand />}{c.issuer}</span>
                      <span className="lg">via <Logo name="coursera" size={14} brand />{cr.via}</span>
                    </span>
                    <p>{c.covers}</p>
                    {cr.skills && <div className="pills">{cr.skills.map((s) => <span key={s} className="pill">{s}</span>)}</div>}
                    <div className="verify">
                      <a href={verifyUrl(cr.id)} target="_blank" rel="noopener noreferrer">Verify on <Logo name="credly" size={15} brand labelled /></a>
                      <span className="mono">Issued {monthYear(cr.issued)}</span>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="creds-more">
              {courseBadges.map((b) => (
                <div key={b.name} className="tile mini-cred lift">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={b.credly.badge} alt={`${b.name} badge`} loading="lazy" />
                  <div>
                    <b>{b.name}</b>
                    <span className="lg"><Logo name="ibm" size={11} brand />{b.issuer} · <Logo name="coursera" size={14} brand />{monthYear(b.credly.issued)} · <a href={verifyUrl(b.credly.id)} target="_blank" rel="noopener noreferrer">Verify ↗</a></span>
                  </div>
                </div>
              ))}
              {other.map((c) => (
                <div key={c.name} className="tile mini-cred lift">
                  <span className={`ph ph-${ISSUER_LOGO[c.issuer] ?? "x"}`} aria-hidden="true">{ISSUER_LOGO[c.issuer] ? <Logo name={ISSUER_LOGO[c.issuer]} size={26} brand /> : c.issuer[0]}</span>
                  <div><b>{c.name}</b><span>{c.issuer} · {c.kind}</span></div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="sec" id="contact">
          <div className="wrap">
            <div className="sec-head">
              <h2 id="bigline">
                <span className="reveal-line"><Chars text="Let's build" /></span>
                <span className="reveal-line"><em><Chars text="something" /></em> <Chars text="that ships." /></span>
              </h2>
              <p>Backends, AI agents, automation. Pick whichever channel suits you.</p>
            </div>
            <div className="connect">
              <div className="tile c-mail">
                <span className="label">Email</span>
                <a className="addr" href={`mailto:${profile.email}`}>{profile.email}</a>
                <div className="row">
                  <button className="btn magnetic" type="button" data-copy={profile.email} data-copy-msg="Email copied ✓">Copy email</button>
                  <a className="btn magnetic" href={`mailto:${profile.email}`}>Write to me <span className="arr">→</span></a>
                </div>
              </div>
              <a className="tile c-link lift" href={profile.links.fiverr} target="_blank" rel="noopener noreferrer">
                <span className="ico"><Logo name="fiverr" size={26} brand labelled /></span><b>{fiverrSummary.rating}<small>★</small></b>
                <span className="mute">Level 2 seller · {fiverrSummary.count} reviews</span><span className="go" aria-hidden="true">↗</span>
              </a>
              <a className="tile c-link lift" href={profile.links.github} target="_blank" rel="noopener noreferrer">
                <span className="ico"><Logo name="github" size={34} /></span>
                <b>GitHub</b><span className="mono mute">@{profile.handle}</span><span className="go" aria-hidden="true">↗</span>
              </a>
              <a className="tile c-link lift" href={profile.links.linkedin} target="_blank" rel="noopener noreferrer">
                <span className="ico"><Logo name="linkedin" size={34} brand /></span>
                <b>LinkedIn</b><span className="mono mute">in/huzaifa-azhar</span><span className="go" aria-hidden="true">↗</span>
              </a>
              <a className="tile c-link c-cv lift" href="/Huzaifa-Azhar-Resume.pdf" download>
                <span className="label">Résumé</span><b>Download the PDF</b>
                <span className="mono mute">Huzaifa-Azhar-Resume.pdf</span><span className="go" aria-hidden="true">↓</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer home />
    </>
  );
}
