(()=>{
'use strict';
const root=document.getElementById('content');
const data=window.DIGIMON_DATA;
const ingame=window.DIGIMON_INGAME;
if(!root||!data?.mon||!ingame?.mon)return;

const byName=new Map(data.mon.map(m=>[m.n,m]));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({
 '&':'&amp;','<':'&lt;','>':'&gt;',
 '"':'&quot;',"'":'&#39;'
}[c]));

function decorate(){
 root.querySelectorAll('h2.title').forEach(title=>{
  const parent=title.parentElement;
  if(!parent||parent.querySelector(':scope > .ingame-gallery'))return;

  const m=byName.get(title.textContent.trim());
  if(!m)return;

  const info=ingame.mon[m.no];
  if(!info)return;

  const no=Number(m.no);
  if(!Number.isInteger(no)||no<1||no>476)return;

  const gallery=document.createElement('section');
  gallery.className='ingame-gallery';
  const base='images/ingame/'+no;
  let html='';

  if(info.d){
   html+=`<h3>인게임 도감 화면</h3>
   <img class="ingame-capture" src="${base}.webp"
   alt="${esc(m.n)} 인게임 도감" loading="lazy">`;
  }

  if(Array.isArray(info.s)&&info.s.length){
   html+='<h3>전용 기술 애니메이션</h3>';
   info.s.forEach((name,i)=>{
    html+=`<div class="ingame-skill">
     <div class="ingame-skill-name">${esc(name)}</div>
     <img src="${base}-s${i+1}.webp"
     alt="${esc(name)}" loading="lazy">
     </div>`;
   });
  }

  gallery.innerHTML=html;
  parent.appendChild(gallery);
 });
}

const observer=new MutationObserver(()=>{
 observer.disconnect();
 decorate();
 observer.observe(root,{childList:true,subtree:true});
});

decorate();
observer.observe(root,{childList:true,subtree:true});
})();
