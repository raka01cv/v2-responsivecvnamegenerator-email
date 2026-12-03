import { PNG } from 'pngjs';
import jpeg from 'jpeg-js';
import { Buffer } from 'node:buffer';
import { requiredAssets, compose, WIDTH, HEIGHT } from '../imageGenerator.js';
import { createHandler } from './handler.js';

async function renderPng(name, baseUrl) {
  const base=new URL(baseUrl);
  if(base.protocol!=='https:' || !base.pathname.endsWith('/'))throw new Error('Invalid asset configuration');
  const assets=new Map(await Promise.all(requiredAssets(name).map(async asset=>{
    const response=await fetch(new URL(asset,base),{redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw new Error('Missing asset');
    const bytes=Buffer.from(await response.arrayBuffer());
    if(bytes.length>5*1024*1024)throw new Error('Asset too large');
    const image=asset.endsWith('.jpg') ? jpeg.decode(bytes,{useTArray:true,maxResolutionInMP:16,maxMemoryUsageInMB:128}) : PNG.sync.read(bytes);
    if(image.width*image.height>16000000)throw new Error('Asset dimensions too large');
    return [asset,image];
  })));
  const data=Buffer.from(compose(name,assets));
  return PNG.sync.write({width:WIDTH,height:HEIGHT,data}).toString('base64');
}
export default { fetch:createHandler(renderPng) };
