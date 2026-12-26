# Piporé Salvaje

*Pypore* significa "huella" en guaraní.

**App:** https://rothmarcos9.github.io/Pipore-salvaje/

Prototipo de app para registrar fauna silvestre en la provincia de Corrientes.
Se pensó para presentar a la Dirección de Parques y Reservas.

Cada registro lleva:

- una foto, una grabación de sonido o las dos,
- la ubicación tomada del GPS del celular,
- la ecorregión y el departamento,
- la especie, con su estado de conservación y su origen (nativa, exótica o exótica invasora).

La app se instala en el celular y funciona sin internet. Los registros que se hacen sin señal se envían solos cuando vuelve la conexión.

## Qué incluye

- **Avisos al celular (Web Push)** para el personal técnico: focos de calor dentro de áreas protegidas e incidentes de gravedad alta. Los envía la tarea `.github/workflows/avisos.yml` cada 15 minutos; necesita los secretos `SUPABASE_SERVICE_KEY` y `VAPID_PRIVATE_KEY` en GitHub (Settings → Secrets and variables → Actions).
- **Términos de uso y privacidad:** `privacidad.html`.
- **Portales del Iberá:** pestaña Portales con los 10 accesos públicos (cómo llegar, qué hacer, servicios, horarios) y su ubicación en el mapa. Fuentes: Guía de Turismo de Naturaleza Iberá 2025, Parques Nacionales y OpenStreetMap (`portales.json`).
- **Especies por lugar:** al tocar en el mapa una ecorregión, parque, reserva o portal se ven sus especies más registradas; en la pestaña Especies se elige el lugar (ecorregión, área protegida o zona de 10 km alrededor de cada portal) y aparecen las especies con registros ahí, de la más registrada a la menos (datos de GBIF: iNaturalist, eBird y museos; ver `lugares_especies.json`).
- **Áreas protegidas oficiales (IGN):** parques y reservas nacionales, provinciales y municipales, la Reserva Natural de la Defensa Campo Avalos, el sitio Ramsar Iberá y la reserva íctica Isoró.
- **Registro por sonido:** se graba hasta un minuto de canto o llamada (aves, ranas, carayá) o se elige un audio ya grabado. La app muestra el espectrograma y el técnico lo escucha al validar. Los audios se guardan en el depósito `sonidos` de Supabase.
- **Reconocimiento automático del sonido:** con el modelo BirdNET+ V3.0 (Cornell Lab of Ornithology y TU Chemnitz, licencia Apache 2.0) la app sugiere hasta tres especies de la lista de Corrientes, siempre como sugerencia a confirmar por los técnicos. También avisa si se oyen disparos, motosierras o motores. Corre en el celular: la primera vez descarga 82 MB y después funciona sin internet. Ver `modelo/LEEME.md`.
- **915 especies de Corrientes:** aves, peces, mamíferos, reptiles, anfibios e invasoras. Traen la categoría nacional de conservación, las especies Monumento Natural y avisos para las especies venenosas.
- **Mapa oficial:** límite provincial, departamentos y localidades del IGN. Ecorregiones, ríos y áreas protegidas del Ministerio de Ambiente de la Nación (IDE Ambiental).
- **Fotos de referencia de 115 especies** tomadas de iNaturalist. Tienen licencia Creative Commons y el crédito de cada autor está en `fotos.json`.
- **Validación por técnicos:** los técnicos validan o rechazan registros y descargan los datos en CSV.
- **Ubicaciones protegidas:** las especies amenazadas se muestran al público en un área aproximada de unos 10 km.

- **Mi recorrido:** cualquier persona graba su trayecto por GPS, ve los animales que registró en el camino y lo descarga en GPX o GeoJSON. Queda solo en el celular (`recorrido.js`). Graba mientras la app está abierta con la pantalla prendida.
- **Compartir:** cada registro y cada recorrido se convierte en una imagen o un video vertical para redes (`compartir.js`). Se arma en el celular y no muestra la ubicación de especies protegidas.
- **Fondos satelitales:** detalle (Esri World Imagery, no es del día), del día (NASA GIBS, VIIRS, 250 m) y casi en vivo (GOES-East, cada 10 minutos, 1 km).

## Conectar el servidor (Supabase)

Sin servidor, la app funciona en modo demostración: guarda los registros solo en el celular. Para conectarla:

1. Crear una cuenta gratis en [supabase.com](https://supabase.com) y un proyecto nuevo, con región São Paulo.
2. En **SQL Editor**, pegar el contenido de `supabase/esquema.sql` y ejecutarlo.
3. En **Project Settings → API**, copiar la *Project URL* y la clave *anon public* en `config.js`.
4. En **Authentication → URL Configuration**, poner la dirección de la app como *Site URL*. La dirección es `https://rothmarcos9.github.io/Pipore-salvaje/`.
5. Para habilitar a un técnico: la persona entra una vez a la app con su correo, desde el botón del encabezado. Después se ejecuta la consulta que está al final de `esquema.sql`.

Los registros quedan en la tabla `registros`. La columna `geom` está en EPSG:4326 y se puede abrir directo desde QGIS con una conexión PostGIS.

## Archivos

| Archivo | Qué es |
| --- | --- |
| `index.html` | La app |
| `sw.js` | Guarda la app en el celular para usarla sin internet |
| `config.js` | Datos de conexión al servidor |
| `species.json` | Listado de especies |
| `capas.json` | Capas del mapa, simplificadas a unos 200 m |
| `fotos/`, `fotos.json` | Fotos de referencia y sus créditos |
| `supabase/esquema.sql` | Tablas, permisos y almacenamiento de fotos y sonidos |

Después de cambiar cualquier archivo, hay que subir la versión en `sw.js` (`ps-v1` → `ps-v2`). Si no se cambia, los celulares no se actualizan.
