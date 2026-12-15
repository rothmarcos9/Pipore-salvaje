"""Baja hasta 6 fotos candidatas (licencia CC, apaisadas) por especie para elegir las de portada.
Uso: python scripts/candidatos.py "Panthera onca" "Salminus brasiliensis" """
import io, json, os, sys, urllib.parse, urllib.request
from PIL import Image
OK = {'cc0', 'cc-by', 'cc-by-nc', 'cc-by-sa', 'cc-by-nc-sa', 'cc-by-nd', 'cc-by-nc-nd'}
UA = {'User-Agent': 'PiporeSalvaje/1.0 (app de registro de fauna, Corrientes)'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
d = 'fotos/candidatos'; os.makedirs(d, exist_ok=True); out = []
for sci in sys.argv[1:]:
    tid = json.loads(get('https://api.inaturalist.org/v1/taxa?q=' + urllib.parse.quote(sci) + '&rank=species&per_page=1'))['results'][0]['id']
    t = json.loads(get(f'https://api.inaturalist.org/v1/taxa/{tid}'))['results'][0]
    fotos = [x.get('photo') or {} for x in t.get('taxon_photos', [])]
    obs = json.loads(get(f'https://api.inaturalist.org/v1/observations?taxon_id={tid}&photo_license=cc-by,cc-by-nc,cc-by-sa,cc0&quality_grade=research&order_by=votes&per_page=30'))
    fotos += [o['photos'][0] for o in obs['results'] if o.get('photos')]
    n = 0; slug = sci.lower().replace(' ', '-')
    for p in fotos:
        if n >= 6: break
        if p.get('license_code') not in OK: continue
        u = (p.get('medium_url') or p.get('url', '').replace('square.', 'medium.')).replace('medium.', 'large.')
        try: im = Image.open(io.BytesIO(get(u))).convert('RGB')
        except Exception as e: print('falló', u, e); continue
        if im.width < im.height * 1.25: continue
        im.thumbnail((1400, 1400)); f = f'{d}/{slug}-{n}.jpg'; im.save(f, 'JPEG', quality=82, optimize=True, progressive=True)
        out.append({'sci': sci, 'f': f, 'a': p.get('attribution', ''), 'l': p['license_code']}); n += 1
    print(sci, n, 'candidatas')
json.dump(out, open(f'{d}/candidatos.json', 'w'), ensure_ascii=False, indent=0)
