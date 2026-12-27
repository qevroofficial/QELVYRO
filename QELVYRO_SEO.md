# QELVYRO SEO and performance

## Public-page indexing
- Keep sign-in, workspace, billing, admin, verification and private account routes marked `noindex`.
- Public pages use a descriptive title and unique meta description, Open Graph title/description, and a canonical URL.
- Home includes SoftwareApplication structured data. Keep structured data factual and consistent with visible page content.
- Internal links should use crawlable HTML anchors; meaningful images need descriptive alt text.
- Do not add private application routes or user-generated workspace URLs to the public sitemap.

## Production sitemap and canonical URLs
The configured production site is `https://qelvyro.netlify.app`. Generate canonical metadata and the sitemap with:
```sh
python3 tools/sitemap.py https://qelvyro.netlify.app
```
The generator writes sitemap.xml, updates robots.txt, and sets canonical and og:url tags on the public pages that exist locally. Commit and redeploy the generated files. Submit the sitemap in Google Search Console and Bing Webmaster Tools.

## Remaining SEO work
- Verify domain ownership and indexing in Google Search Console.
- Review query performance and improve page copy from real search data; do not invent keyword or ranking claims.
- Run Lighthouse/PageSpeed on the deployed domain and monitor Core Web Vitals (LCP, INP and CLS).
- Keep legal pages accurate and replace template wording with approved policy text.
- Recheck broken links, redirects, canonical consistency and sitemap URLs after every domain or routing change.

SEO changes cannot guarantee rankings or immediate indexing.
