(function(){
/* Nexus PSX terminal layout. Runs after app.js. Works with every theme. */
const $=(q,r=document)=>r.querySelector(q),N=v=>{const n=parseFloat(v);return isNaN(n)?null:n};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pct=(v,d=2)=>v==null?'—':(v>=0?'+':'−')+Math.abs(v).toFixed(d)+'%',cls=v=>v==null?'':v>=0?'nx-up':'nx-dn',px=v=>v?v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
const INDEX=/^(KSE100|KSE30|KMI30|ALLSHR|PSXDIV20)$/i;
const rows=()=>(window.SOURCE_DATA||[]).filter(d=>d.Ticker&&d.Ticker!=='0');
const stocks=()=>rows().filter(d=>!INDEX.test(d.Ticker)&&N(d.Price)>0&&N(d['Market Cap'])>0);
const find=t=>rows().find(d=>String(d.Ticker)===String(t));
let cur=null,list=null;
function open(t){switchTab('company');pickTicker(String(t));}
function shell(){
 const h=$('.header'),r=$('.header-right');
 const s=document.createElement('div');s.className='nx-search';s.innerHTML='<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="7" cy="7" r="5"/><path d="m11 11 4 4"/></svg><input type="text" aria-label="Search stocks" placeholder="Search stocks" autocomplete="off">';
 h.insertBefore(s,r);const inp=$('input',s);let ac=null,hits=[];
 const close=()=>{ac&&ac.remove();ac=null};
 inp.oninput=()=>{close();const q=inp.value.trim().toLowerCase();if(!q)return;hits=rows().filter(d=>(d.Ticker+' '+d.Name).toLowerCase().includes(q)).sort((a,b)=>(String(b.Ticker).toLowerCase().startsWith(q)-String(a.Ticker).toLowerCase().startsWith(q))).slice(0,7);if(!hits.length)return;ac=document.createElement('div');ac.className='nx-ac';hits.forEach(d=>{const b=document.createElement('button');b.innerHTML=`<b>${esc(d.Ticker)}</b><span>${esc(d.Name)}</span>`;b.onmousedown=()=>{open(d.Ticker);inp.value='';close()};ac.append(b)});s.append(ac)};
 inp.onkeydown=e=>{if(e.key==='Enter'&&hits[0]){open(hits[0].Ticker);inp.value='';close();inp.blur()}if(e.key==='Escape')close()};inp.onblur=()=>setTimeout(close,150);
 const x=document.createElement('div');x.className='nx-idx';h.insertBefore(x,r);
 const side=document.createElement('aside');side.className='nx-side';side.setAttribute('aria-label','Stock lists and details');side.innerHTML='<div class="nx-box"><div class="nx-tabs"></div><div class="nx-list"></div></div><div class="nx-box nx-d"></div>';document.body.append(side);
}
function idx(){$('.nx-idx').innerHTML=[['KSE100','KSE 100'],['KSE30','KSE 30'],['KMI30','KMI 30']].map(([t,l])=>{const d=find(t);if(!d)return'';const c=N(d['Day Change %']);return`<span><b>${l}</b>${px(N(d.Price))} <span class="${cls(c)}">${pct(c)}</span></span>`}).join('')}
function side(){
 const wl=typeof window.getWatchlistTickers==='function'?window.getWatchlistTickers():[],k0=list||(wl.length?'watch':'active');
 $('.nx-tabs').innerHTML=[['watch','Watchlist'],['active','Active'],['up','Gainers'],['down','Losers']].map(([k,l])=>`<button data-k="${k}" class="${k===k0?'on':''}">${l}</button>`).join('');
 $('.nx-tabs').onclick=e=>{const k=e.target.dataset.k;if(k){list=k;side()}};
 const liq=stocks().filter(d=>N(d['Liquid Stock'])===1),C=d=>N(d['Day Change %'])||0;
 let L=k0==='watch'?wl.map(find).filter(Boolean):k0==='active'?stocks().sort((a,b)=>N(b.Volume)*N(b.Price)-N(a.Volume)*N(a.Price)):liq.sort((a,b)=>k0==='up'?C(b)-C(a):C(a)-C(b));
 L=L.slice(0,40);
 $('.nx-list').innerHTML=L.length?L.map(d=>`<button class="nx-row ${String(d.Ticker)===cur?'on':''}" data-t="${esc(d.Ticker)}"><b>${esc(d.Ticker)}</b><span>${px(N(d.Price))}</span><span class="${cls(C(d))}">${pct(C(d))}</span></button>`).join(''):'<p class="nx-empty">Your watchlist is empty. Add stocks with the + button in the Screener.</p>';
 $('.nx-list').onclick=e=>{const b=e.target.closest('[data-t]');if(b)open(b.dataset.t)};
}
const status=d=>typeof sigStatusLabel==='function'?(sigStatusLabel(d['Signal Status'])||'No trade'):'—';
function detail(){
 let d=find(cur);if(!d)return;if(!N(d.Price))d=stocks().sort((a,b)=>N(b.Volume)*N(b.Price)-N(a.Volume)*N(a.Price))[0]||d;const c=N(d['Day Change %']),bg=v=>v==null?'var(--surface2)':v>=0?'var(--up-dim)':'var(--dn-dim)';
 const P=[['Current Week Return %','Week'],['Current Month Return %','Month'],['Rolling 3M%','3 months'],['Rolling 6M%','6 months'],['YTD Return %','Year to date'],['Rolling 1Y%','1 year']];
 $('.nx-d').innerHTML=`<h2>${esc(d.Name)}</h2><small>${esc(d.Ticker)} · PSX</small><div class="nx-px"><strong>${px(N(d.Price))}</strong><small>PKR</small><span class="${cls(c)}">${pct(c)}</span></div><small>Performance</small><div class="nx-perf">${P.map(([k,l])=>{const v=N(d[k]);return`<div style="background:${bg(v)}" class="${cls(v)}">${pct(v,1)}<span>${l}</span></div>`}).join('')}</div>`+
 [['Financial score',N(d['total improvement'])??'—'],['Fair value',px(N(d['Fair Value']))],['Signal',esc(status(d))],['P/E',N(d['P/E Ratio'])?.toFixed(2)||'—'],['P/B',N(d['P/B Ratio'])?.toFixed(2)||'—'],['Volume',(N(d.Volume)||0).toLocaleString()],['Relative volume',(N(d['Relative Vol'])??0).toFixed(2)]].map(([a,b])=>`<div class="nx-kv"><span>${a}</span><b>${b}</b></div>`).join('');
}
function hero(){
 const d=find(cur),tab=$('#tab-company');if(!d)return;let h=$('.nx-hero');const share=$('#shareBtn').parentElement;
 if(!h){h=document.createElement('div');h.className='nx-hero';tab.prepend(h);const n=document.createElement('p');n.className='nx-note';n.innerHTML=$('#companyInfo>div:last-child p').innerHTML;h.after(n)}
 else document.body.append(share);
 const p=N(d.Price),f=N(d['Fair Value']),c=N(d['Day Change %']),sc=N(d['total improvement']),sd=N(d['Financial Score Change']),up=p&&f?(f/p-1)*100:null,sr=N(d['Signal Return %']);
 const st=(a,b)=>`<div class="nx-stat"><span>${a}</span><b>${b}</b></div>`;
 h.innerHTML=`<div style="flex:1 1 300px"><h2>${esc(d.Name)}</h2><div class="sub">${esc(d.Ticker)} · ${esc(d.Sector)} <span class="bd"></span></div></div><div class="acts"></div><div style="flex:1 1 100%;display:flex;flex-wrap:wrap;gap:14px 36px;align-items:flex-end"><div><span class="px">${px(p)}</span> <span style="color:var(--text2)">PKR</span> <span class="${cls(c)}" style="font-size:15px;font-weight:600">${pct(c)}</span></div>${st('Financial score',`<span class="${sc>=70?'nx-up':sc>=40?'':'nx-dn'}">${sc??'—'}</span> <small class="${cls(sd)}">${sd?(sd>0?'+':'−')+Math.abs(sd):''}</small>`)}${st('Signal',esc(status(d)))}${sr?st('Signal return',`<span class="${cls(sr)}">${esc($('#ciSignalReturn').textContent)}</span>`):''}${st('Signal date',esc($('#ciSignalDate').textContent))}${st('P/E',N(d['P/E Ratio'])?.toFixed(2)||'—')}${st('Latest period',esc($('#ciPeriod').textContent))}</div>${up==null?'':`<div class="nx-fv"><span>Price ${px(p)}</span><div class="nx-bar"><i style="width:${Math.min(100,Math.max(2,p/Math.max(f,p)*100))}%"></i></div><span>Fair value ${px(f)} <b class="${cls(up)}">${pct(up,1)}</b></span></div>`}<div style="flex:1 1 100%;color:var(--text2);font-size:12px">Indices: ${esc(d.Index)}</div>`;
 $('.bd',h).append(...[...$('#ciTickerBadges').childNodes].map(n=>n.cloneNode(true)));$('.acts',h).append(share);
}
function squarify(it,x,y,w,h){const out=[],tot=it.reduce((a,b)=>a+b.v,0);it=it.map(i=>({...i,a:i.v/tot*w*h}));
 while(it.length){const s=Math.min(w,h);let r=[],best=1e9;while(it.length){const t=[...r,it[0]],S=t.reduce((a,b)=>a+b.a,0),q=Math.max(...t.map(k=>Math.max(s*s*k.a/(S*S),S*S/(s*s*k.a))));if(q>best)break;best=q;r=t;it.shift()}
  const S=r.reduce((a,b)=>a+b.a,0),th=S/s;let o=0;r.forEach(k=>{const l=k.a/th;out.push(w>=h?{...k,x,y:y+o,w:th,h:l}:{...k,x:x+o,y,w:l,h:th});o+=l});if(w>=h){x+=th;w-=th}else{y+=th;h-=th}}return out}
const heat=c=>c>=3?'#0f7a62':c>=1?'#176252':c>0?'#1f4a42':c===0?'#3a3b41':c>-1?'#5a2d33':c>-3?'#7c2e38':'#a5303d';
function map(){
 const host=$('#tab-home>div');if(!host||$('#nxHeat'))return;const s=document.createElement('section');s.id='nxHeat';s.className='home-section';
 s.innerHTML=`<div class="home-section-label">KSE 100 heatmap<span class="home-section-sub">Sized by market cap, coloured by today's change</span><span class="nx-key">${[[-3,'−3%'],[-1.5,'−1%'],[0,'0%'],[1.5,'+1%'],[3,'+3%']].map(([v,l])=>`<i style="background:${heat(v)}">${l}</i>`).join('')}</span></div><div class="nx-map"></div>`;
 host.children[0].after(s);[...host.children].forEach(e=>{if(/^Today.s Signals/.test(e.innerText))e.classList.add('nx-wide');if(/^Top 5 Sectors/.test(e.innerText))e.classList.add('nx-sectors')});draw()}
function draw(){const m=$('.nx-map');if(!m||!m.clientWidth)return;const W=m.clientWidth,H=m.clientHeight;
 const it=stocks().filter(d=>/KSE ?100\b/.test(d.Index)).map(d=>({v:N(d['Market Cap']),t:d.Ticker,c:N(d['Day Change %'])||0,n:d.Name})).sort((a,b)=>b.v-a.v);
 m.innerHTML=squarify(it,0,0,W,H).map(k=>{const f=Math.min(22,Math.max(10,Math.min(k.w/4.6,k.h/2.8)));return`<button data-t="${esc(k.t)}" title="${esc(k.n)} ${pct(k.c)}" style="left:${k.x}px;top:${k.y}px;width:${k.w-2}px;height:${k.h-2}px;background:${heat(k.c)};font-size:${f}px">${k.w>String(k.t).length*8+4&&k.h>20?`<b>${esc(k.t)}</b>`:''}${k.w>50&&k.h>38?`<span style="font-size:${Math.max(10,f*.72)}px">${pct(k.c)}</span>`:''}</button>`}).join('');
 m.onclick=e=>{const b=e.target.closest('[data-t]');if(b)open(b.dataset.t)}}
function sel(){const t=$('#currentTickerLabel span')?.textContent;if(t&&t!==cur||!$('.nx-hero')){cur=t;hero();detail();side()}}
function start(){if(!rows().length)return setTimeout(start,200);shell();idx();sel();map();
 new MutationObserver(()=>setTimeout(sel,0)).observe($('#currentTickerLabel'),{childList:true,subtree:true,characterData:true});
 new MutationObserver(map).observe($('#tab-home'),{childList:true,subtree:true});
 const wb=$('#watchlistCountBadge');if(wb)new MutationObserver(()=>side()).observe(wb,{childList:true,characterData:true,subtree:true,attributes:true});
 const lu=$('#lastUploadedBadge');if(lu)new MutationObserver(()=>{idx();side();cur=null;sel();draw()}).observe(lu,{childList:true,subtree:true,characterData:true});
 new ResizeObserver(draw).observe($('#tab-home'));}
start();})();
