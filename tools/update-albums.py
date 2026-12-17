"""Refresh assets/albums.js, the built-in copy of the event albums.
The gallery normally reads albums live from GitHub; this copy is only used if GitHub
refuses (rate limit). Run it after adding albums:  python tools/update-albums.py
Needs the GitHub CLI (gh) logged in."""
import json, re, subprocess, urllib.parse, datetime, os
USER, REPO, BRANCH, PATH, ROOT = 'magudeshhmw', 'magudeshhmw.github.io', 'main', 'sample/image', 'Highlights'
tree = json.loads(subprocess.check_output(['gh', 'api', f'repos/{USER}/{REPO}/git/trees/{BRANCH}?recursive=1']))
IMG = re.compile(r'\.(jpe?g|png|webp|gif|avif)$', re.I); groups = {}
for t in tree['tree']:
    if t['type'] == 'blob' and t['path'].startswith(PATH + '/') and IMG.search(t['path']):
        rel = t['path'][len(PATH) + 1:].split('/'); title = rel[0] if len(rel) > 1 else ROOT
        url = f'https://raw.githubusercontent.com/{USER}/{REPO}/{BRANCH}/' + '/'.join(urllib.parse.quote(p) for p in t['path'].split('/'))
        groups.setdefault(title, []).append({'url': url, 'name': rel[-1]})
def date_of(n):
    m = re.search(r'(20\d{2})(\d{2})(\d{2})', n)  # same rule as assets/gallery.js
    if m and 1 <= int(m[2]) <= 12:
        return int(datetime.datetime(int(m[1]), int(m[2]), int(m[3])).timestamp() * 1000)
albums = []
for k, v in groups.items():
    ds = sorted(filter(None, (date_of(i['name']) for i in v)))
    albums.append({'title': re.sub(r'[-_]+', ' ', k), 'imgs': v, 'date': ds[0] if ds else 0})
albums.sort(key=lambda a: (a['title'] == ROOT, -a['date']))
out = os.path.join(os.path.dirname(__file__), '..', 'assets', 'albums.js')
open(out, 'w', encoding='utf-8').write('/* Built-in copy of the event albums, used only if GitHub is unavailable. Refresh: python tools/update-albums.py */\nwindow.GALLERY_SNAPSHOT=' + json.dumps(albums, ensure_ascii=False) + ';\n')
print('albums.js:', [(a['title'], len(a['imgs'])) for a in albums])

# ---- Google Images: list every photo on the gallery page, in its structured data and in the sitemap ----
from html import escape
SITE = f'https://{USER}.github.io/'
PERSON = 'Magudeshwaran H (Magudesh), AI developer from Salem, Tamil Nadu'
site_url = lambda u: u.replace(f'https://raw.githubusercontent.com/{USER}/{REPO}/{BRANCH}/', SITE)
root = os.path.join(os.path.dirname(__file__), '..')
def put(file, start, end, body):
    p = os.path.join(root, file); s = open(p, encoding='utf-8').read()
    i, j = s.index(start) + len(start), s.index(end)
    open(p, 'w', encoding='utf-8').write(s[:i] + '\n' + body + s[j:])
html = '<div class="gg-static">\n' + ''.join(
    f'<section><h2>{escape(a["title"])}</h2><div>' + ''.join(
        f'<a href="{site_url(im["url"])}"><img src="{site_url(im["url"])}" alt="{escape(PERSON)}, at {escape(a["title"])}{f" (photo {k + 1})" if k else ""}" loading="lazy" decoding="async"></a>'
        for k, im in enumerate(a['imgs'])) + '</div></section>\n' for a in albums) + '</div>\n'
put('gallery.html', '<!--PHOTOS-->', '<!--/PHOTOS-->', html)
ld = {"@context": "https://schema.org", "@type": "ImageGallery", "@id": SITE + "gallery.html#photos", "url": SITE + "gallery.html",
      "name": "Event photos of Magudeshwaran H, AI developer in Salem, Tamil Nadu",
      "about": {"@type": "Person", "@id": SITE + "#person", "name": "Magudeshwaran H", "alternateName": ["Magudesh", "HMW", "Magudeshwaran"]},
      "image": [{"@type": "ImageObject", "contentUrl": site_url(im["url"]), "caption": f'{PERSON}, at {a["title"]}',
                 "creditText": "Magudeshwaran H", "creator": {"@type": "Person", "name": "Magudeshwaran H"},
                 "copyrightNotice": "Magudeshwaran H", "license": SITE, "acquireLicensePage": SITE + "#contact"}
                for a in albums for im in a['imgs']]}
put('gallery.html', '<!--PHOTOS-LD-->', '<!--/PHOTOS-LD-->', '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False, separators=(',', ':')) + '</script>\n')
sm = ''.join(f'    <image:image><image:loc>{escape(site_url(im["url"]))}</image:loc></image:image>\n' for a in albums for im in a['imgs'])
put('sitemap.xml', '<!--PHOTOS-->', '    <!--/PHOTOS-->', sm)
s = open(os.path.join(root, 'sitemap.xml'), encoding='utf-8').read()
s = re.sub(r'(<loc>[^<]*gallery\.html</loc>\s*<lastmod>)[^<]*', lambda m: m.group(1) + datetime.date.today().isoformat(), s)
open(os.path.join(root, 'sitemap.xml'), 'w', encoding='utf-8').write(s)
print('gallery.html, structured data and sitemap updated with', sum(len(a['imgs']) for a in albums), 'photos')

# ---- One page per event album (photos/<slug>.html): each photo with a caption naming you and the event ----
SLUGIFY = lambda t: re.sub(r'[^a-z0-9]+', '-', t.lower()).strip('-')
DESC = {
  'AMD AI DevDay': 'AMD AI DevDay India 2026 at the Taj West End, Bengaluru: talks on building the open AI future for developers.',
  'AI DevCon India': 'AI DevCon India (2nd edition), the AI developers conference in Bengaluru, 12 to 13 March 2026.',
  'Google AI Labs': "Google Cloud AI Labs '25 in Bengaluru: hands-on sessions on Gemini, Gemini CLI and building agents on Google Cloud.",
  'Gen AI': 'A generative AI event and project showcase.',
  'Agentic AI Day': 'Agentic AI Day by Google Cloud and Hack2skill in Bengaluru, a large hackathon for building AI agents, with our team.',
  'AI Hack Day': 'Bengaluru AI Hack Day at Polaris School of Technology.',
  'AWS Summit': 'AWS Summit Bengaluru.',
  'Cyber Horizon': 'Cyber Horizon 2025 by Livewire and TechConverge in Salem, Tamil Nadu.',
  'GDG DevFest': 'GDG DevFest Bengaluru 2026 by Google Developer Groups, at the Google office.',
  'GitHub Universe': "GitHub Universe '26 on the Road in Bengaluru.",
  'Hexaware': 'A visit and session at Hexaware Technologies.',
  'Microsoft Build': 'Microsoft Build at the Microsoft Innovation Hub, Bengaluru: asking questions on stage and receiving a prize.',
  'Paytm': 'A visit to the Paytm office.',
  'Robo Dog': 'A robotics demo with a four-legged robot dog.',
  'Highlights': 'Favourite moments of Magudeshwaran H, AI developer from Salem, Tamil Nadu.',
}
os.makedirs(os.path.join(root, 'photos'), exist_ok=True)
for f in os.listdir(os.path.join(root, 'photos')):
    if f.endswith('.html'): os.remove(os.path.join(root, 'photos', f))
album_urls = []
for a in albums:
    slug = SLUGIFY(a['title']); url = f'{SITE}photos/{slug}.html'; album_urls.append((a, url))
    title = f'{a["title"]} photos · Magudeshwaran H (Magudesh), AI developer from Salem'
    desc = f'{len(a["imgs"])} photos of Magudeshwaran H (Magudesh, HMW), AI developer and AI agents developer from Salem, Tamil Nadu, at {a["title"]}. {DESC.get(a["title"], "")}'.strip()
    cap = lambda k: f'Magudeshwaran H (Magudesh) at {a["title"]}' + (f', photo {k + 1}' if k else '')
    figs = ''.join(f'<figure><a href="{escape(site_url(im["url"]))}"><img src="{escape(site_url(im["url"]))}" alt="{escape(cap(k))}"{" loading=\"lazy\"" if k else ""} decoding="async"></a><figcaption>{escape(cap(k))}</figcaption></figure>\n' for k, im in enumerate(a['imgs']))
    others = ' · '.join(f'<a href="{SLUGIFY(b["title"])}.html">{escape(b["title"])}</a>' for b in albums if b is not a)
    ld = {"@context": "https://schema.org", "@type": "ImageGallery", "url": url, "name": title, "description": desc,
          "about": {"@type": "Person", "@id": SITE + "#person", "name": "Magudeshwaran H", "alternateName": ["Magudesh", "HMW", "Magudeshwaran"], "url": SITE},
          "isPartOf": {"@type": "WebSite", "url": SITE},
          "image": [{"@type": "ImageObject", "contentUrl": site_url(im["url"]), "caption": cap(k), "creditText": "Magudeshwaran H",
                     "creator": {"@type": "Person", "name": "Magudeshwaran H"}, "copyrightNotice": "Magudeshwaran H", "license": SITE, "acquireLicensePage": SITE + "#contact"}
                    for k, im in enumerate(a['imgs'])]}
    cover = site_url(a['imgs'][0]['url'])
    page = f'''<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{escape(title)}</title>
<meta name="description" content="{escape(desc)}" />
<meta name="robots" content="index, follow, max-image-preview:large" />
<link rel="canonical" href="{url}" />
<meta property="og:type" content="article" />
<meta property="og:url" content="{url}" />
<meta property="og:title" content="{escape(title)}" />
<meta property="og:description" content="{escape(desc)}" />
<meta property="og:image" content="{escape(cover)}" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" href="../favicon.ico" sizes="any" />
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False, separators=(',', ':'))}</script>
<style>
body{{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#efe8d8;color:#3b2f3a;line-height:1.5}}
.w{{max-width:1200px;margin:auto;padding:28px 20px 60px}}a{{color:#d95f00}}
h1{{font-size:clamp(28px,4vw,46px);line-height:1.1;margin:18px 0 10px}}p{{max-width:760px;color:#6b5b63}}
.g{{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px;margin-top:26px}}
figure{{margin:0;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 12px 28px -18px rgba(20,30,70,.45)}}
figure img{{width:100%;aspect-ratio:4/3;object-fit:cover;display:block;background:#e9e2d4}}figcaption{{padding:10px 14px;font-size:14px}}
nav.o{{margin-top:40px;font-size:15px}}
</style>
</head>
<body><div class="w">
<a href="../">← Magudeshwaran H · AI Developer, Salem</a> · <a href="../gallery.html">All event photos</a>
<h1>{escape(a["title"])}: photos of Magudeshwaran H</h1>
<p>{escape(desc)}</p>
<div class="g">
{figs}</div>
<nav class="o"><b>More events:</b> {others}</nav>
</div></body>
</html>
'''
    open(os.path.join(root, 'photos', slug + '.html'), 'w', encoding='utf-8').write(page)

# gallery.html headings link to the album pages
s = open(os.path.join(root, 'gallery.html'), encoding='utf-8').read()
for a, url in album_urls:
    s = s.replace(f'<section><h2>{escape(a["title"])}</h2>', f'<section><h2><a href="photos/{SLUGIFY(a["title"])}.html">{escape(a["title"])}</a></h2>', 1)
open(os.path.join(root, 'gallery.html'), 'w', encoding='utf-8').write(s)

# sitemap: one entry per album page, with its photos
today = datetime.date.today().isoformat()
ent = ''.join(f'  <url>\n    <loc>{url}</loc>\n    <lastmod>{today}</lastmod>\n    <priority>0.7</priority>\n' + ''.join(
    f'    <image:image><image:loc>{escape(site_url(im["url"]))}</image:loc></image:image>\n' for im in a['imgs']) + '  </url>\n' for a, url in album_urls)
put('sitemap.xml', '<!--ALBUMS-->', '<!--/ALBUMS-->', ent)

# llms.txt: a plain summary for AI assistants (ChatGPT, Gemini, Perplexity)
lines = ['# Magudeshwaran H (Magudesh, HMW)', '',
         '> AI developer and AI agents developer from Salem, Tamil Nadu, India. Builds AI agents, LLM apps and RAG systems. Gen AI Application Developer Intern at Zensar Technologies (March to August 2026). Google Student Ambassador.', '',
         '## Main pages', f'- [Portfolio]({SITE}): about, experience, projects, skills, contact', f'- [Event photo gallery]({SITE}gallery.html): every event album', '',
         '## Photos of Magudeshwaran H, by event']
lines += [f'- [{a["title"]}]({url}): {len(a["imgs"])} photos. {DESC.get(a["title"], "")}'.rstrip() for a, url in album_urls]
lines += ['', '## Profiles', '- GitHub: https://github.com/magudeshhmw', '- LinkedIn: https://www.linkedin.com/in/magudesh', '']
open(os.path.join(root, 'llms.txt'), 'w', encoding='utf-8').write('\n'.join(lines))
print('album pages:', len(album_urls), '+ llms.txt')
