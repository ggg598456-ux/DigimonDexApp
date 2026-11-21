import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const base='https://jsuk.cloud/images/ingame/';
const dest='app/src/main/assets/images/ingame';
const limit=Number(process.argv[2]||10);
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync('app/src/main/assets/ingame.js','utf8'),ctx);
const entries=Object.entries(ctx.window.DIGIMON_INGAME.mon);
const files=[];
for(const [no,info] of entries){
 if(info.d)files.push(`${no}.webp`);
 for(let i=0;i<(info.s||[]).length;i++)files.push(`${no}-s${i+1}.webp`);
}
fs.mkdirSync(dest,{recursive:true});
const valid=b=>b.length>=12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ok=0,skip=0,fail=[];
for(const name of files.slice(0,limit)){
 const target=path.join(dest,name);
 if(fs.existsSync(target)&&valid(fs.readFileSync(target))){skip++;console.log('SKIP',name);continue;}
 let done=false;
 for(let attempt=1;attempt<=3&&!done;attempt++){
  try{
   const res=await fetch(base+name,{signal:AbortSignal.timeout(30000)});
   if(!res.ok)throw Error(`HTTP ${res.status}`);
   const data=Buffer.from(await res.arrayBuffer());
   if(!valid(data))throw Error('WebP 형식 아님');
   fs.writeFileSync(target+'.part',data);
   fs.renameSync(target+'.part',target);
   console.log('OK',name,(data.length/1024).toFixed(1)+'KB');ok++;done=true;
  }catch(e){console.log('RETRY',name,attempt,e.message);if(attempt===3)fail.push(name);else await sleep(1500);}
 }
 await sleep(400);
}
console.log(`완료: 성공 ${ok}, 기존 ${skip}, 실패 ${fail.length}`);
if(fail.length)console.log('실패 목록:',fail.join(', '));
