"""Baja todas las localidades de Corrientes del Servicio de Normalización de Datos Geográficos (Georef, datos.gob.ar)."""
import json, urllib.request
u = ('https://apis.datos.gob.ar/georef/api/asentamientos?provincia=18&max=5000'
     '&campos=nombre,categoria,centroide,departamento.nombre')
d = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'PiporeSalvaje/1.0'}), timeout=60))
L = []
for x in d['asentamientos']:
    c = x.get('centroide') or {}
    if c.get('lon') is None: continue
    L.append([x['nombre'].title().replace(' De ', ' de ').replace(' Del ', ' del ').replace(' La ', ' la ').replace(' Los ', ' los ').replace(' Las ', ' las ').replace(' Y ', ' y ').replace(' El ', ' el '),
              round(c['lon'], 4), round(c['lat'], 4), x.get('categoria', ''), (x.get('departamento') or {}).get('nombre', '')])
L.sort(key=lambda r: r[0])
json.dump({'fuente': 'Georef - Servicio de Normalización de Datos Geográficos de Argentina (BAHRA)', 'localidades': L},
          open('localidades.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(L), 'localidades')
