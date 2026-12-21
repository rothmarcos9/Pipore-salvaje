"""Envía avisos al celular del personal técnico (Web Push):
- focos de calor nuevos dentro de áreas protegidas (de focos.json)
- incidentes de gravedad alta cargados desde la última revisión (de Supabase)
- pedidos de rescate de fauna en la ciudad (de Supabase)
Necesita los secretos SUPABASE_SERVICE_KEY y VAPID_PRIVATE_KEY en GitHub. Sin ellos, no hace nada."""
import datetime, json, os, sys, urllib.parse, urllib.request

URL = os.environ.get('SUPABASE_URL', '').rstrip('/')
KEY = os.environ.get('SUPABASE_SERVICE_KEY', '')
VAPID = os.environ.get('VAPID_PRIVATE_KEY', '')
APP = 'https://rothmarcos9.github.io/Pipore-salvaje/'
ESTADO = 'avisos_estado.json'
if not (URL and KEY and VAPID):
    print('Faltan secretos (SUPABASE_SERVICE_KEY o VAPID_PRIVATE_KEY): no se envían avisos.')
    sys.exit(0)

from pywebpush import webpush, WebPushException


def api(path, method='GET', body=None):
    h = {'apikey': KEY, 'Authorization': f'Bearer {KEY}'} if KEY.startswith('ey') else {'apikey': KEY}
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        h = {**h, 'Content-Type': 'application/json', 'Prefer': 'return=minimal'}
    req = urllib.request.Request(f'{URL}/rest/v1/{path}', data=data, method=method, headers=h)
    with urllib.request.urlopen(req, timeout=60) as r:
        t = r.read()
        return json.loads(t) if t else None


def dentro(lo, la, geom):
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    for poly in polys:
        ok = False
        for ring in poly:
            j = len(ring) - 1
            for i in range(len(ring)):
                xi, yi = ring[i]
                xj, yj = ring[j]
                if (yi > la) != (yj > la) and lo < (xj - xi) * (la - yi) / (yj - yi) + xi:
                    ok = not ok
                j = i
        if ok:
            return True
    return False


# El estado (qué ya se avisó) se guarda en Supabase, para no hacer un commit cada 5 minutos.
# Si la tabla todavía no existe, se usa el archivo avisos_estado.json como antes.
EN_BASE = True
try:
    filas = api('estado_avisos?k=eq.avisos&select=v') or []
    est = filas[0]['v'] if filas else {}
except Exception:
    EN_BASE = False
    try:
        est = json.load(open(ESTADO, encoding='utf-8'))
    except Exception:
        est = {}
ahora = datetime.datetime.now(datetime.timezone.utc)
avisos = []

# 1) Focos de calor dentro de áreas protegidas, detectados en las últimas 12 horas
caps = json.load(open('capas.json', encoding='utf-8'))
focos = json.load(open('focos.json', encoding='utf-8')).get('focos', [])
vistos = set(est.get('focos', []))
nuevos = {}
for f in focos:
    k = f"{f['lat']},{f['lon']},{f['utc']}"
    try:
        t = datetime.datetime.fromisoformat(f['utc'].replace('Z', '+00:00'))
    except ValueError:
        continue
    if k in vistos or ahora - t > datetime.timedelta(hours=12):
        continue
    areas = sorted([a for a in caps['ap'] if dentro(f['lon'], f['lat'], a[2])], key=lambda a: a[7])
    if areas:
        n = f'{areas[0][1]} {areas[0][0]}'
        nuevos.setdefault(n, []).append(f)
        vistos.add(k)
for n, fs in nuevos.items():
    avisos.append({'title': f'Foco de calor en {n}', 'body': f'{len(fs)} {"foco nuevo" if len(fs) == 1 else "focos nuevos"} detectados por satélite (NASA FIRMS). Confirmar en el terreno.', 'url': APP + '#mapa', 'tag': 'foco-' + n})
est['focos'] = sorted(vistos)[-800:]

# 2) Incidentes de gravedad alta cargados desde la última revisión
desde = est.get('incidentes_desde') or (ahora - datetime.timedelta(hours=1)).isoformat()
TIPOS = {'fuego': 'Fuego o quema', 'caza': 'Caza furtiva', 'pesca': 'Pesca ilegal', 'tala': 'Tala o extracción', 'ganado': 'Ganado en el área', 'basura': 'Basura o contaminación', 'camino': 'Camino cortado', 'intrusion': 'Ingreso no autorizado', 'fauna_herida': 'Fauna herida o muerta', 'otro': 'Otro'}
try:
    incs = api('incidentes?select=id,tipo,area,eco,creado&gravedad=eq.alta&creado=gt.' + urllib.parse.quote(desde) + '&order=creado.asc') or []
except Exception as e:
    print('No se pudieron leer los incidentes:', e)
    incs = []
for x in incs:
    avisos.append({'title': f'Incidente grave: {TIPOS.get(x["tipo"], x["tipo"])}', 'body': f'Reportado en {x.get("area") or x.get("eco") or "Corrientes"}. Abrí el modo guardaparque para ver el detalle.', 'url': APP + '#gp', 'tag': 'inc-' + x['id']})
    desde = max(desde, x['creado'])
est['incidentes_desde'] = desde if incs else max(desde, (ahora - datetime.timedelta(minutes=30)).isoformat())

# 3) Pedidos de rescate en la ciudad: se avisan todos los nuevos
SIT = {'herido': 'herido', 'atrapado': 'atrapado', 'en_peligro': 'en peligro', 'cria': 'cría sola', 'suelto': 'suelto', 'muerto': 'muerto', 'otro': 'otro'}
rdesde = est.get('rescates_desde') or (ahora - datetime.timedelta(hours=1)).isoformat()
try:
    rescs = api('rescates?select=id,animal,situacion,lugar,creado&estado=eq.pendiente&creado=gt.' + urllib.parse.quote(rdesde) + '&order=creado.asc') or []
except Exception as e:
    print('No se pudieron leer los rescates:', e)
    rescs = []
for x in rescs:
    que = (x.get('animal') or 'Animal silvestre') + ' ' + SIT.get(x['situacion'], '')
    avisos.append({'title': 'Pedido de rescate en Corrientes', 'body': que.strip() + (' · ' + x['lugar'] if x.get('lugar') else '') + '. Tocá para ver dónde.', 'url': APP + '#rescates', 'tag': 'resc-' + x['id']})
    rdesde = max(rdesde, x['creado'])
est['rescates_desde'] = rdesde
# Privacidad: el teléfono de quien avisó se borra a los 90 días
try:
    viejo = (ahora - datetime.timedelta(days=90)).isoformat()
    api('rescates?contacto=not.is.null&creado=lt.' + urllib.parse.quote(viejo), 'PATCH', {'contacto': None})
except Exception as e:
    print('No se pudieron limpiar teléfonos viejos:', e)

# Envío
enviados = 0
if avisos:
    subs = api('suscripciones?select=id,endpoint,p256dh,auth') or []
    for s in subs:
        for a in avisos:
            try:
                webpush(subscription_info={'endpoint': s['endpoint'], 'keys': {'p256dh': s['p256dh'], 'auth': s['auth']}},
                        data=json.dumps(a, ensure_ascii=False), vapid_private_key=VAPID,
                        vapid_claims={'sub': 'https://rothmarcos9.github.io'}, ttl=6 * 3600)
                enviados += 1
            except WebPushException as e:
                code = getattr(e.response, 'status_code', None)
                if code in (404, 410):
                    api(f'suscripciones?id=eq.{s["id"]}', 'DELETE')
                    break
                print('Error de envío', code)
print(f'{len(avisos)} avisos, {enviados} envíos')
guardado = False
if EN_BASE:
    try:
        req = urllib.request.Request(f'{URL}/rest/v1/estado_avisos', data=json.dumps({'k': 'avisos', 'v': est}).encode(), method='POST',
                                     headers={'apikey': KEY, 'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=minimal',
                                              **({'Authorization': f'Bearer {KEY}'} if KEY.startswith('ey') else {})})
        urllib.request.urlopen(req, timeout=60).read()
        guardado = True
    except Exception as e:
        print('No se pudo guardar el estado en la base:', e)
if not guardado:
    with open(ESTADO, 'w', encoding='utf-8') as f:
        json.dump(est, f, ensure_ascii=False)
