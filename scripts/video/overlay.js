// Injected into every recorded page (addInitScript). Draws a visible cursor, click ripples, a caption
// lower-third and full-screen title cards inside a closed shadow root, so the app's CSS never touches it.
// The cursor follows real mouse events, so the app's own hover states still fire.
(() => {
  if (window.__rec) return;
  const css = `
    :host { all: initial; }
    .layer { position: fixed; inset: 0; pointer-events: none; z-index: 2147483647; font-family: "Segoe UI", Inter, system-ui, sans-serif; }
    .card.on ~ .cursor { opacity: 0; }
    .cursor { position: fixed; left: 0; top: 0; width: 40px; height: 40px; transition: opacity .3s; transform: translate(-100px, -100px); filter: drop-shadow(0 3px 6px rgba(0,0,0,.35)); }
    .cursor.down svg { transform: scale(.88); transform-origin: 8px 5px; }
    .ripple { position: fixed; width: 24px; height: 24px; margin: -12px 0 0 -12px; border-radius: 50%; border: 3px solid #CDFF52; background: rgba(205,255,82,.25);
      animation: rip .55s cubic-bezier(.2,.8,.2,1) forwards; }
    @keyframes rip { to { transform: scale(3.4); opacity: 0; } }
    .cap { position: fixed; left: 56px; bottom: 52px; max-width: 1180px; display: flex; gap: 22px; align-items: flex-start; padding: 26px 34px 26px 26px;
      border-radius: 26px; background: rgba(17,17,19,.86); color: #F4F2EC; backdrop-filter: blur(14px); box-shadow: 0 24px 60px -20px rgba(0,0,0,.55), inset 0 0 0 1px rgba(255,255,255,.08);
      opacity: 0; transform: translateY(18px); transition: opacity .45s cubic-bezier(.2,.8,.2,1), transform .45s cubic-bezier(.2,.8,.2,1); }
    .cap.on { opacity: 1; transform: none; }
    .cap .n { flex: none; min-width: 60px; height: 60px; padding: 0 12px; border-radius: 16px; background: #CDFF52; color: #141414; display: grid; place-items: center; font: 800 28px/1 "Segoe UI", system-ui; }
    .cap .t { font: 700 36px/1.18 "Segoe UI", system-ui; letter-spacing: -.01em; }
    .cap .d { margin-top: 8px; font: 400 25px/1.4 "Segoe UI", system-ui; color: rgba(244,242,236,.78); }
    .card { position: fixed; inset: 0; display: grid; place-items: center; background: #0F0F10; color: #F4F2EC; opacity: 0; transition: opacity .6s ease; }
    .card.on { opacity: 1; }
    .card .in { text-align: center; max-width: 1500px; padding: 0 60px; }
    .card .k { display: inline-block; padding: 10px 20px; border-radius: 999px; background: #CDFF52; color: #141414; font: 700 24px/1 "Segoe UI", system-ui; letter-spacing: .04em; text-transform: uppercase; }
    .card h1 { margin: 32px 0 0; font: 800 150px/1 "Segoe UI", system-ui; letter-spacing: -.04em; }
    .card p { margin: 26px auto 0; max-width: 1300px; font: 400 40px/1.35 "Segoe UI", system-ui; color: rgba(244,242,236,.72); }
    .card .chips { margin-top: 40px; display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; }
    .card .chips span { padding: 12px 22px; border-radius: 999px; border: 1px solid rgba(255,255,255,.18); font: 600 26px/1 "Segoe UI", system-ui; color: rgba(244,242,236,.85); }
  `;
  const mount = () => {
    if (document.getElementById("__rec_host")) return;
    const host = document.createElement("div");
    host.id = "__rec_host";
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>${css}</style><div class="layer">
      <div class="card"><div class="in"></div></div>
      <div class="cap"><span class="n"></span><div><div class="t"></div><div class="d"></div></div></div>
      <div class="cursor"><svg width="40" height="40" viewBox="0 0 24 24"><path d="M3 2l17 9.5-7.4 1.6L9.2 21z" fill="#141414" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg></div>
    </div>`;
    (document.documentElement || document).appendChild(host);
    const $ = (s) => root.querySelector(s);
    const layer = $(".layer"), cur = $(".cursor"), cap = $(".cap"), card = $(".card");
    const pos = { x: -100, y: -100 };
    const place = () => (cur.style.transform = `translate(${pos.x - 8}px, ${pos.y - 4}px)`);
    addEventListener("mousemove", (e) => { pos.x = e.clientX; pos.y = e.clientY; place(); }, true);
    addEventListener("mousedown", (e) => {
      cur.classList.add("down");
      const r = document.createElement("div");
      r.className = "ripple"; r.style.left = e.clientX + "px"; r.style.top = e.clientY + "px";
      layer.appendChild(r); setTimeout(() => r.remove(), 700);
    }, true);
    addEventListener("mouseup", () => cur.classList.remove("down"), true);
    const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
    // Recorder-facing API (called from Node via page.evaluate). State lives in Node and is re-applied after navigations.
    window.__rec = {
      setCursor(x, y) { pos.x = x; pos.y = y; place(); },
      caption({ n, title, text }) {
        $(".n").textContent = n ?? ""; $(".n").style.display = n == null ? "none" : "grid";
        $(".t").textContent = title ?? ""; $(".d").textContent = text ?? ""; $(".d").style.display = text ? "block" : "none";
        cap.classList.add("on");
      },
      hideCaption() { cap.classList.remove("on"); },
      card({ kicker, title, text, chips = [] }, instant = false) {
        card.querySelector(".in").innerHTML = `${kicker ? `<span class="k">${esc(kicker)}</span>` : ""}<h1>${esc(title)}</h1>${text ? `<p>${esc(text)}</p>` : ""}${chips.length ? `<div class="chips">${chips.map((c) => `<span>${esc(c)}</span>`).join("")}</div>` : ""}`;
        if (instant) { card.style.transition = "none"; card.classList.add("on"); void card.offsetWidth; card.style.transition = ""; }
        else card.classList.add("on");
      },
      hideCard() { card.classList.remove("on"); },
    };
  };
  if (document.documentElement) mount();
  else document.addEventListener("DOMContentLoaded", mount, { once: true });
})();
