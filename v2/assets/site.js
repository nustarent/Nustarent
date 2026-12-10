{
  /* analytics: same Supabase table the dashboard already reads */
  const SB_URL = "https://fmjnuyakdujordnhsvuk.supabase.co";
  const SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZtam51eWFrZHVqb3JkbmhzdnVrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyMDkyNTcsImV4cCI6MjA5MTc4NTI1N30.EtX-g8ZBi0Rga_v3kh6PceQQPALKFyViwUnvm0S8W6s";
  const track = (event, beat) => {
    try {
      fetch(SB_URL + "/rest/v1/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SB_KEY, Authorization: "Bearer " + SB_KEY, Prefer: "return=minimal" },
        body: JSON.stringify({ event, beat: beat || null })
      }).catch(() => {});
    } catch (e) {}
  };
  track(document.body.dataset.event || "page_view", document.body.dataset.page || null);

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
  const failed = (img) => { if (img.closest(".cov")) markNoImg(img); else img.style.visibility = "hidden"; };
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
    if (btn && btn.dataset.href) window.open(btn.dataset.href, "_blank", "noopener");
  });
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".play");
    if (!btn) return;
    e.preventDefault();
    if (current === btn) { audio.pause(); stop(); return; }
    stop();
    if (!btn.dataset.src) { if (btn.dataset.href) window.open(btn.dataset.href, "_blank", "noopener"); return; }
    current = btn;
    btn.setAttribute("aria-pressed", "true");
    btn.setAttribute("aria-label", "Pause preview of " + btn.dataset.title);
    audio.src = btn.dataset.src;
    const p = audio.play();
    if (p && p.catch) p.catch(() => { const b = current; stop(); if (b && b.dataset.href) window.open(b.dataset.href, "_blank", "noopener"); });
    track("preview_play", btn.dataset.title);
  });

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
      // scroll only the tab strip sideways, never the page
      const strip = tabs[i].parentElement, tb = tabs[i];
      if (strip.scrollWidth > strip.clientWidth) {
        const sr = strip.getBoundingClientRect(), r = tb.getBoundingClientRect(), left = r.left - sr.left + strip.scrollLeft, right = left + r.width;
        if (left < strip.scrollLeft) strip.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
        else if (right > strip.scrollLeft + strip.clientWidth) strip.scrollTo({ left: right - strip.clientWidth, behavior: reduce ? "auto" : "smooth" });
      }
      t0 = performance.now();
    };
    const loop = (now) => {
      if (!paused && !hover) {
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
    let x0 = null;
    stage.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") x0 = e.clientX; });
    stage.addEventListener("pointerup", (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1)); });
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
    const m = ["wackoprophet4", "gmail.com"].join("@");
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
        form.reset();
        status.className = "status ok"; status.textContent = "Sent. We'll hit you back.";
        track("contact_sent", null);
      } catch (err) {
        status.className = "status err"; status.textContent = "Didn't go through. DM @nustar.ent on Instagram instead.";
      } finally { btn.disabled = false; btn.textContent = "Send it"; }
    });
  }
}
