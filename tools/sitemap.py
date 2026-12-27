#!/usr/bin/env python3
"""Generate the public QELVYRO sitemap and canonical metadata for a production HTTPS domain."""
import html
import pathlib
import sys

base = (sys.argv[1] if len(sys.argv) == 2 else "https://qelvyro.netlify.app").strip().rstrip("/")
if len(sys.argv) > 2:
    sys.exit("Usage: python3 tools/sitemap.py [https://your-domain.example]")
if (not base.startswith("https://") or any(ch.isspace() for ch in base)
        or any(ch in base for ch in ['<', '>', '"', "'"])):
    sys.exit("Use a valid https:// site origin without spaces or quotes")

PUBLIC_PAGES = [
    ("", "weekly", "1.0"),
    ("features.html", "monthly", "0.9"),
    ("pricing.html", "monthly", "0.9"),
    ("security.html", "monthly", "0.8"),
    ("about.html", "monthly", "0.7"),
    ("privacy.html", "yearly", "0.3"),
    ("terms.html", "yearly", "0.3"),
]
root = pathlib.Path(".")
urls = []
for page, frequency, priority in PUBLIC_PAGES:
    filename = "index.html" if not page else page
    if not (root / filename).is_file():
        print(f"Skipping missing public page: {filename}")
        continue
    url = base + ("/" + page if page else "/")
    escaped = html.escape(url, quote=True)
    urls.append(f"  <url><loc>{escaped}</loc><changefreq>{frequency}</changefreq><priority>{priority}</priority></url>")
    file = root / filename
    content = file.read_text(encoding="utf-8")
    import re
    canonical = f'<link rel="canonical" href="{escaped}">'
    og_url = f'<meta property="og:url" content="{escaped}">'
    content = re.sub(r'\s*<link rel="canonical"[^>]*>', '', content, flags=re.I)
    content = re.sub(r'\s*<meta property="og:url"[^>]*>', '', content, flags=re.I)
    content = re.sub(r'\s*<meta property="og:image"[^>]*>', '', content, flags=re.I)
    content = re.sub(r'\s*<meta name="twitter:(card|title|description)"[^>]*>', '', content, flags=re.I)
    title_match = re.search(r'<title>(.*?)</title>', content, flags=re.I | re.S)
    description_match = re.search(r'<meta name="description" content="([^"]*)"', content, flags=re.I)
    page_title = html.escape(title_match.group(1).strip() if title_match else "QELVYRO", quote=True)
    page_description = html.escape(description_match.group(1).strip() if description_match else "QELVYRO business management workspace.", quote=True)
    social = (
        f'<meta property="og:image" content="{base}/assets/img/icon-512.png">\n'
        f'<meta name="twitter:card" content="summary">\n'
        f'<meta name="twitter:title" content="{page_title}">\n'
        f'<meta name="twitter:description" content="{page_description}">'
    )
    content = content.replace("</head>", f"\n{canonical}\n{og_url}\n{social}\n</head>", 1)
    file.write_text(content, encoding="utf-8")

if not urls:
    sys.exit("No public pages found; sitemap was not written.")
sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(urls) + "\n</urlset>\n"
(root / "sitemap.xml").write_text(sitemap, encoding="utf-8")
robots = root / "robots.txt"
text = robots.read_text(encoding="utf-8") if robots.exists() else "User-agent: *\nAllow: /\n"
lines = [line for line in text.splitlines() if not line.lower().startswith("sitemap:")]
robots.write_text("\n".join(lines).rstrip() + f"\nSitemap: {base}/sitemap.xml\n", encoding="utf-8")
print(f"Generated sitemap.xml with {len(urls)} public URLs and updated canonical metadata.")
