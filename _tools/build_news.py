#!/usr/bin/env python3
"""Builds the NUSTAR news pages from _tools/posts.py. Only posts whose date is
today or earlier (New York time) are published. Run: python3 _tools/build_news.py
"""
import html, json, os, re, sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))
from posts import POSTS as ALL_POSTS

REPO = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
TODAY = os.environ.get("NEWS_TODAY") or datetime.now(ZoneInfo("America/New_York")).date().isoformat()
POSTS = [p for p in ALL_POSTS if p["date"] <= TODAY]
SITE = "https://nustarent.com"
ADS = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4546835489307644" crossorigin="anonymous"></script>'


def curly(s):
    s = re.sub(r"(\w)'(\w)", "\\1\u2019\\2", s)
    s = re.sub(r"'(\d\d)", "\u2019\\1", s)
    s = re.sub(r"(^|[\s(])'", "\\1\u2018", s)
    s = s.replace("'", "\u2019")
    s = re.sub(r'(^|[\s(])"', "\\1\u201c", s)
    s = s.replace('"', "\u201d")
    return s


def inline(s):
    s = html.escape(curly(s), quote=False)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"\[(.+?)\]\((.+?)\)", r'<a class="inl" href="\2">\1</a>', s)
    return s


def block(b):
    if isinstance(b, dict):
        if "h" in b:
            return f"<h2 class=\"story-h\">{inline(b['h'])}</h2>"
        tag = "ol" if "ol" in b else "ul"
        return f"<{tag}>" + "".join(f"<li>{inline(i)}</li>" for i in b[tag]) + f"</{tag}>"
    return f"<p>{inline(b)}</p>"


def nice_date(iso):
    y, m, d = iso.split("-")
    months = ["January", "February", "March", "April", "May", "June", "July", "August",
              "September", "October", "November", "December"]
    return f"{months[int(m) - 1]} {int(d)}, {y}"


def plain(s):
    s = re.sub(r"\*\*(.+?)\*\*", r"\1", s)
    s = re.sub(r"\[(.+?)\]\((.+?)\)", r"\1", s)
    return curly(s)


NAV_ICON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>'
BACK_ICON = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'
NEWS_CSS = """<style>
.news-meta{font-size:15px;color:var(--ink3);margin:0 0 14px;letter-spacing:.02em}
.news-list{display:grid;gap:56px;margin-top:8px}
.news-card{display:block}
.news-card .ph{aspect-ratio:3/2;margin:0 0 20px}
.news-card h2{font-size:clamp(26px,3vw,36px);font-stretch:120%;letter-spacing:-.02em;margin:0 0 12px;line-height:1.05}
.news-card p{font-size:17px;line-height:1.65;color:var(--ink2);margin:0 0 14px}
.story a.inl{color:var(--ink);border-bottom:1px solid rgba(255,255,255,.28)}
.story a.inl:hover{border-bottom-color:currentColor}
.sign{font-style:italic;color:var(--ink)}
.story ol,.story ul{font-size:19px;line-height:1.75;color:var(--ink2);margin:0 0 22px;padding-left:1.3em}
.story li{margin:0 0 10px}
.story li strong{color:var(--ink)}
.story .story-h{font-size:clamp(23px,2.6vw,30px);font-stretch:118%;letter-spacing:-.015em;line-height:1.15;margin:40px 0 14px;color:var(--ink)}
.news-cover{max-width:520px;margin:40px 0}
.news-cover img{width:100%;aspect-ratio:1;object-fit:cover;display:block}
.news-card .news-cover{margin:0 0 20px;max-width:none}
</style>"""


def head(title, desc, url, depth, page, event, image=None, extra="", ads=True):
    p = "../" * depth
    img = f"{SITE}/img/{image}" if image else f"{SITE}/img/og.jpg"
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:type" content="{'article' if ads else 'website'}">
<meta property="og:url" content="{url}">
<link rel="canonical" href="{url}">
<meta property="og:image" content="{img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0A0B0D">
<link rel="icon" href="{p}img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="{p}img/apple-touch-icon.png">
<link rel="preload" href="{p}assets/fonts/archivo-variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{p}assets/site.css?v=1224news">
{NEWS_CSS}
{extra}{ADS + chr(10) if ads else ''}</head>
<body data-page="{page}" data-event="{event}">
<header class="nav">
<div class="wrap">
<a class="brand" href="{p}index.html" aria-label="NUSTAR home"><img src="{p}img/nustar-wordmark-tight.svg" alt="NUSTAR" width="1706" height="445"></a>
<button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav-links" aria-label="Open menu">{NAV_ICON}</button>
<nav class="nav-links" id="nav-links" aria-label="Main">
<a href="{p}index.html#shows" data-until="2027-01-14">Shows</a>
<a href="{p}index.html#artists">Artists</a>
<a href="{p}index.html#music">Music</a>
<a href="{p}news/" aria-current="page">News</a>
<a href="{p}index.html#merch">Merch</a>
<a href="{p}index.html#about">About</a>
<a class="btn-line" href="{p}index.html#contact">Booking</a>
</nav>
</div>
</header>
"""


def foot(depth):
    p = "../" * depth
    return f"""<footer class="foot">
<div class="wrap">
<div class="foot-top">
<a href="{p}index.html" aria-label="NUSTAR home"><img src="{p}img/nustar-wordmark-tight.svg" alt="NUSTAR" width="1706" height="445"></a>
<div class="foot-cols">
<div><b>Artists</b><a href="{p}artists/wacko-prophet.html">Wacko Prophet</a><a href="{p}artists/rebecca-beecham.html">Rebecca Beecham</a><a href="{p}artists/kid-wcked.html">Kid Wcked</a><a href="{p}artists/kvng-henry.html">Kvng Henry</a></div>
<div><b>Label</b><a href="{p}index.html#music">Music</a><a href="{p}news/">News</a><a href="{p}index.html#merch">Merch</a><a href="{p}index.html#about">About</a><a href="{p}index.html#team">Team</a><a href="{p}news/how-nustar-started.html">How it started</a></div>
<div><b>Follow</b><a href="https://www.instagram.com/nustar.ent">Instagram @nustar.ent</a><a href="https://www.tiktok.com/@nustarent">TikTok @nustarent</a><a href="{p}index.html#contact">Booking</a></div>
</div>
</div>
<div class="foot-base"><span>&copy; 2026 NUSTAR Entertainment · New Jersey · Est. 2025</span><span>All music protected under copyright. <a href="{p}privacy.html">Privacy</a></span></div>
</div>
</footer>
<script src="{p}assets/site.js?v=75f2229a" defer></script>
</body>
</html>
"""


def figure(post, hero):
    load = 'fetchpriority="high"' if hero else 'loading="lazy"'
    img = f'<img src="../img/{post["image"]}" alt="{html.escape(post["image_alt"])}" style="object-position:{post["image_pos"]}" {load} decoding="async">'
    if post.get("image_kind") == "cover":
        return f'<div class="news-cover">{img}</div>'
    return f'<div class="ph">{img}</div>'


def build_post(post):
    url = f"{SITE}/news/{post['slug']}.html"
    ld = {
        "@context": "https://schema.org", "@type": "BlogPosting",
        "headline": post["title"], "datePublished": post["date"], "dateModified": post.get("modified", post["date"]),
        "author": {"@type": "Person", "name": "Wyolkens"},
        "publisher": {"@type": "Organization", "name": "NUSTAR Entertainment", "url": SITE},
        "image": f"{SITE}/img/{post['image']}", "mainEntityOfPage": url,
        "description": post["description"],
    }
    extra = '<script type="application/ld+json">' + json.dumps(ld) + "</script>\n"
    out = head(f"{post['title']} · NUSTAR", post["description"], url, 1, "news-post", "news_view",
               image=post["image"], extra=extra, ads=True)
    body = "".join(block(b) for b in post["body"])
    credit = f'<p style="margin-top:40px;font-size:15px" class="faint">{post["credit"]}</p>' if post.get("credit") else ""
    out += f"""<main class="band">
<div class="wrap story-wrap">
<a class="link" href="./">{BACK_ICON} All news</a>
<article class="story">
<h1 class="h2" style="margin:28px 0 18px"><span class="chrome">{html.escape(post['title'])}</span></h1>
<p class="news-meta"><time datetime="{post['date']}">{nice_date(post['date'])}</time> · By Wyo, NUSTAR</p>
{figure(post, True)}
{body}
<p class="sign">Wyo, NUSTAR</p>
{credit}
</article>
</div>
</main>
"""
    out += foot(1)
    (REPO / "news").mkdir(exist_ok=True)
    (REPO / "news" / f"{post['slug']}.html").write_text(out, encoding="utf-8")


def build_index(posts):
    url = f"{SITE}/news/"
    desc = "News from NUSTAR Entertainment: new music, shows, studio days and stories from an independent label in New Jersey."
    out = head("News · NUSTAR", desc, url, 1, "news", "page_view", ads=False)
    cards = []
    for post in sorted(posts, key=lambda p: (p["date"], posts.index(p)), reverse=True):
        paras = [b for b in post["body"] if isinstance(b, str)]
        excerpt = plain(paras[0]) + (" " + plain(paras[1]) if len(paras[0]) < 140 and len(paras) > 1 else "")
        cards.append(f"""<a class="news-card" href="{post['slug']}.html">
{figure(post, False)}
<p class="news-meta"><time datetime="{post['date']}">{nice_date(post['date'])}</time></p>
<h2>{html.escape(post['title'])}</h2>
<p>{html.escape(excerpt)}</p>
<span class="link">Read it <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></span>
</a>""")
    out += f"""<main class="band">
<div class="wrap story-wrap">
<h1 class="h2" style="margin:0 0 20px"><span class="chrome">News</span></h1>
<div class="story"><p>What’s going on at NUSTAR: new music, shows, studio days, and stories from behind the scenes.</p></div>
<div class="news-list">
{chr(10).join(cards)}
</div>
</div>
</main>
"""
    out += foot(1)
    (REPO / "news" / "index.html").write_text(out, encoding="utf-8")


def patch_existing():
    pages = [REPO / "index.html", REPO / "privacy.html"] + sorted((REPO / "artists").glob("*.html"))
    for f in pages:
        s = f.read_text(encoding="utf-8")
        p = "../" if f.parent.name == "artists" else ""
        music = "#music" if f.name == "index.html" and f.parent == REPO else f"{p}index.html#music"
        if f'href="{p}news/"' not in s:
            s, n1 = re.subn(rf'(<a href="{re.escape(music)}"[^>]*>Music</a>\n)', rf'\1<a href="{p}news/">News</a>\n', s, count=1)
            s, n2 = re.subn(rf'(<b>Label</b><a href="{re.escape(music)}">Music</a>)', rf'\1<a href="{p}news/">News</a>', s, count=1)
            if n1 != 1 or n2 != 1:
                print("WARN", f, "nav", n1, "footer", n2)
        s = s.replace(f'<a href="{p}story.html">The full story</a>', f'<a href="{p}news/how-nustar-started.html">How it started</a>')
        f.write_text(s, encoding="utf-8")


def patch_home(posts):
    """Fill the homepage's Latest news section with the three newest posts."""
    f = REPO / "index.html"
    s = f.read_text(encoding="utf-8")
    newest = sorted(posts, key=lambda p: (p["date"], posts.index(p)), reverse=True)[:3]
    cards = "\n".join(f"""<a class="ncard" href="news/{p['slug']}.html">
<div class="ph"><img src="img/{p['image']}" alt="{html.escape(p['image_alt'])}" style="object-position:{p['image_pos']}" loading="lazy" decoding="async"></div>
<p class="ncard-d"><time datetime="{p['date']}">{nice_date(p['date'])}</time></p>
<h3>{html.escape(p['title'])}</h3>
<p class="ncard-x">{html.escape(curly(p.get('card', p['description'])), quote=False)}</p>
<span class="link">Read it</span>
</a>""" for p in newest)
    section = f"""<section class="band" id="news" aria-labelledby="news-h" style="padding-top:0">
<div class="wrap">
<div class="sec-head"><h2 class="h2" id="news-h">Latest news</h2><a class="link" href="news/">All news</a></div>
<div class="ngrid">
{cards}
</div>
</div>
</section>
"""
    s, n = re.subn(r"(<!-- latest-news:start[^>]*-->\n).*?(<!-- latest-news:end -->)",
                   lambda m: m.group(1) + section + m.group(2), s, flags=re.S)
    if n != 1:
        print("WARN homepage news markers", n)
    f.write_text(s, encoding="utf-8")


def patch_sitemap(posts):
    f = REPO / "sitemap.xml"
    s = f.read_text(encoding="utf-8")
    latest = max(p["date"] for p in posts)
    s = re.sub(re.escape(f"{SITE}/news/</loc>") + r"<lastmod>[^<]+", f"{SITE}/news/</loc><lastmod>{latest}", s)
    add = [(f"{SITE}/news/", latest)] + [(f"{SITE}/news/{p['slug']}.html", p["date"]) for p in posts]
    changed = [(f"{SITE}/news/{p['slug']}.html", p.get("modified", p["date"])) for p in posts] + [(f"{SITE}/", latest)]
    for u, d in changed:
        s = re.sub(re.escape(f"<loc>{u}</loc>") + r"<lastmod>[^<]+", f"<loc>{u}</loc><lastmod>{d}", s)
    lines = "".join(f"  <url><loc>{u}</loc><lastmod>{d}</lastmod></url>\n" for u, d in add if f"<loc>{u}</loc>" not in s)
    s = s.replace("</urlset>", lines + "</urlset>")
    f.write_text(s, encoding="utf-8")


if __name__ == "__main__":
    for post in POSTS:
        build_post(post)
    build_index(POSTS)
    patch_existing()
    patch_home(POSTS)
    patch_sitemap(POSTS)
    print("built", len(POSTS), "of", len(ALL_POSTS), "posts for", TODAY)
