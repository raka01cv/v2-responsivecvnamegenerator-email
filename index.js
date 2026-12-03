import { validateName, MAX_NAME_LENGTH } from './wordFilter.js';
import { WIDTH, HEIGHT, requiredAssets, compose, filename } from './imageGenerator.js';
import { emailConfigured, initEmailVerification, sendImageByEmail } from './emailService.js';
const $=id=>document.getElementById(id);
const input=$('nameInput'), canvas=$('imageContainer'), ctx=canvas.getContext('2d');
const generate=$('generateButton'), download=$('downloadButton'), email=$('emailButton');
let name='', revision=0, busy=false, verified=false;
const cache=new Map();
function status(message='',type='') { $('statusMessage').textContent=message; $('statusMessage').className='status '+type; }
function buttons() {
  input.disabled=busy; generate.disabled=busy;
  download.disabled=busy||!name; email.disabled=busy||!name||!emailConfigured||!verified;
}
function clear() {
  revision++; name=''; canvas.hidden=true; $('placeholder').hidden=false;
  ctx.clearRect(0,0,WIDTH,HEIGHT); input.removeAttribute('aria-invalid');
  $('count').textContent=`${input.value.length} / ${MAX_NAME_LENGTH}`;
  status(); buttons();
}
function loadAsset(asset) {
  if(!cache.has(asset)) {
    const promise=new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>{
        try {
          const scratch=document.createElement('canvas'); scratch.width=image.naturalWidth; scratch.height=image.naturalHeight;
          const c=scratch.getContext('2d'); c.drawImage(image,0,0);
          resolve(c.getImageData(0,0,scratch.width,scratch.height));
        } catch(e) { reject(e); }
      };
      image.onerror=()=>reject(new Error('Missing image: '+asset));
      image.src='images/'+asset;
    }).catch(error=>{cache.delete(asset);throw error;});
    cache.set(asset,promise);
  }
  return cache.get(asset);
}
$('nameForm').addEventListener('submit',async e=>{
  e.preventDefault(); if(busy)return; clear(); const current=revision;
  const result=validateName(input.value);
  if(!result.valid){input.setAttribute('aria-invalid','true');status(result.message,'error');return;}
  status('Generating image...');
  try {
    const assets=new Map(await Promise.all(requiredAssets(result.name).map(async asset=>[asset,await loadAsset(asset)])));
    if(current!==revision)return;
    ctx.putImageData(new ImageData(compose(result.name,assets),WIDTH,HEIGHT),0,0);
    name=result.name; canvas.setAttribute('aria-label','Generated name: '+name);
    canvas.hidden=false; $('placeholder').hidden=true; status('Your image is ready.','success');
  } catch(error) { if(current===revision){status('Unable to generate image. Check that the image files are available.','error');console.error(error);} }
  finally { if(current===revision)buttons(); }
});
input.addEventListener('input',clear);
download.addEventListener('click',async()=>{
  if(busy||!name)return; busy=true; buttons();
  try {
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('PNG export failed.')),'image/png'));
    const url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url; a.download=filename(name); document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000); status('Your download has started.','success');
  } catch { status('Could not download the image. Please try again.','error'); }
  finally { busy=false; buttons(); }
});
email.addEventListener('click',async()=>{
  if(busy||!name||!verified||!emailConfigured)return;
  busy=true; buttons(); status('Sending image...');
  try { await sendImageByEmail(name); status('Email accepted for delivery.','success'); }
  catch(error) { status(error.message||'Unable to send email.','error'); }
  finally { verified=false; busy=false; buttons(); }
});
if(emailConfigured){ $('emailNote').hidden=true; $('emailPanel').hidden=false;
  initEmailVerification((ready,message='')=>{verified=ready; $('verificationStatus').textContent=message;buttons();}); }
clear();
