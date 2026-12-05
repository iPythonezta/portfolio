import Link from "next/link";

const SECTIONS = [
  ["work", "Work"],
  ["about", "About"],
  ["reviews", "Reviews"],
  ["journey", "Journey"],
  ["contact", "Contact"],
] as const;

/** Floating pill nav. On the home page the links are in-page anchors; elsewhere they lead back home. */
export default function Nav({ home }: { home: boolean }) {
  return (
    <nav className="nav" aria-label="Main">
      {home ? (
        <a className="mark" href="#top" aria-label="Back to top">HA</a>
      ) : (
        <Link className="mark" href="/" aria-label="Home">HA</Link>
      )}
      {SECTIONS.map(([id, label]) =>
        home ? (
          <a key={id} className={`link${id === "contact" ? " keep" : ""}`} href={`#${id}`}>{label}</a>
        ) : (
          <Link key={id} className={`link${id === "work" ? " on" : ""}${id === "contact" ? " keep" : ""}`} href={`/#${id}`}>{label}</Link>
        ),
      )}
      <span className="clock"><i /><span data-clock>--:--</span> PKT</span>
      <button className="theme" data-theme-toggle aria-label="Switch colour theme" type="button">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      </button>
    </nav>
  );
}
