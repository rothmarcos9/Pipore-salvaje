# Modelo de reconocimiento de sonidos

`birdnet-v3.onnx` es el modelo **BirdNET+ V3.0** (versión de BirdNET Live, 10K FP16), sin modificar.
Lo desarrolla el BirdNET-Team (K. Lisa Yang Center for Conservation Bioacoustics, Cornell Lab of
Ornithology, y Universidad Tecnológica de Chemnitz). Origen:
https://github.com/birdnet-team/birdnet-live-app (commit c61c2ba5036d73f102cca9b54557184aee7dedab),
SHA-256 fa5611f56f8f84c0f36d6a40aed1e21e3abcf67340779dca084f4cccab8d1231.

- Licencia: Apache 2.0 (ver `MODEL_LICENSE`), con la política de uso responsable de `ACCEPTABLE_USE.md`.
- Piporé Salvaje es una aplicación independiente: no está avalada por el proyecto BirdNET.
- `indice.json` relaciona las salidas del modelo con las especies de la lista de Corrientes
  (y algunos sonidos no animales como disparos o motosierras). Lo armó Piporé Salvaje a partir de
  la tabla de etiquetas del modelo y sus multiplicadores para falsos positivos.

Las sugerencias del modelo son probabilísticas: en la app siempre se muestran como sugerencia
"a confirmar por los técnicos".
