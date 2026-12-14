#!/usr/bin/env python3
"""Builds release credit pages (releases/<slug>.html). Credits come from the
official release metadata, minus engineer credits. Run: python3 -B _tools/build_releases.py
"""
import html, json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_news import head, foot, BACK_ICON, SITE, REPO

A = "../artists/"
WP = "Wacko Prophet"
NR = "Nathan Rosario"
LINKS = {"Rebecca Beecham": A + "rebecca-beecham.html", "Kid Wcked": A + "kid-wcked.html",
         "Kvng Henry": A + "kvng-henry.html", "Wacko Prophet": A + "wacko-prophet.html"}

# (title, seconds, featuring, voices, written by)
LAFAYETTE = [
    ("RECREATIONAL EUPHORIA", 226, ["Rebecca Beecham"], [], [NR]),
    ("DA LOUNGE", 177, ["Kid Wcked"], [], [NR]),
    ("TRIUMPH", 196, ["ARA"], [], [NR]),
    ("PROMNIGHT II", 290, [], ["Rebecca Beecham"], [NR, "Wyolkens Beaubrun", "Belle Rivera", "Rebecca Beecham", "Matte Edwards"]),
    ("103.7 FM", 166, ["Wyolkens"], ["Belle Rivera"], ["Wyolkens Beaubrun", NR]),
    ("NOSTALGIA II", 178, ["ARA"], [], [NR]),
    ("GILS INTUITION", 128, [], ["G. Scott-Heron"], [NR]),
    ("NEW EGYPT", 280, ["Kvng Henry"], [], ["Amari Henry", NR]),
    ("HYPERDRIVE", 191, ["Kid Wcked", "Rebecca Beecham"], [], [NR]),
    ("ITS AMERICA, ITS FREE", 90, ["Rebecca Beecham"], [], [NR]),
    ("TALK TO ’EM", 199, ["Kid Wcked"], [], [NR]),
    ("ANOMOLY", 206, ["Lil risky", "GetBack", "Locky"], [], [NR]),
    ("ULTRABEAM", 200, ["Wyolkens"], [], [NR]),
    ("ZUKINI", 100, [], ["Rebecca Beecham"], [NR]),
    ("TIL WE MEET AGAIN", 217, ["BELLE"], [], [NR]),
    ("LAFAYETTE", 204, [], [], [NR]),
    ("WILDEST DREAMZ", 109, ["Rebecca Beecham", "ARA"], [], [NR]),
]

CSS = """<style>
.rel-head{display:grid;grid-template-columns:minmax(0,220px) 1fr;gap:28px;align-items:end;margin:28px 0 36px}
.rel-head img{width:100%;height:auto;aspect-ratio:1;object-fit:cover;display:block}
.rel-head h1{margin:0 0 10px}
@media (max-width:560px){.rel-head{grid-template-columns:1fr}.rel-head img{max-width:260px}}
.story ol.tracks{list-style:none;padding:0;margin:8px 0 32px;font-size:inherit}
.trk{display:grid;grid-template-columns:2em minmax(0,1fr) auto;gap:0 12px;padding:18px 0;border-top:1px solid var(--line);margin:0!important}
.trk:last-child{border-bottom:1px solid var(--line)}
.trk-n,.trk-len{color:var(--ink3);font-variant-numeric:tabular-nums;font-size:16px;line-height:1.5}
.trk-t{font-weight:700;color:var(--ink);font-size:18px;line-height:1.4}
.trk-c{grid-column:2/4;margin-top:6px;font-size:15px;line-height:1.65;color:var(--ink2)}
.trk-c b{font-weight:500;color:var(--ink3)}
.trk-c a{color:var(--ink2);border-bottom:1px solid rgba(255,255,255,.22)}
</style>"""


def mmss(s):
    return f"{s // 60}:{s % 60:02d}"


def who(names):
    out = [f'<a href="{LINKS[n]}">{html.escape(n)}</a>' if n in LINKS else html.escape(n) for n in names]
    return out[0] if len(out) == 1 else ", ".join(out[:-1]) + " & " + out[-1]


def build_lafayette():
    slug, url = "lafayette", f"{SITE}/releases/lafayette.html"
    total = sum(t[1] for t in LAFAYETTE)
    title = "LAFAYETTE by Wacko Prophet: tracklist and credits"
    desc = ("Full tracklist and credits for LAFAYETTE, Wacko Prophet's 2025 album: 17 songs, every feature, "
            "every songwriter, produced by Wacko Prophet.")
    ld = {"@context": "https://schema.org", "@type": "MusicAlbum", "name": "LAFAYETTE",
          "byArtist": {"@type": "MusicGroup", "name": WP}, "datePublished": "2025-10-24",
          "numTracks": len(LAFAYETTE), "image": f"{SITE}/img/cover-lafayette.jpg", "url": url,
          "track": [{"@type": "MusicRecording", "position": i + 1, "name": t[0],
                     "duration": f"PT{t[1] // 60}M{t[1] % 60}S"} for i, t in enumerate(LAFAYETTE)]}
    extra = CSS + '\n<script type="application/ld+json">' + json.dumps(ld) + "</script>\n"
    out = head(f"{title} · NUSTAR", desc, url, 1, "release", "page_view",
               image="cover-lafayette.jpg", extra=extra, ads=False)
    out = out.replace('<a href="../news/" aria-current="page">News</a>', '<a href="../news/">News</a>')
    rows = []
    for i, (t, s, feat, voices, writers) in enumerate(LAFAYETTE, 1):
        lines = []
        if feat:
            lines.append(f"<b>Featuring</b> {who(feat)}")
        if voices:
            lines.append(f"<b>Voices</b> {who(voices)}")
        lines.append(f"<b>Written by</b> {who(writers)}")
        lines.append(f"<b>Produced by</b> {who([WP])}")
        rows.append(f'<li class="trk"><span class="trk-n">{i}</span><span class="trk-t">{html.escape(t)}</span>'
                    f'<span class="trk-len">{mmss(s)}</span><div class="trk-c">{"<br>".join(lines)}</div></li>')
    out += f"""<main class="band">
<div class="wrap story-wrap">
<a class="link" href="{A}wacko-prophet.html">{BACK_ICON} Wacko Prophet</a>
<article class="story">
<div class="rel-head">
<img src="../img/cover-lafayette.jpg" alt="LAFAYETTE cover" width="600" height="600" fetchpriority="high">
<div>
<h1 class="h2"><span class="chrome">LAFAYETTE</span></h1>
<p class="news-meta" style="margin:0"><a href="{A}wacko-prophet.html">Wacko Prophet</a> · Album · <time datetime="2025-10-24">October 24, 2025</time> · {len(LAFAYETTE)} songs · 52:45</p>
</div>
</div>
<p>LAFAYETTE is the 2025 album from Wacko Prophet, released October 24. Seventeen songs, all produced by Wacko Prophet, and made at Dumblit in Eatontown, New Jersey. It came out after two singles, <strong>NEW EGYPT</strong> on October 3 and <strong>PROMNIGHT II</strong> on October 10.</p>
<p>A lot of the people on this album are on the NUSTAR roster now: <a class="inl" href="{A}rebecca-beecham.html">Rebecca Beecham</a>, <a class="inl" href="{A}kid-wcked.html">Kid Wcked</a> and <a class="inl" href="{A}kvng-henry.html">Kvng Henry</a>. Here’s every song and who’s on it.</p>
<h2 style="font-size:24px;margin:40px 0 8px">Tracklist and credits</h2>
<ol class="tracks">
{chr(10).join(rows)}
</ol>
<h2 style="font-size:24px;margin:40px 0 8px">Listen</h2>
<p>Stream LAFAYETTE on <a class="inl" href="https://open.spotify.com/album/094GEjFluHQZB1Lk5jZR8N">Spotify</a> and <a class="inl" href="https://music.apple.com/us/album/lafayette/1848340332">Apple Music</a>. Want just the beats? <a class="inl" href="https://open.spotify.com/album/33U0sME7jXkE7qWpWFRaBx">LAFAYETTE: THE INSTRUMENTALS</a> came out November 12, 2025, with all 17 songs and no vocals.</p>
<p>It’s also on vinyl through <a class="inl" href="https://elasticstage.com/wackoprophet/releases/lafayette-album">Elasticstage</a>.</p>
</article>
</div>
</main>
"""
    out += foot(1)
    (REPO / "releases").mkdir(exist_ok=True)
    (REPO / "releases" / f"{slug}.html").write_text(out, encoding="utf-8")
    return url, total


if __name__ == "__main__":
    url, total = build_lafayette()
    print("built", url, mmss(total))
