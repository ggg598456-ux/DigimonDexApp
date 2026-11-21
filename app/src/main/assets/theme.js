(()=>{
'use strict';
const style=document.createElement('style');
style.textContent=`
html[data-theme="light"]{color-scheme:light;background:#f4f7fc;color:#182c48}
html[data-theme="light"] body{background:#f4f7fc;color:#182c48}
html[data-theme="light"] header{background:#e8f0fc;border-color:#cad8ea}
html[data-theme="light"] .panel,html[data-theme="light"] .search{background:#fff;color:#182c48;border-color:#d1ddec}
html[data-theme="light"] .tabs button{background:#e0eafb;color:#21466e;border-color:#b8cce7}
html[data-theme="light"] .tabs button.active{background:#3475d6;color:#fff}
html[data-theme="light"] .mon{color:#182c48;border-color:#e1e8f1}
html[data-theme="light"] .mon:hover,html[data-theme="light"] .mon:focus{background:#e9f2ff}
html[data-theme="light"] .muted,html[data-theme="light"] .count{color:#526b88}
html[data-theme="light"] .pill{background:#dceafb;color:#204b83}
html[data-theme="light"] .chain button,html[data-theme="light"] .linkbtn{background:#e0eafb;color:#21466e;border-color:#b8cce7}
html[data-theme="light"] .section{color:#315d9b}
html[data-theme="light"] .item{border-color:#d9e3f0}
html[data-theme="light"] .card{background:#f6f9fe;border-color:#d1ddec}
html[data-theme="light"] .requirements{color:#304c6b}
html[data-theme="light"] .notice{background:#e0eafb;color:#21466e}
html[data-theme="light"] select{background:#fff;color:#182c48;border-color:#b8cce7}
#theme-toggle{position:absolute;right:12px;top:9px;border:1px solid #567db2;border-radius:9px;background:#203e65;color:#fff;padding:7px 10px;font-size:16px}
html[data-theme="light"] #theme-toggle{background:#fff;color:#21466e;border-color:#b8cce7}
header h1{padding-right:54px}
`;
document.head.appendChild(style);
const systemTheme=window.matchMedia('(prefers-color-scheme: dark)');
let mode='auto';
try {
  const saved=localStorage.getItem('digimondex-theme');
  if(saved==='light'||saved==='dark') mode=saved;
} catch(e) {}
const button=document.createElement('button');
button.id='theme-toggle';
button.type='button';
button.setAttribute('aria-label','화면 테마 전환');
function apply(){
  let dark=systemTheme.matches;
  try {
    if(window.AndroidTheme && typeof window.AndroidTheme.isSystemDarkMode==='function'){
      dark=window.AndroidTheme.isSystemDarkMode();
    }
  } catch(e) {}
  const theme=mode==='auto'?(dark?'dark':'light'):mode;
  document.documentElement.dataset.theme=theme;
  button.textContent=mode==='auto'?'🔄':mode==='dark'?'🌙':'☀️';
  button.title=mode==='auto'?'시스템 설정 따르기':mode==='dark'?'다크 모드':'라이트 모드';
  try {
    if(window.AndroidTheme && typeof window.AndroidTheme.setAppTheme==='function'){
      window.AndroidTheme.setAppTheme(theme);
    }
  } catch(e) {}
}
button.addEventListener('click',()=>{
  mode=mode==='auto'?'light':mode==='light'?'dark':'auto';
  try {
    if(mode==='auto') localStorage.removeItem('digimondex-theme');
    else localStorage.setItem('digimondex-theme',mode);
  } catch(e) {}
  apply();
});
if(systemTheme.addEventListener){
  systemTheme.addEventListener('change',()=>{if(mode==='auto')apply()});
} else if(systemTheme.addListener){
  systemTheme.addListener(()=>{if(mode==='auto')apply()});
}
window.refreshSystemTheme=function(){
  if(mode==='auto') apply();
};
document.querySelector('header').appendChild(button);
apply();
})();
