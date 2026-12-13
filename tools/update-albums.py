"""Refresh assets/albums.js, the built-in copy of the event albums.
The gallery normally reads albums live from GitHub; this copy is only used if GitHub
refuses (rate limit). Run it after adding albums:  python tools/update-albums.py
Needs the GitHub CLI (gh) logged in."""
import json, re, subprocess, urllib.parse, datetime, os
USER, REPO, BRANCH, PATH, ROOT = 'magudeshhmw', 'its_me', 'main', 'sample/image', 'Highlights'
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
SITE = f'https://{USER}.github.io/{REPO}/'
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
