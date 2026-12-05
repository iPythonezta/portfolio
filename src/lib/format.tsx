import { Fragment, type ReactNode } from "react";

export const pad = (n: number) => String(n).padStart(2, "0");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2024-07-03" -> "Jul 2024" */
export const monthYear = (iso: string) => {
  const [y, m] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};

/** Splits text into per-letter spans (for letter animations). Words stay unbreakable. */
export function Chars({ text, className }: { text: string; className?: string }): ReactNode {
  // The space sits between words, not inside a wrapper: a trailing space inside an inline-block collapses.
  return text.split(" ").map((w, wi, arr) => (
    <Fragment key={wi}>
      <span className="wd">
        {[...w].map((c, ci) => (
          <span key={ci} className={className ? `ch ${className}` : "ch"}>{c}</span>
        ))}
      </span>
      {wi < arr.length - 1 ? " " : null}
    </Fragment>
  ));
}

/** Splits text into word spans (for scroll-lit paragraphs). */
export function Words({ text }: { text: string }): ReactNode {
  return text.split(" ").map((w, i, arr) => (
    <Fragment key={i}>
      <span className="w">{w}</span>
      {i < arr.length - 1 ? " " : null}
    </Fragment>
  ));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Minimal Python highlighter that returns one HTML string per line.
 * Spans: .k keyword, .s string, .c comment, .f number. Input is our own content; it is escaped first.
 */
export function highlightLines(code: string, lang: string): string[] {
  return code.split("\n").map((line) => {
    if (lang !== "python") return esc(line) || " ";
    const i = line.indexOf("#");
    const body = i >= 0 ? line.slice(0, i) : line;
    const com = i >= 0 ? line.slice(i) : "";
    const html = body
      .split(/("[^"]*")/g)
      .map((p) =>
        p.startsWith('"')
          ? `<span class="s">${esc(p)}</span>`
          : esc(p)
              .replace(/\b(with|open|as|for|in|if|else|return|import|from|def|class|enumerate|len|round)\b/g, '<span class="k">$1</span>')
              .replace(/\b(\d+)\b/g, '<span class="f">$1</span>'),
      )
      .join("");
    return (html + (com ? `<span class="c">${esc(com)}</span>` : "")) || " ";
  });
}
