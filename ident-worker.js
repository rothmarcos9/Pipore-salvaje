// Piporé Salvaje: reconocimiento de sonidos con BirdNET+ V3.0 (ONNX Runtime Web, en el celular).
// Recibe el modelo y el audio a 32 kHz; devuelve el puntaje máximo de cada salida pedida.
let ort=null,session=null;
self.onmessage=async({data:m})=>{
  try{
    if(m.type==='init'){
      ort=await import(m.ortUrl);
      ort.env.wasm.wasmPaths=m.wasmBase;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.logLevel='error';
      session=await ort.InferenceSession.create(new Uint8Array(m.model),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
      self.postMessage({type:'ready'});return}
    if(m.type==='run'){
      const a=m.audio,SR=32000,W=3*SR,H=Math.round(1.5*SR),want=m.idx,best=new Float32Array(want.length),
        starts=[];for(let s=0;s===0||s+W<=a.length+H;s+=H){starts.push(s);if(s+W>=a.length)break}
      for(let k=0;k<starts.length;k++){const w=new Float32Array(W);w.set(a.subarray(starts[k],Math.min(a.length,starts[k]+W)));
        const out=await session.run({input:new ort.Tensor('float32',w,[1,W])},['predictions']);const p=out.predictions.data;
        for(let j=0;j<want.length;j++)if(p[want[j]]>best[j])best[j]=p[want[j]];
        self.postMessage({type:'progress',done:k+1,total:starts.length})}
      self.postMessage({type:'result',best},[best.buffer])}
  }catch(e){self.postMessage({type:'error',error:String(e&&e.message||e)})}
};
