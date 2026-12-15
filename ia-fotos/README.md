---
title: Piporé Salvaje - reconocedor de fotos
emoji: 🐾
colorFrom: yellow
colorTo: green
sdk: docker
app_port: 7860
pinned: false
license: mit
---

Reconocedor de fauna por foto para la app Piporé Salvaje (Corrientes, Argentina).
Usa el modelo BioCLIP (Imageomics, Ohio State University) comparando la foto solo con las
especies de la lista de Corrientes. Las fotos no se guardan: se analizan y se descartan.

POST /identificar (campo `foto`) → `{"resultados":[{"sci":"Panthera onca","p":0.81},...]}`
