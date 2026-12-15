"""Guarda en el repo una copia chica de cada foto de especie y busca las que faltan en iNaturalist.
Solo usa fotos con licencia Creative Commons y conserva la atribución."""
import io, json, re, time, unicodedata, urllib.parse, urllib.request
from PIL import Image

UA = {'User-Agent': 'PiporeSalvaje/1.0 (app de registro de fauna, Corrientes)'}
OK = {'cc0', 'cc-by', 'cc-by-nc', 'cc-by-sa', 'cc-by-nc-sa', 'cc-by-nd', 'cc-by-nc-nd'}
sp = json.load(open('species.json'))
fo = json.load(open('fotos.json'))

def get(u, raw=False):
    for t in range(4):
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read()
            return r if raw else json.loads(r)
        except Exception as e:
            err = e; time.sleep(2 + 3 * t)
    print('  falló', u[:90], err); return None

def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

def ficha(t):
    p = t.get('default_photo') or {}
    if p.get('license_code') in OK and p.get('medium_url'):
        return {'f': p['medium_url'], 'a': p.get('attribution', ''), 'l': p['license_code'], 'i': t['id']}
    tx = get(f"https://api.inaturalist.org/v1/taxa/{t['id']}")
    for tp in ((tx or {}).get('results') or [{}])[0].get('taxon_photos', []):
        p = tp.get('photo') or {}
        if p.get('license_code') in OK and p.get('medium_url'):
            return {'f': p['medium_url'], 'a': p.get('attribution', ''), 'l': p['license_code'], 'i': t['id']}

# 1) buscar las que faltan (también por sinónimo y en observaciones con licencia libre)
LIC = ','.join(sorted(OK))
def obs_foto(tid):
    d = get(f'https://api.inaturalist.org/v1/observations?taxon_id={tid}&photo_license={LIC}&quality_grade=research&order_by=votes&per_page=3')
    for o in (d or {}).get('results', []):
        for p in o.get('photos', []):
            if p.get('license_code') in OK and p.get('url'):
                return {'f': p['url'].replace('square.', 'medium.'), 'a': p.get('attribution', ''), 'l': p['license_code'], 'i': tid}
nuevas = 0
for s in sp:
    sci = s[1]
    if sci in fo: continue
    d = get('https://api.inaturalist.org/v1/taxa?q=' + urllib.parse.quote(sci) + '&per_page=8')
    time.sleep(1.1)
    cand = []
    for t in (d or {}).get('results') or []:
        if t.get('rank') not in ('species', 'subspecies', 'complex'): continue
        exacto = sci.lower() in (t.get('name', '').lower(), t.get('matched_term', '').lower())
        if not exacto: continue
        if not t.get('is_active') and t.get('current_synonymous_taxon_ids'):
            tx = get(f"https://api.inaturalist.org/v1/taxa/{t['current_synonymous_taxon_ids'][0]}")
            t = ((tx or {}).get('results') or [t])[0]
        cand.append(t)
    f = None
    for t in cand[:2]:
        f = ficha(t) or obs_foto(t['id'])
        if f:
            fo[sci] = f; nuevas += 1; print('  nueva', sci, '->', t.get('name')); break
        time.sleep(1.1)
    if not f:
        print('  sin foto', sci, '(sin taxón)' if not cand else '')
print('fotos nuevas:', nuevas)

# 2) copiar a fotos/ las que siguen en servidores externos
copiadas = 0
for sci, f in fo.items():
    if not f['f'].startswith('http'): continue
    b = get(f['f'], raw=True); time.sleep(0.3)
    if not b: continue
    try:
        im = Image.open(io.BytesIO(b)).convert('RGB'); im.thumbnail((480, 480))
        nom = f'fotos/{slug(sci)}.jpg'; im.save(nom, 'JPEG', quality=78, optimize=True, progressive=True)
        f['f'] = nom; copiadas += 1
    except Exception as e:
        print('  imagen inválida', sci, e)
print('fotos copiadas:', copiadas)
json.dump(fo, open('fotos.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('total con foto:', len(fo), 'de', len(sp))
