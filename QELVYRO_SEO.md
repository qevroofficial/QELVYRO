# SEO and performance (Phase 9)
- Five public pages have title, description and Open Graph tags; home has structured data. Account, app and admin pages stay noindex.
- With a domain: `python3 tools/sitemap.py https://your-domain` writes sitemap.xml, canonical URLs, og:url and og:image. Redeploy after.
- Raw / gzip size measured locally: home HTML, CSS, config 18 / 6 KB; workspace main files 570 / 155 KB.
- Not done: minifying or splitting the 412 KB engine, Core Web Vitals on a real host, keyword research.
