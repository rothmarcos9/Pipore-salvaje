// Piporé Salvaje: reconocimiento de fauna por foto con BioCLIP (ONNX Runtime Web, en el celular).
// Recibe la imagen ya preparada (1x3x224x224) y devuelve su vector de 512 valores.
let ort=null,session=null;
self.onmessage=async({data:m})=>{
  try{
    if(m.type==='init'){
      ort=await import(m.ortUrl);
      ort.env.wasm.wasmPaths=m.wasmBase;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.logLevel='error';
      session=await ort.InferenceSession.create(new Uint8Array(m.model),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
      self.postMessage({type:'ready'});return}
    if(m.type==='run'){
      const out=await session.run({pixels:new ort.Tensor('float32',m.pixels,[1,3,224,224])});
      const emb=Float32Array.from(out.emb.data);self.postMessage({type:'result',emb},[emb.buffer])}
  }catch(e){self.postMessage({type:'error',error:String(e&&e.message||e)})}
};
