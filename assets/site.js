{
  /* stats: views, plays and clicks go to the NUSTAR stats bot at /api/e (see _bot/worker.js).
     Counts only: no names, emails, IPs or cookies. The private stats page is /hq/. */
  const LIVE = /(^|\.)nustarent\.com$/.test(location.hostname);
  const txt = (el) => (el && el.textContent || "").replace(/\s+/g, " ").trim() || null;
  const cut = (s, n) => (s ? String(s).slice(0, n) : null);
  const page = location.pathname.replace(/index\.html$/, "") || "/";
  const device = (() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const w = Math.min(screen.width || 0, screen.height || 0) || window.innerWidth;
    return coarse ? (w < 600 ? "phone" : "tablet") : "desktop";
  })();
  const source = (() => {
    try {
      if (!document.referrer) return null;
      const h = new URL(document.referrer).hostname.replace(/^(www|m|l|lm|mobile)\./, "");
      return /(^|\.)nustarent\.com$/.test(h) ? null : h;
    } catch (e) { return null; }
  })();
  const send = (event, info = {}) => {
    if (!LIVE) return;
    const row = JSON.stringify({ event, artist: cut(info.artist, 60), item: cut(info.item, 120), page: cut(page, 120), source: event === "view" ? cut(source, 80) : null, device });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon("/api/e", row)) return;
      fetch("/api/e", { method: "POST", body: row, keepalive: true }).catch(() => {});
    } catch (e) {}
  };
  /* who a link or button belongs to, read from where it sits on the page */
  const artistFor = (el) => {
    const tagged = el.closest("[data-artist]");
    if (tagged) return tagged.dataset.artist;
    const rel = el.closest(".rel");
    if (rel && rel.querySelector("a.pick")) return rel.querySelector("a.pick").dataset.a;
    const slide = el.closest(".slide");
    if (slide) return txt(slide.querySelector(".slide-name"));
    const card = el.closest(".tcard");
    if (card) return txt(card.querySelector(".h3"));
    const sheet = el.closest(".pick-sheet");
    if (sheet) return txt(sheet.querySelector(".pick-a"));
    const play = el.closest(".play");
    if (play && / by /.test(play.dataset.title || "")) return play.dataset.title.split(" by ").pop();
    if (document.body.dataset.event === "artist_view") return txt(document.querySelector(".ahero h1"));
    if (document.body.dataset.page === "release") return txt(document.querySelector(".rel-head .news-meta a"));
    return null;
  };
  const itemFor = (el) => {
    const rel = el.closest(".rel");
    if (rel && rel.querySelector("a.pick")) return rel.querySelector("a.pick").dataset.t;
    const sheet = el.closest(".pick-sheet");
    if (sheet) return txt(sheet.querySelector(".pick-t"));
    const play = el.closest(".play");
    if (play && play.dataset.title) return play.dataset.title.split(" by ").slice(0, -1).join(" by ") || play.dataset.title;
    if (document.body.dataset.page === "release") return txt(document.querySelector(".rel-head h1"));
    return null;
  };
  {
    const artistPage = document.body.dataset.event === "artist_view" ? txt(document.querySelector(".ahero h1")) : null;
    send("view", { artist: artistPage, item: cut(document.title.replace(/\s*[·|–-]\s*NUSTAR.*$/i, ""), 120) });
  }
  /* outbound clicks: which platform, for which artist */
  const KINDS = [
    [/(^|\.)spotify\.com$/, "spotify"], [/(^|\.)music\.apple\.com$/, "apple"], [/(^|\.)instagram\.com$/, "instagram"],
    [/^ig\.me$/, "dm"], [/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
    [/(^|\.)elasticstage\.com$/, "vinyl"], [/(^|\.)gumroad\.com$/, "gumroad"]
  ];
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a) return;
    if (a.matches("a.pick") && a.dataset.am && !(e.metaKey || e.ctrlKey || e.shiftKey)) return; /* opens the picker; the pick is counted */
    let kind = null, handle = null;
    if (a.protocol === "mailto:") kind = "email";
    else {
      let u; try { u = new URL(a.href); } catch (err) { return; }
      if (/(^|\.)nustarent\.com$/.test(u.hostname) || u.hostname === location.hostname) return;
      const host = u.hostname.replace(/^www\./, "");
      const hit = KINDS.find(([re]) => re.test(host));
      kind = hit ? hit[1] : "link";
      if (kind === "instagram" || kind === "tiktok" || kind === "youtube") handle = (u.pathname.split("/").filter(Boolean)[0] || "").replace(/^@/, "") || null;
      if (kind === "link") handle = host;
    }
    const who = artistFor(a) || (/^nustar/i.test(handle || "") ? "NUSTAR" : null);
    send(kind, { artist: who, item: handle ? (kind === "link" ? handle : "@" + handle) : itemFor(a) });
  }, true);

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* mobile menu */
  const menuBtn = document.querySelector(".menu-btn");
  const links = document.querySelector(".nav-links");
  if (menuBtn && links) {
    const set = (open) => {
      links.classList.toggle("open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };
    menuBtn.addEventListener("click", () => set(menuBtn.getAttribute("aria-expanded") !== "true"));
    links.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  }

  /* covers that fail to load show a type tile instead of a broken image */
  const markNoImg = (img) => img.closest(".cov") && img.closest(".cov").classList.add("noimg");
  const failed = (img) => {
    const fb = img.dataset.fallback;
    if (fb && !img.dataset.fellBack) { img.dataset.fellBack = "1"; img.src = fb; return; }
    if (img.closest(".cov")) markNoImg(img); else img.style.visibility = "hidden";
  };
  document.querySelectorAll("img").forEach((img) => {
    if (img.complete && img.naturalWidth === 0 && img.getAttribute("src") && img.loading !== "lazy") failed(img);
    img.addEventListener("error", () => failed(img));
  });

  /* 30-second previews: one plays at a time */
  const audio = new Audio();
  audio.preload = "none";
  let current = null;
  const stop = () => {
    if (current) { current.setAttribute("aria-pressed", "false"); current.style.setProperty("--p", 0); current.setAttribute("aria-label", "Play preview of " + current.dataset.title); }
    current = null;
  };
  audio.addEventListener("timeupdate", () => { if (current && audio.duration) current.style.setProperty("--p", (audio.currentTime / audio.duration).toFixed(3)); });
  audio.addEventListener("ended", stop);
  audio.addEventListener("error", () => {
    const btn = current; stop();
    if (btn) openPick(pickFor(btn));
  });
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".play");
    if (!btn) return;
    e.preventDefault();
    if (current === btn) { audio.pause(); stop(); return; }
    stop();
    if (!btn.dataset.src) { openPick(pickFor(btn)); return; }
    current = btn;
    btn.setAttribute("aria-pressed", "true");
    btn.setAttribute("aria-label", "Pause preview of " + btn.dataset.title);
    audio.src = btn.dataset.src;
    const p = audio.play();
    if (p && p.catch) p.catch(() => { const b = current; stop(); if (b) openPick(pickFor(b)); });
    send("play", { artist: artistFor(btn), item: itemFor(btn) });
  });


  /* listen picker: Spotify or Apple Music */
  const EXT = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  let sheet = null;
  const openPick = (a) => {
    if (!a || !a.dataset.am || typeof HTMLDialogElement === "undefined") { if (a) window.open(a.href, "_blank", "noopener"); return; }
    if (!sheet) {
      sheet = document.createElement("dialog");
      sheet.className = "pick-sheet";
      sheet.setAttribute("aria-labelledby", "pick-t");
      sheet.innerHTML = '<div class="pick-in"><div class="pick-top"><img class="pick-cov" alt="" width="64" height="64"><div class="pick-txt"><div class="pick-k">Listen on</div><div class="pick-t" id="pick-t"></div><div class="pick-a"></div></div><button type="button" class="pick-x" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="pick-row"><a class="btn pick-sp" target="_blank" rel="noopener">Spotify ' + EXT + '</a><a class="btn-line pick-am" target="_blank" rel="noopener">Apple Music ' + EXT + '</a></div></div>';
      document.body.appendChild(sheet);
      sheet.addEventListener("click", (e) => { if (e.target === sheet || e.target.closest(".pick-x") || e.target.closest(".pick-row a")) sheet.close(); });
    }
    sheet.querySelector(".pick-t").textContent = a.dataset.t;
    sheet.querySelector(".pick-a").textContent = a.dataset.a;
    const img = sheet.querySelector(".pick-cov");
    img.src = a.dataset.cov || ""; img.hidden = !a.dataset.cov;
    sheet.querySelector(".pick-sp").href = a.href;
    sheet.querySelector(".pick-am").href = a.dataset.am;
    sheet.showModal();
  };
  const pickFor = (btn) => btn && btn.closest(".rel") && btn.closest(".rel").querySelector("a.pick");
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a.pick");
    if (!a || !a.dataset.am || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    openPick(a);
  });


  /* anything marked data-until goes away after that date (show slide, its tab, the Shows link) */
  document.querySelectorAll("[data-until]").forEach((el) => {
    if (new Date(el.dataset.until + "T23:59:59") < new Date()) el.remove();
  });
  /* shows: drop anything after its date */
  document.querySelectorAll(".show[data-date]").forEach((el) => {
    if (new Date(el.dataset.date + "T23:59:59") < new Date()) el.remove();
  });
  document.querySelectorAll(".shows").forEach((box) => { if (!box.querySelector(".show")) box.remove(); });

  /* hero slideshow */
  const hero = document.querySelector(".hero");
  if (hero) {
    const slides = [...hero.querySelectorAll(".slide")];
    const tabs = [...hero.querySelectorAll(".tab")];
    const pauseBtn = hero.querySelector(".ctrl .pause");
    const DUR = 6500;
    let i = 0, t0 = performance.now(), paused = reduce, hover = false, raf = 0;
    const show = (n, focusTab) => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => { const on = k === i; s.classList.toggle("on", on); s.toggleAttribute("inert", !on); s.setAttribute("aria-hidden", String(!on)); });
      tabs.forEach((b, k) => { const on = k === i; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; b.style.setProperty("--p", 0); });
      if (focusTab) tabs[i].focus({ preventScroll: true });
      t0 = performance.now();
    };
    let onScreen = true;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; }, { threshold: 0.35 }).observe(hero);
    }
    const loop = (now) => {
      if (!paused && !hover && onScreen) {
        const p = Math.min(1, (now - t0) / DUR);
        tabs[i].style.setProperty("--p", p.toFixed(4));
        if (p >= 1) show(i + 1);
      } else { t0 = now - (parseFloat(tabs[i].style.getPropertyValue("--p")) || 0) * DUR; }
      raf = requestAnimationFrame(loop);
    };
    tabs.forEach((b, k) => {
      b.addEventListener("click", () => show(k));
      b.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); show(i + 1, true); }
        if (e.key === "ArrowLeft") { e.preventDefault(); show(i - 1, true); }
      });
    });
    hero.querySelector(".ctrl .prev").addEventListener("click", () => show(i - 1));
    hero.querySelector(".ctrl .next").addEventListener("click", () => show(i + 1));
    const setPaused = (v) => { paused = v; pauseBtn.setAttribute("aria-pressed", String(v)); pauseBtn.setAttribute("aria-label", v ? "Play slideshow" : "Pause slideshow"); };
    pauseBtn.addEventListener("click", () => setPaused(!paused));
    setPaused(paused);
    const stage = hero.querySelector(".slides");
    if (window.matchMedia("(hover: hover)").matches) {
      stage.addEventListener("mouseenter", () => { hover = true; });
      stage.addEventListener("mouseleave", () => { hover = false; });
    }
    hero.addEventListener("focusin", () => { hover = true; });
    hero.addEventListener("focusout", () => { hover = false; });
    let x0 = null, y0 = null;
    stage.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") { x0 = e.clientX; y0 = e.clientY; } });
    stage.addEventListener("pointercancel", () => { x0 = y0 = null; });
    stage.addEventListener("pointerup", (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0, dy = e.clientY - y0; x0 = y0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(i + (dx < 0 ? 1 : -1));
    });
    document.addEventListener("visibilitychange", () => { hover = document.hidden; });
    show(0);
    raf = requestAnimationFrame(loop);
  }

  /* photo strips */
  document.querySelectorAll("[data-gal]").forEach((wrap) => {
    const strip = wrap.querySelector(".gal");
    const step = () => Math.max(240, strip.clientWidth * 0.8);
    wrap.querySelector(".gprev").addEventListener("click", () => strip.scrollBy({ left: -step(), behavior: reduce ? "auto" : "smooth" }));
    wrap.querySelector(".gnext").addEventListener("click", () => strip.scrollBy({ left: step(), behavior: reduce ? "auto" : "smooth" }));
    strip.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); strip.scrollBy({ left: step(), behavior: "smooth" }); }
      if (e.key === "ArrowLeft") { e.preventDefault(); strip.scrollBy({ left: -step(), behavior: "smooth" }); }
    });
  });

  /* email shown as text, put together here so scrapers miss it */
  document.querySelectorAll("[data-mail]").forEach((el) => {
    const m = ["nustarent4", "gmail.com"].join("@");
    el.textContent = m;
    if (el.tagName === "A") el.href = "mailto:" + m;
  });

  /* booking form → Formspree, with honest status */
  const form = document.querySelector("#contact-form");
  if (form) {
    const status = form.querySelector(".status");
    const btn = form.querySelector("button[type=submit]");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      btn.disabled = true; btn.textContent = "Sending…";
      status.className = "status"; status.textContent = "";
      try {
        const r = await fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
        if (!r.ok) throw new Error(r.status);
        const who = form.elements.artist ? form.elements.artist.value : null;
        send("form", { artist: who && who !== "Anyone" ? who : null, item: form.elements.inquiry ? form.elements.inquiry.value : null });
        form.reset();
        status.className = "status ok"; status.textContent = "Sent. We'll hit you back.";
      } catch (err) {
        status.className = "status err"; status.textContent = "Didn't go through. DM @nustar.ent on Instagram instead.";
      } finally { btn.disabled = false; btn.textContent = "Send it"; }
    });
  }
}
