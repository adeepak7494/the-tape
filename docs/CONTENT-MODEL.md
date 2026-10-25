# Content model (v1)

How posts are written, stored and imported. The same format is used by the files in this repo today and by the web editor later, so nothing written now has to be redone.

## 1. Folder layout

```
content/
  authors.json          people who can write
  series.json           named columns (Options Weekly, ...)
  tags.json             topic tags
  posts/
    YYYY-MM-DD-slug.md  one file per post (front matter + Markdown body)
  charts/
    <chart-id>.json     one file per embeddable chart
  images/
    <slug>/...          images used by a post
  _template.md          copy this to start a post
```

Rules
- File name: `YYYY-MM-DD-slug.md`. The slug is lowercase, digits and hyphens only, and never changes after publishing (it is the URL).
- Every reference (series, author, tags) uses the slug from the matching JSON file.
- UTF-8, LF line endings, dates in ISO 8601.

## 2. Post front matter

| Field | Type | Required | Notes |
|---|---|---|---|
| `slug` | string | yes | Must match the file name after the date |
| `title` | string | yes | Max 120 chars |
| `dek` | string | yes | One-sentence standfirst, max 200 chars |
| `series` | slug | yes | Must exist in series.json |
| `author` | slug | yes | Must exist in authors.json |
| `tags` | list of slugs | no | Max 6, each must exist in tags.json |
| `access` | `free` or `paid` | yes | Paid posts show the preview, then the paywall |
| `status` | `draft`, `scheduled`, `published` | yes | Only `published` goes live |
| `publishedAt` | ISO datetime | when scheduled or published | e.g. `2026-10-25T09:00:00+05:30` |
| `heroImage` | path | no | Under `content/images/<slug>/` |
| `heroAlt` | string | if heroImage | Alt text |
| `featured` | boolean | no | Eligible for the home lead slot |
| `seoDescription` | string | no | Falls back to `dek` |

Computed, never written by hand: reading time, word count, updated time.

## 3. Post body

Plain Markdown (headings from `##`, lists, links, images, block quotes, tables).

Two special markers:

- `<!--more-->` ends the free preview. Everything before it is public. Everything after it is shown only to subscribers when `access: paid`. Required on paid posts. Ignored on free posts.
- `{{chart:chart-id}}` embeds the chart from `content/charts/chart-id.json`.

Disclaimer: the site footer carries the standard risk disclaimer, so posts do not repeat it.

## 4. Chart file

```json
{
  "id": "position-size-demo",
  "title": "Same trades, two position sizes",
  "subtitle": "Account value, indexed to 100",
  "type": "line",
  "xLabel": "Trade",
  "yLabel": "Index",
  "isSample": true,
  "source": "Illustrative sample data",
  "x": ["1", "2", "3"],
  "series": [
    { "name": "Small size", "values": [100, 101, 103] },
    { "name": "Large size", "values": [100, 95, 88] }
  ]
}
```

Rules: every `values` array has the same length as `x`. Set `isSample: true` for made-up data so the chart is labelled. Charts that show real results must name a `source`.

## 5. Database mapping (for the real app)

| Table | Key columns |
|---|---|
| `authors` | slug, name, bio, photo, role |
| `series` | slug, name, blurb, cadence, sort |
| `tags` | slug, label |
| `posts` | slug, title, dek, series_id, author_id, access, status, published_at, hero_image, hero_alt, featured, seo_description, body_md, preview_md (text before `<!--more-->`), paid_md (text after), updated_at |
| `post_tags` | post_id, tag_id |
| `charts` | id, title, subtitle, type, x_label, y_label, is_sample, source, data (jsonb) |
| `subscribers` | email, confirmed_at, source |
| `subscriptions` | subscriber_id, plan, status, trial_ends_at |

Import rule: `preview_md` and `paid_md` are stored separately. The API returns `paid_md` only to an active subscriber, so a paid post's locked text is never sent to the browser. This is why paid posts must not be published as plain static pages.

## 6. Editor behaviour (what the web editor must do)

1. Edit the same fields as section 2, with dropdowns for series, author and tags.
2. Write the body in Markdown with a live preview and a "Insert paywall break" button.
3. Insert charts from a list, or paste a CSV and save it as a chart file.
4. Save as draft, schedule, or publish.
5. Export any post as a `.md` file in this exact format, and import one.

## 7. Checking content

`node scripts/validate-content.mjs` checks every file against these rules and lists problems. Run it before pushing.
