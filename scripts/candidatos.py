"""Baja varias fotos candidatas (licencia CC, apaisadas) de una especie para elegir la de portada.
Uso: python scripts/candidatos.py "Panthera onca" """
import io, json, os, sys, urllib.parse, urllib.request
from PIL import Image
OK = {'cc0', 'cc-by', 'cc-by-nc', 'cc-by-sa', 'cc-by-nc-sa', 'cc-by-nd', 'cc-by-nc-nd'}
UA = {'User-Agent': 'PiporeSalvaje/1.0 (app de registro de fauna, Corrientes)'}
sci = sys.argv[1]
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
tid = json.loads(get('https://api.inaturalist.org/v1/taxa?q=' + urllib.parse.quote(sci) + '&rank=species&per_page=1'))['results'][0]['id']
t = json.loads(get(f'https://api.inaturalist.org/v1/taxa/{tid}'))['results'][0]
fotos = [x.get('photo') or {} for x in t.get('taxon_photos', [])]
obs = json.loads(get(f'https://api.inaturalist.org/v1/observations?taxon_id={tid}&photo_license=cc-by,cc-by-nc,cc-by-sa,cc0&quality_grade=research&order_by=votes&per_page=20'))
for o in obs['results']:
    fotos += o.get('photos', [])[:1]
d = 'fotos/candidatos'; os.makedirs(d, exist_ok=True); out = []
for p in fotos:
    if len(out) >= 16: break
    if p.get('license_code') not in OK: continue
    u = (p.get('medium_url') or p.get('url', '').replace('square.', 'medium.')).replace('medium.', 'large.')
    try: im = Image.open(io.BytesIO(get(u))).convert('RGB')
    except Exception as e: print('falló', u, e); continue
    if im.width < im.height * 1.25: continue
    im.thumbnail((1400, 1400)); n = f'{d}/{len(out):02d}.jpg'; im.save(n, 'JPEG', quality=82, optimize=True, progressive=True)
    out.append({'sci': sci, 'comun': t.get('preferred_common_name', ''), 'f': n, 'a': p.get('attribution', ''), 'l': p['license_code']})
json.dump(out, open(f'{d}/candidatos.json', 'w'), ensure_ascii=False, indent=0); print(len(out), 'candidatas')
