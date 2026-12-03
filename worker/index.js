import { PNG } from 'pngjs';
import jpeg from 'jpeg-js';
import { Buffer } from 'node:buffer';
import { requiredAssets, compose, WIDTH, HEIGHT } from '../imageGenerator.js';
import { createHandler } from './handler.js';

// Emit only fixed stage names, image formats and safe error classifications.
// Never log the name, individual letter filenames, URLs, image data, credentials,
// raw exception messages or stack traces.
function classifyError(error) {
  const name = ['TypeError','RangeError','SyntaxError','AbortError','TimeoutError','Error'].includes(error?.name) ? error.name : 'Other';
  const message = typeof error?.message === 'string' ? error.message : '';
  let reason = 'unclassified';
  const known = new Map([
    ['Invalid asset configuration','invalid_asset_configuration'],
    ['Missing asset','asset_fetch_failed'],
    ['Asset too large','asset_too_large'],
    ['Asset dimensions too large','asset_dimensions_too_large'],
    ['Missing background','missing_background'],
    ['Missing letter asset','missing_letter_asset']
  ]);
  if (known.has(message)) reason = known.get(message);
  else if (/illegal invocation/i.test(message)) reason = 'illegal_invocation';
  else if (/not a function/i.test(message)) reason = 'not_a_function';
  else if (/cannot read (properties|property) of (undefined|null)/i.test(message)) reason = 'missing_property';
  else if (/redirect/i.test(message)) reason = 'redirect_error';
  else if (/not implemented|not supported|unsupported/i.test(message)) reason = 'unsupported_operation';
  else if (/fetch failed|network error/i.test(message)) reason = 'network_error';
  else if (name === 'TimeoutError' || name === 'AbortError') reason = 'request_interrupted';
  return { errorType:name, reason };
}
function logFailure(stage,error,format) {
  console.error('image_diagnostic',{
    stage,
    ...(format ? {format} : {}),
    ...classifyError(error)
  });
}
function checkpoint(stage) {
  console.info('image_diagnostic',{stage,outcome:'passed'});
}
async function renderPng(name, baseUrl) {
  let stage='asset_configuration';
  try {
    const base=new URL(baseUrl);
    if(base.protocol!=='https:' || !base.pathname.endsWith('/'))throw new Error('Invalid asset configuration');
    checkpoint(stage);
    stage='asset_loading';
    const assets=new Map(await Promise.all(requiredAssets(name).map(async asset=>{
      const format=asset.endsWith('.jpg') ? 'jpeg' : 'png';
      let assetStage='asset_fetch';
      try {
        const response=await fetch(new URL(asset,base),{redirect:'error',signal:AbortSignal.timeout(10000)});
        if(!response.ok){
          console.error('image_diagnostic',{stage:assetStage,format,status:response.status,reason:'asset_http_error'});
          throw new Error('Missing asset');
        }
        assetStage='asset_read';
        const bytes=Buffer.from(await response.arrayBuffer());
        if(bytes.length>5*1024*1024)throw new Error('Asset too large');
        assetStage='asset_decode';
        const image=format==='jpeg' ? jpeg.decode(bytes,{useTArray:true,maxResolutionInMP:16,maxMemoryUsageInMB:128}) : PNG.sync.read(bytes);
        assetStage='asset_dimensions';
        if(image.width*image.height>16000000)throw new Error('Asset dimensions too large');
        return [asset,image];
      } catch(error) {
        logFailure(assetStage,error,format);
        throw error;
      }
    })));
    checkpoint(stage);
    stage='image_composition';
    const data=Buffer.from(compose(name,assets));
    checkpoint(stage);
    stage='png_encoding';
    const encoded=PNG.sync.write({width:WIDTH,height:HEIGHT,data});
    checkpoint(stage);
    stage='base64_encoding';
    const attachment=encoded.toString('base64');
    checkpoint(stage);
    return attachment;
  } catch(error) {
    logFailure(stage,error);
    throw error;
  }
}
export default { fetch:createHandler(renderPng) };
