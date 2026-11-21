(()=>{
'use strict';
const root=document.getElementById('content');
const data=window.DIGIMON_DATA;
if(!root||!data||!Array.isArray(data.mon))return;
const names=new Map(data.mon.map((m,i)=>[m.n,i]));
const src=i=>'images/'+encodeURIComponent(data.mon[i].i);
function addImage(el,i,cls){
 if(el.querySelector(':scope > img.digi-img'))return;
 const img=document.createElement('img');img.className='digi-img '+cls;
 img.src=src(i);img.alt=data.mon[i].n;img.loading='lazy';
 img.onerror=()=>img.remove();el.prepend(img);
}
function decorate(){
 root.querySelectorAll('button[data-mon]').forEach(el=>{
  const i=Number(el.dataset.mon);
  if(Number.isInteger(i)&&data.mon[i])addImage(el,i,'digi-small');
 });
 root.querySelectorAll('h2.title').forEach(el=>{
  const i=names.get(el.textContent.trim());
  if(i===undefined)return;
  const parent=el.parentElement;
  if(parent.querySelector(':scope > img.digi-hero'))return;
  const img=document.createElement('img');img.className='digi-hero';
  img.src=src(i);img.alt=data.mon[i].n;img.loading='lazy';
  img.onerror=()=>img.remove();el.after(img);
 });
}
const observer=new MutationObserver(()=>{observer.disconnect();decorate();observer.observe(root,{childList:true,subtree:true});});
decorate();observer.observe(root,{childList:true,subtree:true});
})();
