"""Convierte BioCLIP (imageomics/bioclip) para usarlo dentro del celular con ONNX Runtime Web.
Genera: modelo/bioclip-vis.onnx (codificador de imágenes, cuantizado a 8 bits),
modelo/bioclip-txt.bin (vectores de las especies de Corrientes, float16) y modelo/bioclip.json."""
import json, time, urllib.parse, urllib.request, io, os
import numpy as np, torch, open_clip
from PIL import Image

model, _, prep = open_clip.create_model_and_transforms('hf-hub:imageomics/bioclip')
tok = open_clip.get_tokenizer('hf-hub:imageomics/bioclip'); model.eval()
print('preproceso:', prep)

# 1) textos de las especies, con su taxonomía de GBIF
sp = json.load(open('species.json'))
def gbif(s):
    for t in range(3):
        try: return json.load(urllib.request.urlopen('https://api.gbif.org/v1/species/match?name=' + urllib.parse.quote(s), timeout=30))
        except Exception: time.sleep(2)
    return {}
sci, txt = [], []
for r in sp:
    s = r[1]
    if not s or s in sci: continue
    g = gbif(s); tax = ' '.join([g[k] for k in ('kingdom', 'phylum', 'class', 'order', 'family') if g.get(k)] + [s])
    sci.append(s); txt.append(f'a photo of {tax}.')
print(len(sci), 'especies; ejemplo:', txt[0])
with torch.no_grad():
    T = torch.cat([model.encode_text(tok(txt[i:i + 64])) for i in range(0, len(txt), 64)])
    T = T / T.norm(dim=-1, keepdim=True)
os.makedirs('modelo', exist_ok=True)
T.numpy().astype(np.float16).tofile('modelo/bioclip-txt.bin')

# 2) codificador de imágenes a ONNX y cuantizado
class Vis(torch.nn.Module):
    def __init__(s, m): super().__init__(); s.m = m
    def forward(s, x): f = s.m.encode_image(x); return f / f.norm(dim=-1, keepdim=True)
torch.onnx.export(Vis(model).eval(), torch.randn(1, 3, 224, 224), '/tmp/vis.onnx', input_names=['pixels'], output_names=['emb'], opset_version=17, dynamo=False)
from onnxruntime.quantization import quantize_dynamic, QuantType
quantize_dynamic('/tmp/vis.onnx', 'modelo/bioclip-vis.onnx', weight_type=QuantType.QUInt8)
print('tamaño ONNX:', os.path.getsize('modelo/bioclip-vis.onnx') / 1e6, 'MB')
json.dump({'sci': sci, 'dim': int(T.shape[1]), 'escala': float(model.logit_scale.exp()), 'tam': os.path.getsize('modelo/bioclip-vis.onnx'),
           'media': [0.48145466, 0.4578275, 0.40821073], 'desvio': [0.26862954, 0.26130258, 0.27577711], 'lado': 224},
          open('modelo/bioclip.json', 'w'))

# 3) prueba: torch vs ONNX cuantizado con fotos de portada
import onnxruntime as ort
ses = ort.InferenceSession('modelo/bioclip-vis.onnx')
for f in ['fotos/portada/jabiru-mycteria.jpg', 'fotos/portada/panthera-onca.jpg', 'fotos/portada/salminus-brasiliensis.jpg', 'fotos/portada/alectrurus-risora.jpg']:
    x = prep(Image.open(f).convert('RGB')).unsqueeze(0)
    with torch.no_grad(): a = Vis(model)(x)[0]
    b = torch.from_numpy(ses.run(None, {'pixels': x.numpy()})[0][0])
    for nom, e in (('torch', a), ('onnx8', b)):
        p = (model.logit_scale.exp() * e @ T.T).softmax(-1); v, i = torch.topk(p, 3)
        print(f, nom, [(sci[int(k)], round(float(q), 3)) for q, k in zip(v, i)])
    print('  similitud torch/onnx:', float(a @ b / b.norm()))
