"""Servicio de reconocimiento de fauna por foto (BioCLIP restringido a las especies de Corrientes)."""
import io, json
import numpy as np, open_clip, torch
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

torch.set_num_threads(2)
model, _, prep = open_clip.create_model_and_transforms('hf-hub:imageomics/bioclip')
model.eval()
T = torch.from_numpy(np.load('emb.npy'))
SCI = json.load(open('sci.json'))
ESCALA = float(model.logit_scale.exp())

app = FastAPI(title='Piporé Salvaje - reconocedor de fotos')
app.add_middleware(CORSMiddleware, allow_origins=['https://rothmarcos9.github.io', 'http://localhost:8766'],
                   allow_methods=['GET', 'POST'], allow_headers=['*'])

@app.get('/')
def estado():
    return {'ok': True, 'especies': len(SCI), 'modelo': 'BioCLIP (imageomics/bioclip)'}

@app.post('/identificar')
async def identificar(foto: UploadFile = File(...)):
    b = await foto.read()
    if len(b) > 8_000_000:
        raise HTTPException(413, 'La foto es muy grande')
    try:
        im = Image.open(io.BytesIO(b)).convert('RGB')
    except Exception:
        raise HTTPException(400, 'No es una imagen válida')
    with torch.no_grad():
        f = model.encode_image(prep(im).unsqueeze(0))
        f = f / f.norm(dim=-1, keepdim=True)
        p = (ESCALA * f @ T.T).softmax(dim=-1)[0]
    v, i = torch.topk(p, 5)
    return {'resultados': [{'sci': SCI[int(k)], 'p': round(float(x), 4)} for x, k in zip(v, i)]}
