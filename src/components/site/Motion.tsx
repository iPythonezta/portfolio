"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The site's whole motion and interaction layer. Pages are server-rendered markup with data-* hooks;
 * this component wires them up after hydration and tears everything down on route change.
 * Under prefers-reduced-motion every animated element is shown in its final state instead.
 */
export default function Motion() {
  const pathname = usePathname();

  useEffect(() => {
    const ac = new AbortController();
    const on = <K extends keyof HTMLElementEventMap>(el: EventTarget, type: K | string, fn: (e: never) => void) =>
      el.addEventListener(type, fn as EventListener, { signal: ac.signal });
    const timers: number[] = [];
    const observers: IntersectionObserver[] = [];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

    /* ---------- always on ---------- */
    const tick = () => {
      const t = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" }).format(new Date());
      $$("[data-clock]").forEach((e) => (e.textContent = t));
    };
    tick();
    timers.push(window.setInterval(tick, 15000));

    const toast = (msg: string) => {
      const t = $(".toast");
      if (!t) return;
      t.textContent = msg;
      t.classList.add("on");
      timers.push(window.setTimeout(() => t.classList.remove("on"), 2000));
    };
    $$<HTMLElement>("[data-copy]").forEach((b) =>
      on(b, "click", async () => {
        try {
          await navigator.clipboard.writeText(b.dataset.copy || "");
          toast(b.dataset.copyMsg || "Copied ✓");
        } catch {
          if ((b.dataset.copy || "").includes("@")) location.href = "mailto:" + b.dataset.copy;
        }
      }),
    );

    // Theme toggle: circular reveal from the button via the View Transitions API.
    $$("[data-theme-toggle]").forEach((btn) =>
      on(btn, "click", (e: MouseEvent) => {
        const root = document.documentElement;
        const next = root.dataset.theme === "dark" ? "light" : "dark";
        const apply = () => {
          root.dataset.theme = next;
          try { localStorage.setItem("theme", next); } catch {}
        };
        const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
        if (!doc.startViewTransition || reduce) return apply();
        const r = Math.hypot(Math.max(e.clientX, innerWidth - e.clientX), Math.max(e.clientY, innerHeight - e.clientY));
        doc.startViewTransition(apply).ready.then(() => {
          root.animate(
            { clipPath: [`circle(0px at ${e.clientX}px ${e.clientY}px)`, `circle(${r}px at ${e.clientX}px ${e.clientY}px)`] },
            { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)", pseudoElement: "::view-transition-new(root)" },
          );
        });
      }),
    );

    // Demo loops on cards: load on first play; the big card plays whenever it is on screen.
    $$<HTMLElement>("[data-hover-video]").forEach((card) => {
      const v = $<HTMLVideoElement>("video", card);
      if (!v) return;
      const play = () => {
        if (!v.src && v.dataset.src) v.src = v.dataset.src;
        v.play().then(() => card.classList.add("playing")).catch(() => {});
      };
      const stop = () => { v.pause(); card.classList.remove("playing"); };
      if (card.classList.contains("big") && !reduce) {
        const io = new IntersectionObserver(([en]) => (en.isIntersecting ? play() : stop()), { threshold: 0.35 });
        io.observe(card);
        observers.push(io);
      } else {
        on(card, "pointerenter", play); on(card, "pointerleave", stop);
        on(card, "focus", play); on(card, "blur", stop);
      }
    });

    // Case study: swap the looping preview for the full demo with controls.
    $$<HTMLButtonElement>("[data-demo]").forEach((b) =>
      on(b, "click", () => {
        const dev = b.closest(".device");
        const v = dev && $<HTMLVideoElement>("video", dev);
        if (!v) return;
        v.src = b.dataset.demo || "";
        v.loop = false; v.muted = false; v.controls = true;
        dev.classList.add("full");
        v.play().catch(() => {});
      }),
    );

    // Pointer spotlight inside tiles.
    if (fine)
      $$<HTMLElement>(".tile").forEach((t) =>
        on(t, "pointermove", (e: PointerEvent) => {
          const r = t.getBoundingClientRect();
          t.style.setProperty("--mx", e.clientX - r.left + "px");
          t.style.setProperty("--my", e.clientY - r.top + "px");
        }),
      );

    // Pipeline diagram (case study): connectors between consecutive stages.
    const dg = $("[data-dg]");
    const nodes = dg ? $$<HTMLElement>(".node", dg) : [];
    const drawLinks = () => {
      const svg = dg && $("svg", dg);
      if (!dg || !svg) return;
      const r0 = dg.getBoundingClientRect();
      svg.innerHTML = nodes
        .slice(1)
        .map((n, i) => {
          const a = nodes[i].getBoundingClientRect(), b = n.getBoundingClientRect();
          const x1 = a.left + a.width / 2 - r0.left, y1 = a.top + a.height / 2 - r0.top;
          const x2 = b.left + b.width / 2 - r0.left, y2 = b.top + b.height / 2 - r0.top;
          return `<path data-i="${i + 1}" d="M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}"/>`;
        })
        .join("");
    };
    const light = (ids: number[]) => {
      nodes.forEach((n) => n.classList.toggle("on", ids.includes(+(n.dataset.i || -1))));
      $$<SVGPathElement>("path", dg || document.createElement("div")).forEach((p) => p.classList.toggle("lit", ids.includes(+(p.dataset.i || -1))));
    };
    if (dg) { drawLinks(); on(window, "resize", drawLinks); }

    // Terminal lines come from the markup so content stays in one place.
    const termOut = $("[data-term]");
    const termLines = termOut ? (JSON.parse(termOut.dataset.term || "[]") as { cmd: string; out: string }[]) : [];
    const termHTML = (upto: number, partial?: string) =>
      termLines
        .slice(0, upto)
        .map((l) => `<span class="p">➜</span> <span class="k">${esc(l.cmd)}</span>\n${esc(l.out)}\n\n`)
        .join("") + (partial !== undefined ? `<span class="p">➜</span> <span class="k">${esc(partial)}</span><span class="caret"></span>` : "");

    if (reduce) {
      $$(".w").forEach((w) => (w.style.opacity = "1"));
      $$(".code .ln").forEach((l) => l.classList.add("in"));
      $$("[data-stars] i").forEach((b) => (b.style.transform = "none"));
      if (termOut) termOut.innerHTML = termHTML(termLines.length, "");
      light(nodes.map((n) => +(n.dataset.i || 0)));
      $$(".step").forEach((s) => s.classList.add("on"));
      const cur = $(".cursor");
      if (cur) cur.style.display = "none";
      return () => { ac.abort(); timers.forEach(clearTimeout); observers.forEach((o) => o.disconnect()); };
    }

    /* ---------- motion ---------- */
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    if (location.hash) {
      const target = $(location.hash);
      if (target) timers.push(window.setTimeout(() => lenis.scrollTo(target, { offset: -20, immediate: true }), 50));
    }
    $$<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
      on(a, "click", (e: MouseEvent) => {
        const id = a.getAttribute("href") || "#";
        const target = id === "#top" || id === "#" ? 0 : $(id);
        if (target === null) return;
        e.preventDefault();
        lenis.scrollTo(target as number | HTMLElement, { offset: -20, duration: 1.4 });
      }),
    );

    let rotTimer = 0;
    const ctx = gsap.context(() => {
      // Hero: tiles assemble, name letters rise. CSS transitions are off while GSAP drives transforms.
      const enterEls = $$("[data-enter]");
      if (enterEls.length) {
        gsap.set(enterEls, { transition: "none" });
        gsap
          .timeline({ defaults: { ease: "expo.out" }, onComplete: () => gsap.set(enterEls, { clearProps: "transition,transform,opacity" }) })
          .from(enterEls, { y: 60, scale: 0.94, opacity: 0, duration: 1.1, stagger: 0.08 })
          .from("h1.name .ch", { yPercent: 115, rotate: 8, duration: 1, stagger: 0.035 }, 0.25)
          .from(".chip", { scale: 0, rotate: () => gsap.utils.random(-30, 30), duration: 0.9, stagger: 0.06, ease: "back.out(2)" }, 0.6)
          .from("[data-photo]", { yPercent: 12, opacity: 0, duration: 1.2 }, 0.35)
          .from(".nav", { y: -80, opacity: 0, duration: 1 }, 0.2);
      } else {
        gsap.from(".nav", { y: -80, opacity: 0, duration: 1, ease: "expo.out" });
      }

      // "I build ___" rotator.
      const rot = $("[data-rot]");
      if (rot) {
        const words = (rot.dataset.rot || "").split("|");
        let i = 0;
        rotTimer = window.setInterval(() => {
          const cur = rot.firstElementChild as HTMLElement | null;
          if (!cur) return;
          const nxt = document.createElement("span");
          nxt.textContent = words[++i % words.length];
          gsap.set(rot, { width: cur.offsetWidth });
          rot.appendChild(nxt);
          gsap.set(nxt, { position: "absolute", left: 0, top: 0, yPercent: 110 });
          gsap.to(rot, { width: nxt.offsetWidth, duration: 0.6, ease: "expo.inOut" });
          gsap.to(cur, { yPercent: -110, duration: 0.6, ease: "expo.inOut", onComplete: () => cur.remove() });
          gsap.to(nxt, { yPercent: 0, duration: 0.6, ease: "expo.inOut", onComplete: () => { gsap.set(nxt, { position: "relative" }); gsap.set(rot, { clearProps: "width" }); } });
        }, 2200);
      }

      // Photo stage: tilt + depth parallax; stickers drag and spring home.
      const stage = $("[data-stage]");
      const photo = $("[data-photo]");
      if (stage && photo && fine) {
        const tiltX = gsap.quickTo(photo, "rotationY", { duration: 0.8, ease: "power3" });
        const tiltY = gsap.quickTo(photo, "rotationX", { duration: 0.8, ease: "power3" });
        const chips = $$<HTMLElement & { _drag?: boolean }>(".chip", stage).map((c) => ({
          c,
          x: gsap.quickTo(c, "x", { duration: 1, ease: "power3" }),
          y: gsap.quickTo(c, "y", { duration: 1, ease: "power3" }),
          d: +(c.dataset.depth || 0.5),
        }));
        on(stage, "pointermove", (e: PointerEvent) => {
          const r = stage.getBoundingClientRect();
          const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
          tiltX(nx * 16); tiltY(-ny * 10);
          chips.forEach((q) => { if (!q.c._drag) { q.x(nx * 40 * q.d); q.y(ny * 40 * q.d); } });
        });
        on(stage, "pointerleave", () => { tiltX(0); tiltY(0); chips.forEach((q) => { q.x(0); q.y(0); }); });
      }
      $$<HTMLElement & { _drag?: boolean }>(".chip").forEach((c) => {
        let sx = 0, sy = 0, ox = 0, oy = 0;
        on(c, "pointerdown", (e: PointerEvent) => {
          c._drag = true; c.setPointerCapture(e.pointerId); sx = e.clientX; sy = e.clientY;
          ox = Number(gsap.getProperty(c, "x")); oy = Number(gsap.getProperty(c, "y"));
          gsap.to(c, { scale: 1.12, rotate: gsap.utils.random(-8, 8), boxShadow: "8px 8px 0 #141414", duration: 0.25 });
        });
        on(c, "pointermove", (e: PointerEvent) => { if (c._drag) gsap.set(c, { x: ox + e.clientX - sx, y: oy + e.clientY - sy }); });
        const up = () => {
          if (!c._drag) return;
          c._drag = false;
          gsap.to(c, { x: 0, y: 0, scale: 1, rotate: 0, boxShadow: "3px 3px 0 #141414", duration: 1.4, ease: "elastic.out(1, 0.4)" });
        };
        on(c, "pointerup", up); on(c, "pointercancel", up);
      });

      // Magnetic buttons.
      if (fine)
        $$(".magnetic").forEach((b) => {
          const mx = gsap.quickTo(b, "x", { duration: 0.5, ease: "power3" });
          const my = gsap.quickTo(b, "y", { duration: 0.5, ease: "power3" });
          on(b, "pointermove", (e: PointerEvent) => {
            const r = b.getBoundingClientRect();
            mx((e.clientX - r.left - r.width / 2) * 0.25); my((e.clientY - r.top - r.height / 2) * 0.35);
          });
          on(b, "pointerleave", () => { mx(0); my(0); });
        });

      // Cursor: a dot that grows into a lime bubble over [data-cursor] elements.
      const cur = $(".cursor");
      if (cur && fine) {
        const cx = gsap.quickTo(cur, "x", { duration: 0.35, ease: "power3" });
        const cy = gsap.quickTo(cur, "y", { duration: 0.35, ease: "power3" });
        on(window, "pointermove", (e: PointerEvent) => { cur.style.opacity = "1"; cx(e.clientX); cy(e.clientY); });
        on(document.documentElement, "pointerleave", () => (cur.style.opacity = "0"));
        cur.classList.remove("big");
        $$<HTMLElement>("[data-cursor]").forEach((el) => {
          on(el, "pointerenter", () => { (cur.firstElementChild as HTMLElement).textContent = el.dataset.cursor || ""; cur.classList.add("big"); });
          on(el, "pointerleave", () => cur.classList.remove("big"));
        });
      }

      // Stats count up once.
      $$<HTMLElement>("[data-count]").forEach((b) => {
        const m = (b.dataset.count || "").match(/^([\d.]+)(.*)$/);
        if (!m) return;
        const end = parseFloat(m[1]), dec = m[1].includes(".") ? 1 : 0, suf = m[2];
        const o = { v: end > 1000 ? end - 30 : 0 };
        gsap.to(o, { v: end, duration: 2, delay: 0.9, ease: "power2.out", onUpdate: () => { b.textContent = o.v.toFixed(dec) + suf; } });
      });

      // Marquee: endless, faster and skewed with scroll velocity.
      const track = $(".marquee .track");
      if (track) {
        const loop = gsap.to(track, { xPercent: -50, duration: 30, ease: "none", repeat: -1 });
        const skew = gsap.quickTo(track, "skewX", { duration: 0.4, ease: "power3" });
        lenis.on("scroll", ({ velocity }: { velocity: number }) => {
          loop.timeScale(1 + Math.min(Math.abs(velocity) / 6, 5));
          skew(gsap.utils.clamp(-12, 12, -velocity * 0.6));
        });
      }

      // Section headings rise line by line.
      $$(".reveal").forEach((h) =>
        gsap.from($$(".reveal-line > span", h), { yPercent: 110, duration: 1.1, stagger: 0.1, ease: "expo.out", scrollTrigger: { trigger: h, start: "top 85%" } }),
      );

      // Paragraphs that light up word by word.
      $$("[data-words]").forEach((p) =>
        gsap.to($$(".w", p), { opacity: 1, stagger: 0.05, ease: "none", scrollTrigger: { trigger: p, start: "top 78%", end: "bottom 45%", scrub: true } }),
      );

      // Terminal types itself once.
      if (termOut && termLines.length)
        ScrollTrigger.create({
          trigger: termOut, start: "top 80%", once: true,
          onEnter: async () => {
            const sleep = (ms: number) => new Promise((r) => timers.push(window.setTimeout(r, ms)));
            for (let li = 0; li < termLines.length; li++) {
              for (let c = 1; c <= termLines[li].cmd.length; c++) {
                if (ac.signal.aborted) return;
                termOut.innerHTML = termHTML(li, termLines[li].cmd.slice(0, c));
                await sleep(55);
              }
              await sleep(300);
            }
            if (!ac.signal.aborted) termOut.innerHTML = termHTML(termLines.length, "");
          },
        });

      // Tiles rise in batches the first time they appear.
      ScrollTrigger.batch(".proj, .sk, .job, .cred, .mini-cred, .review, .c-mail, .c-link, .hls .tile, .step", {
        start: "top 90%", once: true,
        onEnter: (els) => {
          gsap.set(els, { transition: "none" });
          gsap.from(els, { y: 50, opacity: 0, duration: 0.9, stagger: 0.07, ease: "expo.out", clearProps: "transform,opacity,transition" });
        },
      });

      // Review summary bars fill in.
      const stars = $("[data-stars]");
      if (stars) gsap.from($$("i", stars), { scaleX: 0, duration: 1.2, stagger: 0.08, ease: "expo.out", scrollTrigger: { trigger: stars, start: "top 85%" } });

      // Journey rail draws with scroll.
      const rail = $("[data-rail]");
      if (rail) gsap.to(rail, { scaleX: 1, ease: "none", scrollTrigger: { trigger: rail.closest(".journey"), start: "top 80%", end: "top 30%", scrub: true } });

      // Contact headline and footer wordmark letters.
      const big = $("#bigline");
      if (big) gsap.from($$(".ch", big), { yPercent: 120, opacity: 0, rotate: 12, stagger: 0.02, duration: 0.9, ease: "back.out(1.6)", scrollTrigger: { trigger: big, start: "top 85%" } });
      const wm = $("[data-wordmark]");
      if (wm) {
        const ch = $$(".ch", wm);
        gsap.set(ch, { transition: "none" });
        gsap.from(ch, { yPercent: 105, duration: 1.2, stagger: 0.04, ease: "expo.out", clearProps: "transform,transition", scrollTrigger: { trigger: wm, start: "top 98%" } });
      }

      // Nav: mark the section in view (home only).
      const links = $$<HTMLAnchorElement>('.nav a.link[href^="#"]');
      links.forEach((a) => {
        const s = $(a.getAttribute("href") || "");
        if (!s) return;
        ScrollTrigger.create({
          trigger: s, start: "top 50%", end: "bottom 50%",
          onToggle: (st) => { if (st.isActive) { links.forEach((x) => x.classList.remove("on")); a.classList.add("on"); } },
        });
      });

      /* ---------- case study ---------- */
      if ($("h1.cs")) {
        gsap.from("h1.cs .ch", { yPercent: 115, rotate: 10, duration: 1.1, stagger: 0.03, ease: "expo.out", delay: 0.2 });
        gsap.from(".cs-sub > *, .cs-top", { y: 30, opacity: 0, duration: 1, stagger: 0.08, ease: "expo.out", delay: 0.4 });
        gsap.fromTo(".device", { scale: 0.84 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".device", start: "top 95%", end: "top 25%", scrub: true } });
      }
      const steps = $$<HTMLElement>(".step");
      steps.forEach((s) =>
        ScrollTrigger.create({
          trigger: s, start: "top 60%", end: "bottom 40%",
          onToggle: (st) => {
            if (!st.isActive) return;
            steps.forEach((x) => x.classList.remove("on"));
            s.classList.add("on");
            light((s.dataset.lights || "").split(",").map(Number));
          },
        }),
      );
      const prog = $("[data-prog]");
      if (prog) gsap.to(prog, { scaleX: 1, ease: "none", scrollTrigger: { trigger: ".steps", start: "top 60%", end: "bottom 60%", scrub: true } });
      const code = $("[data-code]");
      if (code)
        ScrollTrigger.create({
          trigger: code, start: "top 82%", once: true,
          onEnter: () => $$(".ln", code).forEach((l, i) => timers.push(window.setTimeout(() => l.classList.add("in"), i * 80))),
        });
    });

    // Layout can shift once fonts and images settle.
    document.fonts?.ready.then(() => { if (!ac.signal.aborted) { ScrollTrigger.refresh(); drawLinks(); } });

    return () => {
      ac.abort();
      timers.forEach(clearTimeout);
      clearInterval(rotTimer);
      observers.forEach((o) => o.disconnect());
      ctx.revert();
      const c = $(".cursor");
      if (c) { c.style.opacity = "0"; c.classList.remove("big"); }
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, [pathname]);

  return null;
}
