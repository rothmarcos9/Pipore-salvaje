"""Fotos grandes para la portada de la app (iNaturalist, licencias Creative Commons)."""
import io, json, os, urllib.request
from PIL import Image
OK = {'cc0', 'cc-by', 'cc-by-nc', 'cc-by-sa', 'cc-by-nc-sa', 'cc-by-nd', 'cc-by-nc-nd'}
UA = {'User-Agent': 'PiporeSalvaje/1.0 (app de registro de fauna, Corrientes)'}
SP = ['Panthera onca', 'Blastocerus dichotomus', 'Caiman latirostris', 'Hydrochoerus hydrochaeris',
      'Chrysocyon brachyurus', 'Lontra longicaudis', 'Jabiru mycteria', 'Alouatta caraya']
fo = json.load(open('fotos.json'))
os.makedirs('fotos/portada', exist_ok=True)
out = []
for sci in SP:
    tid = fo.get(sci, {}).get('i')
    d = json.load(urllib.request.urlopen(urllib.request.Request(f'https://api.inaturalist.org/v1/taxa/{tid}', headers=UA), timeout=40))
    t = d['results'][0]
    fotos = [t.get('default_photo') or {}] + [x.get('photo') or {} for x in t.get('taxon_photos', [])]
    for p in fotos:
        if p.get('license_code') not in OK or not p.get('medium_url'): continue
        url = p['medium_url'].replace('medium.', 'large.')
        im = Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read())).convert('RGB')
        if im.width < im.height * 1.2: continue  # para la portada sirven las apaisadas
        im.thumbnail((1400, 1400))
        nom = 'fotos/portada/' + sci.lower().replace(' ', '-') + '.jpg'
        im.save(nom, 'JPEG', quality=80, optimize=True, progressive=True)
        out.append({'sci': sci, 'comun': t.get('preferred_common_name', ''), 'f': nom, 'a': p.get('attribution', ''), 'l': p['license_code']})
        print('ok', sci, im.size); break
    else:
        print('sin foto apaisada', sci)
json.dump(out, open('fotos/portada/portada.json', 'w'), ensure_ascii=False, indent=0)
