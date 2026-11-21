(()=>{
'use strict';

const root=document.getElementById('content');
const mq=window.matchMedia('(orientation:landscape) and (min-width:761px)');
let page=0;
let pageSize=5;
let lastSignature='';
let pendingSelection=null;
let lastResults=null;
let savedScroll=0;
let savedAnchor=null;
let lastLandscape=mq.matches;
let restoring=false;
let selectedMon=null;
let portraitTarget=null;

function getResults(){
  return root.querySelector('.layout .results');
}
function capturePosition(){
  if(restoring)return;
  const results=getResults();
  if(!results)return;
  if(!mq.matches){
    savedScroll=results.scrollTop;
    const items=Array.from(results.querySelectorAll(':scope > .mon'));
    const top=results.getBoundingClientRect().top;
    const item=items.find(el=>el.getBoundingClientRect().bottom>top+2);
    if(item)savedAnchor=item.dataset.mon;
  }else{
    const item=results.querySelector('.mon:not([hidden])');
    if(item)savedAnchor=item.dataset.mon;
  }
}
function restorePosition(){
  const results=getResults();
  if(!results)return;
  restoring=true;
  if(!mq.matches){
    const item=Array.from(results.querySelectorAll(':scope > .mon'))
      .find(el=>el.dataset.mon===(portraitTarget!==null?portraitTarget:savedAnchor));
    portraitTarget=null;
    if(item){
      const top=item.getBoundingClientRect().top-
        results.getBoundingClientRect().top+results.scrollTop;
      results.scrollTop=Math.max(0,top);
    }else{
      results.scrollTop=savedScroll;
    }
  }
  requestAnimationFrame(()=>{restoring=false;});
}


const style=document.createElement('style');
style.textContent=`
@media (orientation:landscape) and (min-width:761px){
  .results{max-height:none!important;height:auto!important;overflow:visible!important}
  .results > .mon[hidden]{display:none!important}
  .page-controls{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:12px}
  .page-controls button{background:#203e65;color:#fff;border:1px solid #567db2;border-radius:8px;padding:9px 12px}
  .page-controls button:disabled{opacity:.35}
}
`;
document.head.appendChild(style);

function update(){
  const results=root.querySelector('.layout .results');
  const detail=document.getElementById('detail');
  if(!results||!detail)return;

  const items=Array.from(results.querySelectorAll(':scope > .mon'));
  const signature=items.map(el=>el.dataset.mon).join(',');
  const rebuilt=results!==lastResults;
  const changed=signature!==lastSignature;

  if(changed)page=0;
  const landscape=mq.matches;
  const rotated=landscape!==lastLandscape;
  lastLandscape=landscape;
  if(rotated&&!landscape&&selectedMon!==null)portraitTarget=selectedMon;
  if(rotated&&landscape&&savedAnchor!==null){
    const anchorIndex=items.findIndex(el=>el.dataset.mon===savedAnchor);
    if(anchorIndex>=0)pendingSelection=savedAnchor;
  }
  lastSignature=signature;
  lastResults=results;

  const selected=pendingSelection;
  pendingSelection=null;

  if(!mq.matches){
    items.forEach(el=>el.hidden=false);
    results.parentElement.querySelector('.page-controls')?.remove();

    if(selected!==null){
      const item=items.find(el=>el.dataset.mon===selected);
      if(item){
        requestAnimationFrame(()=>{
          const container=results;
          const top=item.getBoundingClientRect().top-container.getBoundingClientRect().top+container.scrollTop;
          container.scrollTop=Math.max(0,top);
        });
      }
    }
    return;
  }

  items.forEach(el=>el.hidden=false);
  const available=Math.max(180,Math.min(detail.getBoundingClientRect().height,window.innerHeight)-90);
  const itemHeight=items[0]?.getBoundingClientRect().height||65;
  pageSize=Math.max(2,Math.min(12,Math.floor(available/Math.max(1,itemHeight))));
  const pages=Math.max(1,Math.ceil(items.length/pageSize));

  if(selected!==null){
    const index=items.findIndex(el=>el.dataset.mon===selected);
    if(index>=0)page=Math.floor(index/pageSize);
  }

  page=Math.max(0,Math.min(page,pages-1));
  items.forEach((el,i)=>{
    el.hidden=i<page*pageSize||i>=(page+1)*pageSize;
  });

  let controls=results.parentElement.querySelector('.page-controls');
  if(!controls){
    controls=document.createElement('div');
    controls.className='page-controls';
    controls.innerHTML='<button type="button" data-page="-1">◀ 이전</button><span class="page-label"></span><button type="button" data-page="1">다음 ▶</button>';
    results.after(controls);
  }

  controls.querySelector('.page-label').textContent=(page+1)+' / '+pages;
  controls.querySelector('[data-page="-1"]').disabled=page===0;
  controls.querySelector('[data-page="1"]').disabled=page===pages-1;
}

document.addEventListener('click',e=>{
  const button=e.target.closest('[data-page]');
  if(!button)return;
  const scrollX=window.scrollX;
  const scrollY=window.scrollY;
  const rootScroll=document.scrollingElement?.scrollTop||0;
  button.blur();
  pendingSelection=null;
  page+=Number(button.dataset.page);
  update();
  const restore=()=>{
    window.scrollTo(scrollX,scrollY);
    if(document.scrollingElement)document.scrollingElement.scrollTop=rootScroll;
  };
  restore();
  requestAnimationFrame(restore);
});

document.addEventListener('click',e=>{
  const button=e.target.closest('[data-mon]');
  if(button){pendingSelection=button.dataset.mon;selectedMon=button.dataset.mon;}
},true);

const observer=new MutationObserver(()=>{
  requestAnimationFrame(update);
});
observer.observe(root,{childList:true});

document.addEventListener('scroll',e=>{
  if(e.target===getResults())capturePosition();
},true);
window.addEventListener('resize',()=>{
  requestAnimationFrame(()=>{
    update();
    restorePosition();
  });
});
window.addEventListener('orientationchange',()=>{
  requestAnimationFrame(()=>{
    update();
    restorePosition();
  });
});
requestAnimationFrame(update);
})();
