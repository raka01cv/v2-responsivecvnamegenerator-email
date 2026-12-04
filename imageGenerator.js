// Shared image geometry. Browser and backend use the same composition.
export const WIDTH = 1200;
export const HEIGHT = 300;
export const BACKGROUND = 'display_field_v2.jpg';
export function assetName(character) {
  if (character === ' ') return 'Space.png';
  if (character === '.') return 'period.png';
  if (!/^[a-z]$/i.test(character)) throw new Error('Unsupported character');
  return character.toUpperCase() + '.png';
}
export function filename(name) {
  return 'CellaVision_' + name.toUpperCase().replace(/[ .]+/g,'_').replace(/^_+|_+$/g,'') + '.png';
}
export function layout(name) {
  const gap = 6;
  const size = Math.min(150, Math.floor((WIDTH - 48 - gap*(name.length-1))/name.length));
  const total = size*name.length + gap*(name.length-1);
  return [...name].map((letter,i) => ({ asset: assetName(letter), x: Math.floor((WIDTH-total)/2)+i*(size+gap), y: Math.floor((HEIGHT-size)/2), size }));
}
// Nearest-neighbor sampling and alpha compositing onto an opaque white base.
// This keeps the PNG independent of device viewport size.
function paint(output, image, x, y, w, h, cover=false) {
  const scale = (cover ? Math.max : Math.min)(w/image.width,h/image.height);
  const sw = image.width*scale, sh=image.height*scale;
  const dx=x+(w-sw)/2, dy=y+(h-sh)/2;
  for (let row=y;row<y+h;row++) for (let col=x;col<x+w;col++) {
    const sx=Math.floor((col+0.5-dx)/scale), sy=Math.floor((row+0.5-dy)/scale);
    if(sx<0||sy<0||sx>=image.width||sy>=image.height) continue;
    const s=(sy*image.width+sx)*4, d=(row*WIDTH+col)*4;
    const alpha=image.data[s+3]/255;
    for(let k=0;k<3;k++) output[d+k]=Math.round(image.data[s+k]*alpha+output[d+k]*(1-alpha));
  }
}
export function compose(name, assets) {
  const output = new Uint8ClampedArray(WIDTH*HEIGHT*4).fill(255);
  const bg=assets.get(BACKGROUND);
  if(!bg) throw new Error('Missing background');
  paint(output,bg,0,0,WIDTH,HEIGHT,true);
  for(const item of layout(name)) {
    const image=assets.get(item.asset);
    if(!image) throw new Error('Missing letter asset');
    paint(output,image,item.x,item.y,item.size,item.size);
  }
  return output;
}
export function requiredAssets(name) {
  return [...new Set([BACKGROUND,...layout(name).map(item=>item.asset)])];
}
