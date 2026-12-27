#!/usr/bin/env python3
"""Usage: python3 tools_sitemap.py https://your-domain  (writes sitemap.xml and adds it to robots.txt)"""
import re, sys, pathlib
base = sys.argv[1].rstrip('/')
if not base.startswith('https://'): sys.exit('Use an https:// address')
urls = ''.join(f'<url><loc>{base}/{p}</loc></url>' for p in ['', 'pricing.html', 'security.html', 'privacy.html', 'terms.html'])
pathlib.Path('sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>')
r = pathlib.Path('robots.txt'); t = r.read_text().split('Sitemap:')[0]
r.write_text(t + f'Sitemap: {base}/sitemap.xml\n')

for name in ['index', 'pricing', 'security', 'privacy', 'terms']:
    f = pathlib.Path(name + '.html')
    url = base + '/' + ('' if name == 'index' else name + '.html')
    h = re.sub(r'<link rel="canonical"[^>]*>\n|<meta property="og:(url|image)"[^>]*>\n', '', f.read_text())
    tags = f'<link rel="canonical" href="{url}">\n<meta property="og:url" content="{url}">\n<meta property="og:image" content="{base}/assets/img/icon-512.png">\n'
    f.write_text(h.replace('</head>', tags + '</head>'))
