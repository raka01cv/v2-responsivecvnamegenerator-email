import { decode as decodePng, encode as encodePng } from 'fast-png';
import jpeg from 'jpeg-js';
import { Buffer } from 'node:buffer';
import { requiredAssets, compose, WIDTH, HEIGHT } from '../imageGenerator.js';
import { createHandler } from './handler.js';
import cellA from '../images/A.png';
import cellB from '../images/B.png';
import cellC from '../images/C.png';
import cellD from '../images/D.png';
import cellE from '../images/E.png';
import cellF from '../images/F.png';
import cellG from '../images/G.png';
import cellH from '../images/H.png';
import cellI from '../images/I.png';
import cellJ from '../images/J.png';
import cellK from '../images/K.png';
import cellL from '../images/L.png';
import cellM from '../images/M.png';
import cellN from '../images/N.png';
import cellO from '../images/O.png';
import cellP from '../images/P.png';
import cellQ from '../images/Q.png';
import cellR from '../images/R.png';
import cellS from '../images/S.png';
import cellT from '../images/T.png';
import cellU from '../images/U.png';
import cellV from '../images/V.png';
import cellW from '../images/W.png';
import cellX from '../images/X.png';
import cellY from '../images/Y.png';
import cellZ from '../images/Z.png';
import cellSpace from '../images/Space.png';
import cellPeriod from '../images/period.png';
import backgroundImage from '../images/display_field_v2.jpg';

// All images are fixed, trusted binary modules from this deployment.
const BUNDLED_ASSETS = new Map([
  ['A.png', cellA],
  ['B.png', cellB],
  ['C.png', cellC],
  ['D.png', cellD],
  ['E.png', cellE],
  ['F.png', cellF],
  ['G.png', cellG],
  ['H.png', cellH],
  ['I.png', cellI],
  ['J.png', cellJ],
  ['K.png', cellK],
  ['L.png', cellL],
  ['M.png', cellM],
  ['N.png', cellN],
  ['O.png', cellO],
  ['P.png', cellP],
  ['Q.png', cellQ],
  ['R.png', cellR],
  ['S.png', cellS],
  ['T.png', cellT],
  ['U.png', cellU],
  ['V.png', cellV],
  ['W.png', cellW],
  ['X.png', cellX],
  ['Y.png', cellY],
  ['Z.png', cellZ],
  ['Space.png', cellSpace],
  ['period.png', cellPeriod],
  ['display_field_v2.jpg', backgroundImage]
]);

// Cache trusted decoded assets only (no user names or generated attachments).
const MAX_CACHE_BYTES = 16 * 1024 * 1024;
const decodedCache = new Map();
let cachedBytes = 0;
function getCached(asset) {
  const image = decodedCache.get(asset);
  if (image) { decodedCache.delete(asset); decodedCache.set(asset, image); }
  return image;
}
function cacheDecoded(asset, image) {
  const size = image.data.byteLength;
  if (size > MAX_CACHE_BYTES) return;
  while (cachedBytes + size > MAX_CACHE_BYTES && decodedCache.size) {
    const oldest = decodedCache.keys().next().value;
    cachedBytes -= decodedCache.get(oldest).data.byteLength;
    decodedCache.delete(oldest);
  }
  decodedCache.set(asset, image);
  cachedBytes += size;
}

// Emit only fixed stage names, image formats and safe error classifications.
// Never log the name, individual letter filenames, URLs, image data, credentials,
// raw exception messages or stack traces.
function classifyError(error) {
  const name = ['TypeError','RangeError','SyntaxError','AbortError','TimeoutError','Error'].includes(error?.name) ? error.name : 'Other';
  const message = typeof error?.message === 'string' ? error.message : '';
  let reason = 'unclassified';
  const known = new Map([
    ['Invalid asset configuration','invalid_asset_configuration'],
    ['Missing bundled asset','missing_bundled_asset'],
    ['Unexpected decoded image format','unexpected_decoded_image_format'],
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
async function renderPng(name) {
  let stage='asset_loading';
  try {
    const assets=new Map();
    for(const asset of requiredAssets(name)){
      const format=asset.endsWith('.jpg') ? 'jpeg' : 'png';
      let assetStage='bundled_asset_read';
      try {
        const cached=getCached(asset);
        if(cached){assets.set(asset,cached);continue;}
        const binary=BUNDLED_ASSETS.get(asset);
        if(!(binary instanceof ArrayBuffer))throw new Error('Missing bundled asset');
        if(binary.byteLength>5*1024*1024)throw new Error('Asset too large');
        const bytes=new Uint8Array(binary);
        assetStage='asset_decode';
        const image=format==='jpeg'
          ? jpeg.decode(bytes,{useTArray:true,formatAsRGBA:true,maxResolutionInMP:16,maxMemoryUsageInMB:128})
          : decodePng(bytes);
        if(format==='png' && (image.depth!==8 || image.channels!==4))throw new Error('Unexpected decoded image format');
        assetStage='asset_dimensions';
        if(image.width*image.height>16000000)throw new Error('Asset dimensions too large');
        if(!Number.isInteger(image.width) || !Number.isInteger(image.height) ||
           image.width<=0 || image.height<=0 || image.data.length!==image.width*image.height*4)
          throw new Error('Unexpected decoded image format');
        cacheDecoded(asset,image);
        assets.set(asset,image);
      } catch(error) {
        logFailure(assetStage,error,format);
        throw error;
      }
    }
    checkpoint(stage);
    stage='image_composition';
    const pixels=compose(name,assets);
    const data=new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength);
    checkpoint(stage);
    stage='png_encoding';
    const encoded=encodePng({width:WIDTH,height:HEIGHT,data,depth:8,channels:4});
    checkpoint(stage);
    stage='base64_encoding';
    const attachment=Buffer.from(encoded.buffer,encoded.byteOffset,encoded.byteLength).toString('base64');
    checkpoint(stage);
    return attachment;
  } catch(error) {
    logFailure(stage,error);
    throw error;
  }
}
export default { fetch:createHandler(renderPng) };
