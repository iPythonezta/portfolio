import Link from "next/link";
import { profile } from "@/content/profile";
import Logo from "@/components/site/Logo";

/** Dark footer: blurb, link columns, live clock, back-to-top, and the name as a giant wordmark. */
export default function Footer({ home, slim = false }: { home: boolean; slim?: boolean }) {
  const nav = [["work", "Work"], ["about", "About"], ["reviews", "Reviews"], ["journey", "Journey"]] as const;
  return (
    <footer className={`site-foot${slim ? " slim" : ""}`}>
      <div className="wrap">
        <div className="foot-cols">
          <div className="foot-about">
            <span className="mark">HA</span>
            <p>{profile.name} — software engineer in {profile.location}. Python, AI &amp; automation.</p>
          </div>
          <div>
            <h4>Navigate</h4>
            {nav.map(([id, label]) =>
              home ? <a key={id} href={`#${id}`}>{label}</a> : <Link key={id} href={`/#${id}`}>{label}</Link>,
            )}
          </div>
          <div>
            <h4>Elsewhere</h4>
            <a href={profile.links.github} target="_blank" rel="noopener noreferrer" className="ln-ico"><Logo name="github" size={16} />GitHub ↗</a>
            <a href={profile.links.linkedin} target="_blank" rel="noopener noreferrer" className="ln-ico"><Logo name="linkedin" size={16} />LinkedIn ↗</a>
            <a href={profile.links.fiverr} target="_blank" rel="noopener noreferrer" className="ln-ico"><Logo name="fiverr" size={14} labelled /> ↗</a>
            <a href="/Huzaifa-Azhar-Resume.pdf" download>Résumé (PDF) ↓</a>
          </div>
          <div className="foot-time">
            <h4>Local time</h4>
            <b><span data-clock>--:--</span></b>
            <span className="mono">Faisalabad · PKT (UTC+5)</span>
            <a className="totop magnetic" href="#top" data-top aria-label="Back to top">↑</a>
          </div>
        </div>
      </div>
      <div className="wordmark" data-wordmark aria-hidden="true">
        {[...profile.name].map((c, i) => (c === " " ? <span key={i} className="sp" /> : <span key={i} className="ch">{c}</span>))}
      </div>
      <div className="wrap foot-base">
        <span>© {new Date().getFullYear()} {profile.name}</span>
        <span>Designed &amp; built by me</span>
        <span>@{profile.handle}</span>
      </div>
    </footer>
  );
}
