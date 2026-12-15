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

# 1) buscar las que faltan (también por sinónimo)
nuevas = 0
for s in sp:
    sci = s[1]
    if sci in fo: continue
    q = urllib.parse.quote(sci)
    d = get(f'https://api.inaturalist.org/v1/taxa?q={q}&is_active=true&per_page=5&locale=es')
    time.sleep(1.1)
    res = (d or {}).get('results') or []
    gen = sci.split()[0].lower()
    res = [t for t in res if t.get('rank') in ('species', 'subspecies', 'genus', 'complex')]
    res.sort(key=lambda t: (t.get('name', '').lower() != sci.lower(), t.get('matched_term', '').lower() != sci.lower(), not t.get('name', '').lower().startswith(gen)))
    for t in res[:2]:
        f = ficha(t)
        if f:
            fo[sci] = f; nuevas += 1; print('  nueva', sci, '->', t.get('name')); break
    else:
        print('  sin foto', sci)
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
