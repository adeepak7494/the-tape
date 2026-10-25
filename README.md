# The Tape (working title)

Static prototype of a trading blog. Plain HTML + CSS, no build step.

- `index.html` home
- `article.html` article with paywall preview and chart
- `series.html` series page with search and topics
- `styles.css`, `site.js` shared styles and the placeholder signup script

Notes
- Signup forms only show a confirmation. No emails are stored yet.
- Search, paywall and sign-in are visual placeholders until a backend exists.
- All posts, names and chart data are sample content.

## Deploy on DigitalOcean App Platform
1. Create App, choose GitHub, pick this repo and branch `main`.
2. Resource type: Static Site. Build command: leave empty. Output directory: `/`.
3. Deploy. You get a public `*.ondigitalocean.app` URL.
