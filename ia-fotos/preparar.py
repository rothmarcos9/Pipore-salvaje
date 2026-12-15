"""Arma la descripción taxonómica de cada especie (GBIF) y precalcula su vector de texto con BioCLIP."""
import json, time, urllib.parse, urllib.request
import numpy as np, open_clip, torch

esp = json.load(open('especies.json'))  # [[sci, comun], ...]
def gbif(sci):
    for t in range(3):
        try:
            u = 'https://api.gbif.org/v1/species/match?name=' + urllib.parse.quote(sci)
            return json.load(urllib.request.urlopen(u, timeout=30))
        except Exception:
            time.sleep(2)
    return {}
textos, sci = [], []
for s, comun in esp:
    g = gbif(s)
    rangos = [g.get(k) for k in ('kingdom', 'phylum', 'class', 'order', 'family')]
    tax = ' '.join([r for r in rangos if r] + [s])
    textos.append(f'a photo of {tax}.')
    sci.append(s)
model, _, _ = open_clip.create_model_and_transforms('hf-hub:imageomics/bioclip')
tok = open_clip.get_tokenizer('hf-hub:imageomics/bioclip')
model.eval(); out = []
with torch.no_grad():
    for i in range(0, len(textos), 64):
        f = model.encode_text(tok(textos[i:i + 64])); out.append(f / f.norm(dim=-1, keepdim=True))
np.save('emb.npy', torch.cat(out).numpy().astype('float32'))
json.dump(sci, open('sci.json', 'w'))
print(len(sci), 'especies listas')
