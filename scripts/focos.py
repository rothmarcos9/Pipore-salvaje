"""Descarga los focos de calor activos de NASA FIRMS (últimas 48 h, archivos públicos
de Sudamérica) y guarda en focos.json los que caen en Corrientes y alrededores."""
import csv, io, json, datetime, urllib.request

BASE = 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/'
FUENTES = [
    ('VIIRS S-NPP', 'suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_South_America_48h.csv'),
    ('VIIRS NOAA-20', 'noaa-20-viirs-c2/csv/J1_VIIRS_C2_South_America_48h.csv'),
    ('VIIRS NOAA-21', 'noaa-21-viirs-c2/csv/J2_VIIRS_C2_South_America_48h.csv'),
    ('MODIS', 'modis-c6.1/csv/MODIS_C6_1_South_America_48h.csv'),
]
# Corrientes con un margen de ~30 km
W, S, E, N = -59.95, -30.95, -55.45, -27.05

focos, ok = [], []
for sat, ruta in FUENTES:
    try:
        req = urllib.request.Request(BASE + ruta, headers={'User-Agent': 'PiporeSalvaje/1.0'})
        txt = urllib.request.urlopen(req, timeout=120).read().decode('utf-8', 'replace')
    except Exception as e:
        print('sin datos', sat, e)
        continue
    ok.append(sat)
    for r in csv.DictReader(io.StringIO(txt)):
        try:
            la, lo = float(r['latitude']), float(r['longitude'])
        except (KeyError, ValueError):
            continue
        if not (S <= la <= N and W <= lo <= E):
            continue
        hhmm = str(r.get('acq_time', '')).zfill(4)
        conf = str(r.get('confidence', '')).strip()
        conf = {'l': 'baja', 'n': 'nominal', 'h': 'alta'}.get(conf, conf)
        focos.append({
            'lat': round(la, 4), 'lon': round(lo, 4),
            'utc': f"{r.get('acq_date', '')}T{hhmm[:2]}:{hhmm[2:]}Z",
            'sat': sat, 'conf': conf,
            'frp': round(float(r['frp']), 1) if r.get('frp') else None,
            'dia': r.get('daynight', ''),
        })

if ok:
    focos.sort(key=lambda f: f['utc'], reverse=True)
    out = {
        'actualizado': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'),
        'fuente': 'NASA FIRMS (Fire Information for Resource Management System), focos activos de las últimas 48 h: ' + ', '.join(ok),
        'focos': focos,
    }
    with open('focos.json', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(len(focos), 'focos de', ', '.join(ok))
else:
    raise SystemExit('No se pudo descargar ninguna fuente de FIRMS')
