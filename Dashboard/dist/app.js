const $=id=>document.getElementById(id);
const icons={
grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
list:'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',
settings:'M4 5h8m4 0h4M4 12h2m4 0h10M4 19h10m4 0h2M12 3v4h4V3zM6 10v4h4v-4zM14 17v4h4v-4z',
box:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7 4.8l9 5',
pause:'M8 5v14m8-14v14',play:'M6 4v16l13-8Z',refresh:'M20 10A8 8 0 0 0 6 6L3 9m0-6v6h6m-5 5a8 8 0 0 0 14 4l3-3m0 6v-6h-6',
download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',arrow:'M4 12h16m-6-6 6 6-6 6',
file:'M5 2h9l5 5v15H5z M14 2v6h5M9 13h6M9 17h4',close:'M6 6l12 12M6 18 18 6',
info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v5m0-9v.2',
pulse:'M2 12h5L10 3l4 18 3-9h5',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
bolt:'M14 2 4 14h7l-1 8 10-12h-7Z',speed:'M3 18a10 10 0 1 1 18 0H3ZM12 14l5-6M6 13h.5M8 9h.5M12 7h.1',
ram:'M2 6h20v11H2zM6 10v3m4-3v3m4-3v3m4-3v3M5 17v2m4-2v2m6-2v2m4-2v2',
chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m6 4h-2m2 6h-2M9 19v3m6-3v3M5 9H2m3 6H2',
gpu:'M2 5h20v13H2zM13 11.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 10h3m-3 3h3M5 18v2h9v-2'};
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
const num=n=>Number.isFinite(n)&&n>=0;
const fmt=(n,d=0)=>num(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—';
const unit=(n,u,d=2)=>num(n)?fmt(n,d)+u:'—';
const time=t=>new Date(t).toLocaleTimeString('en-GB',{hour12:false});
const status=r=>r.metrics.cache_hit===true?'Hit':r.metrics.cache_hit===false?'Miss':'Unknown';
const clean=arr=>arr.filter(r=>r?.metrics&&typeof r.metrics==='object'&&typeof r.timestamp==='string'&&Number.isFinite(Date.parse(r.timestamp))&&['total_latency_seconds','ttft_seconds','tokens_per_second'].some(k=>num(r.metrics[k]))).sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
const offlineViewer=location.protocol==='file:'||document.querySelector('meta[name=viewer]')!==null;
let mode=offlineViewer?'saved':'live',paused=false,busy=false,whole=false,rows=[],stats={},health=null,history=[],updated='',lastOK='',error='',version=0;
let replayTimer=null, testing=false;
function point(r,k){
 const sys=r?.system_metrics, gpu=sys?.gpu;
 if(k==='gpu')return gpu?.gpu_utilization_percent;
 if(k==='ram')return sys?.ram_usage_percent;
 if(k==='vram')return num(gpu?.vram_used_gb)&&num(gpu?.vram_total_gb)&&gpu.vram_total_gb>0?100*gpu.vram_used_gb/gpu.vram_total_gb:null;
 if((k==='tokens_per_second'||k==='ttft_seconds')&&r?.metrics?.cache_hit===true)return null;
 return r?.metrics?.[k];
}
function card(label,name,color,n,u,d,note){
 return '<article class="card" style="--c:var(--'+color+')"><div class="label"><i class="tile">'+icon(name)+'</i>'+label+'</div><div class="number">'+fmt(n,d)+(num(n)&&u?'<span class="unit">'+u+'</span>':'')+'</div><div class="small">'+(num(n)?note:'Not available')+'</div></article>';
}
function summary(){
 const last=rows.filter(r=>status(r)!=='Hit'&&(num(point(r,'ttft_seconds'))||num(point(r,'tokens_per_second')))).at(-1);
 const ttft=point(last,'ttft_seconds')??stats.ttft_seconds??stats.average_ttft_seconds;
 const speed=point(last,'tokens_per_second')??stats.tokens_per_second??stats.average_tokens_per_second;
 const label=last?'Last generation · '+time(last.timestamp):'Gateway statistics';
 $('cards').innerHTML=card('Total requests','pulse','cyan',stats.total_requests,'',0,mode==='saved'?'Gateway summary':mode==='live'?'All logged requests':'Loaded log entries')+
 card('Avg. latency','clock','blue',stats.average_latency_seconds,'s',2,mode==='saved'?'All 14 requests':'Across logged requests')+
 card('Time to first token','bolt','purple',ttft,'s',2,label)+card('Token speed','speed','green',speed,'tok/s',2,label);
 const {cache_hits:h,cache_misses:m,classified_requests:c,legacy_requests:l}=stats;
 const ratio=num(h)&&num(m)&&h+m>0?100*h/(h+m):null;
 const slice=(offset,length,color)=>'<circle r="44" cx="50" cy="50" fill="none" stroke="var(--'+color+')" stroke-width="9" pathLength="100" stroke-dasharray="'+length+' 100" stroke-dashoffset="-'+offset+'"/>';
 const pair=(label,value,color)=>'<div class="cell"><span class="key">'+(color?'<b style="--c:var(--'+color+')"></b>':'')+label+'</span><strong>'+fmt(value)+'</strong></div>';
 const gap=ratio>0&&ratio<100?Math.min(.8,ratio/3,(100-ratio)/3):0;
 $('breakdown').innerHTML='<div class="cachegrid"><div class="donut"><svg viewBox="0 0 100 100">'+slice(0,100,'line')+(num(ratio)?slice(0,ratio-gap,'cyan')+slice(ratio,100-ratio-gap,'blue'):'')+'</svg><div class="center"><strong>'+unit(ratio,'%',1)+'</strong><span>Hit ratio</span></div></div><div class="pairs">'+pair('Hits',h,'cyan')+pair('Misses',m,'blue')+'</div></div><div class="details">'+pair('Classified requests',c)+pair('Legacy requests',l)+'</div>';
 resources();plot();
}
function resources(){
 const live=health?.system_metrics??health?.system??health;
 const last=rows.filter(r=>r.system_metrics).at(-1);
 const useLive=[live?.ram_usage_percent,live?.ram_used_gb,live?.gpu?.vram_used_gb,live?.gpu?.gpu_utilization_percent].some(num);
 const s=useLive?live:last?.system_metrics,g=s?.gpu;
 $('source').textContent=useLive?'Health check · '+updated:last?'Logged at '+new Date(last.timestamp).toLocaleDateString('en-GB')+' · '+time(last.timestamp):'No readings available';
 function meter(title,name,color,percent,used,total){
   const p=num(percent)&&percent<=100?percent:num(used)&&num(total)&&total>0&&used<=total?used/total*100:null;
   const caption=num(used)&&num(total)?fmt(used,2)+' / '+fmt(total,2)+' GB':num(used)?fmt(used,2)+' GB used':num(p)?(name==='chip'?'GPU utilization':'Memory utilization'):'Not available';
   return '<div class="meter" style="--c:var(--'+color+')"><div class="row"><div class="label"><i>'+icon(name)+'</i>'+title+'</div><strong>'+unit(p,'%',1)+'</strong></div><div class="track"><div style="width:'+(p??0)+'%"></div></div><div class="small">'+caption+'</div></div>';
 }
 $('meters').innerHTML=meter('System RAM','ram','cyan',s?.ram_usage_percent,s?.ram_used_gb,s?.ram_total_gb)+meter('GPU memory','gpu','purple',g?.vram_usage_percent,g?.vram_used_gb,g?.vram_total_gb)+meter('GPU load','chip','green',g?.gpu_utilization_percent);
}
function plot(){
 const el=$('plot'),log=rows.length>0,data=(log?rows:history).slice(-Number($('limit').value));
 const metric=log?$('series').value:'latency';
 $('series').disabled=!log;if(!log)$('series').value='latency';
 const suffix=metric==='util'?'%':metric==='speed'?' tok/s':'s';
 const keys=metric==='util'?[['ram','RAM','cyan'],['vram','VRAM','purple'],['gpu','GPU load','green']]:
    metric==='speed'?[['tokens_per_second','Generation speed','green']]:log?[['total_latency_seconds','Total latency','cyan'],['ttft_seconds','First token','purple']]:[['total_latency_seconds','Average latency · 5s samples','cyan']];
 $('legend').innerHTML=keys.map(([,label,c])=>'<span><b style="--c:var(--'+c+')"></b>'+label+'</span>').join('');
 const vals=data.flatMap(r=>keys.map(([k])=>point(r,k))).filter(num);
 if(!vals.length){el.onpointermove=el.onpointerdown=el.onpointerleave=null;el.innerHTML='<div class="blank">No measurements for this chart</div>';return}
 const w=el.clientWidth,h=el.clientHeight,n=data.length;
 if(!w||!h)return;
 const max=Math.max(...vals,.01),base=10**Math.floor(Math.log10(max)),top=metric==="util"?100:base*[1,1.5,2,2.5,3,4,5,6,8,10].find(t=>t*base>=max);
 const x=i=>n===1?w/2:46+(w-78)*i/(n-1),y=v=>16+(h-47)*(1-v/top);
 const text=(a,b,t,anchor='middle')=>'<text x="'+a+'" y="'+b+'" text-anchor="'+anchor+'" fill="#8fa2bf" font-size="11">'+t+'</text>';
 let svg='<defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2dc8ff" stop-opacity=".26"/><stop offset="1" stop-color="#2dc8ff" stop-opacity=".01"/></linearGradient></defs>';
 for(let i=0;i<=4;i++){
  const v=i*top/4;
  svg+=text(34,y(v)+4,fmt(v,top<1?3:2)+(suffix===' tok/s'?'':suffix),'end')+'<path d="M45 '+y(v)+' H'+(w-25)+'" stroke="#2a394f" stroke-dasharray="4 5"/>';
 }
 const ticks=Math.min(n,Math.max(2,Math.floor((w-40)/92)));
 for(let j=0;j<ticks;j++){let i=ticks===1?0:Math.round(j*(n-1)/(ticks-1));svg+=text(x(i),h-5,time(data[i].timestamp))}
 for(const [k,,c] of keys){
   let part=[],paths=[];
   data.forEach((r,i)=>{if(num(point(r,k)))part.push([x(i),y(point(r,k))]);else if(part.length){paths.push(part);part=[]}});
   if(part.length)paths.push(part);
   for(const points of paths){
    const line='M'+points.map(p=>p.join(' ')).join(' L');
    if(c==='cyan')svg+='<path d="'+line+' V'+y(0)+' H'+points[0][0]+' Z" fill="url(#area)"/>';
    svg+='<path d="'+line+'" fill="none" stroke="var(--'+c+')" stroke-width="2.5" stroke-linejoin="round"/>';
    if(n<32||points.length===1)svg+=points.map(([a,b])=>'<circle cx="'+a+'" cy="'+b+'" r="4" fill="var(--panel)" stroke="var(--'+c+')" stroke-width="2.3"/>').join('');
   }
 }
 el.innerHTML='<svg role="img" aria-label="Recorded metrics in request order">'+svg+'<path id="cursor" stroke="#7995b5" stroke-dasharray="3 3"/></svg><div class="tip" hidden></div>';
 const tip=el.lastChild;
 el.onpointermove=el.onpointerdown=e=>{
  const i=n===1?0:Math.min(n-1,Math.max(0,Math.round((e.clientX-el.getBoundingClientRect().left-46)*(n-1)/(w-78))));
  const r=data[i];$('cursor').setAttribute('d','M'+x(i)+' 10V'+y(0));
  tip.innerHTML=time(r.timestamp)+keys.map(([k,label,c])=>'<br>'+label+' <b style="color:var(--'+c+')">'+unit(point(r,k),suffix,metric==='latency'?4:2)+'</b>').join('');
  tip.hidden=false;tip.style.left=Math.max(0,Math.min(x(i)+8,w-tip.offsetWidth))+'px';tip.style.top='20px';
 };
 el.onpointerleave=()=>{tip.hidden=true;$('cursor')?.removeAttribute('d')};
}
function selected(){
 const result=rows.filter(r=>!whole||!$('filter').selectedIndex||status(r)===$('filter').value).reverse();
 if(whole && $('sort').value!=='latest'){
   const key=$('sort').value==='slow'?'total_latency_seconds':'ttft_seconds';
   const value=r=>num(point(r,key))?point(r,key):-1;
   result.sort((a,b)=>value(b)-value(a));
 }
 return result;
}
function insights(list){
 const {count,median,p95,hitCount,missCount}=latencySummary(list);
 $('insights').hidden=!whole;
 if(whole){
   $('insights').innerHTML=card('Median latency','clock','cyan',median,'s',3,count+' timed requests')+
   card('P95 latency','pulse','purple',p95,'s',3,count<20?'Small sample · '+count+' timed':'95th percentile')+
   card('Cache hits','bolt','green',hitCount,'',0,'In the filtered log')+
   card('Cache misses','box','blue',missCount,'',0,'In the filtered log');
 }
 const unknown=list.length-hitCount-missCount;
 const coverage=mode==='saved'?'Showing '+(whole?list.length:Math.min(5,list.length))+' of '+saved.log.length+' saved rows. The overview uses a separate 14-request summary.':
 mode==='replay'?'Replaying saved measurements in order. No calls to Ollama.':
 'Showing '+(whole?list.length:Math.min(5,list.length))+' of '+rows.length+' loaded rows.';
 $('coverage').textContent=coverage+(whole&&unknown?' Cache status is unknown for '+unknown+'.':'');
}
function table(){
 const list=selected();
 insights(list);
 $('tableTitle').textContent=whole?'Requests ('+list.length+')':'Recent requests';
 $('body').innerHTML=list.slice(0,whole?500:5).map(r=>{
 const m=r.metrics,k=status(r);
 return '<tr><td>'+ (whole?new Date(r.timestamp).toLocaleDateString('en-GB')+' · ':'')+time(r.timestamp)+'</td><td><span class="tag" style="--c:var(--'+({Hit:'cyan',Miss:'blue',Unknown:'dim'}[k])+')">'+k+'</span></td><td>'+unit(m.total_latency_seconds,' s',4)+'</td><td>'+unit(point(r,'ttft_seconds'),' s',4)+'</td><td>'+fmt(point(r,'tokens_per_second'),2)+'</td><td>'+fmt(m.prompt_tokens)+'</td><td>'+fmt(m.output_tokens)+'</td><td>'+unit(point(r,'gpu'),'%',1)+'</td></tr>';
 }).join('');
 $('empty').hidden=!!list.length;$('empty').className='blank';
 $('empty').textContent=rows.length?'No matching requests.':'Open logs/requests.jsonl to view individual requests.';
 $('caption').textContent=mode==='saved'?'Saved measurements · 1 January 2027':mode==='replay'?'Replay in progress':mode==='file'?rows.length+' imported records · offline view':rows.length?rows.length+' recent log records · up to 500 loaded':'No request log connected';
 $('export').disabled=!list.length&&(!num(stats.total_requests)||whole);
}
function render(){
 const isLive=mode==='live',failed=health?.healthy===false||health?.ok===false||/unhealthy|error|fail|down|degraded|offline|unavailable/i.test(String(health?.status));
 const state=mode==='replay'?'Replay '+rows.length+' / '+saved.log.length:!isLive?mode==='saved'?'Saved snapshot':'Imported log':paused?'Paused':!updated?'Connecting':failed?'Unhealthy':health&&num(stats.total_requests)?'Connected':health||num(stats.total_requests)?'Partial data':'Offline';
 $('state').textContent=state;$('state').style.setProperty('--c',state==='Connected'?'var(--green)':state==='Offline'||failed?'#ff8e94':isLive?'#ffca7c':'var(--cyan)');
 $('modelName').textContent=mode==='file'?'Imported measurements':'qwen2.5:3b';
 $('contextLabel').textContent=isLive?'Ollama · 127.0.0.1:8000':mode==='replay'?'Recorded requests · '+rows.length+' / '+saved.log.length:mode==='saved'?'Ollama · '+saved.log.length+' saved log entries':'Offline · '+rows.length+' records';
 $('run').hidden=!isLive;
 $('run').disabled=testing||paused;
 $('run').textContent=testing?'Testing…':'Run cache test';
 $('replay').hidden=!['saved','replay'].includes(mode);
 $('replay').innerHTML='<i>'+icon(mode==='replay'?'pause':'play')+'</i>'+(mode==='replay'?'End replay':'Replay log');
 $('returnSource').hidden=isLive||mode==='replay'||(offlineViewer&&mode==='saved');
 $('returnSource').textContent=offlineViewer?'Saved overview':'Return to live';
 $('pairResult').hidden=!isLive||!$('pairResult').textContent;
 $('notice').hidden=!error;$('notice').textContent=error;
 $('time').textContent=!isLive?mode==='saved'?'1 Jan 2027':mode==='replay'?'':'Offline file':lastOK?'Last sync '+lastOK:'';
 $('pause').hidden=!isLive;$('refresh').hidden=!isLive;
 $('pause').innerHTML='<i>'+icon(paused?'play':'pause')+'</i>'+(paused?'Resume':'Live · 5s');
 $('pause').title=paused?'Resume updates':'Pause updates';
 if(!whole)summary();table();
}
function snapshot(data,kind){
 clearInterval(replayTimer);replayTimer=null;version++;mode=kind;paused=false;error='';health=null;rows=clean(data.log);stats=data.stats||aggregate(rows);$('filter').selectedIndex=0;render();
}
async function poll(force=false){
 if(busy||mode!=='live'||(paused&&!force))return;
 const ticket=version;busy=true;$('refresh').disabled=true;
 try{
  const result=await API.poll();
  if(ticket!==version)return;
  health=result.health;stats=result.stats||{};rows=clean(Array.isArray(result.log)?result.log:[]);updated=time(Date.now());
  if(health||result.stats)lastOK=updated;
  error=!result.stats&&!health?'Cannot reach FastAPI at 127.0.0.1:8000. Check that it is running. The dashboard retries every 5 seconds.':!result.stats?'No valid /stats response. Request totals are unavailable.':!health?'No valid /healthz response. Hardware readings may only be available from the log.':'';
  if(num(stats.average_latency_seconds))history=[...history.slice(-99),{timestamp:new Date().toISOString(),metrics:{total_latency_seconds:stats.average_latency_seconds}}];
  render();
 }finally{busy=false;$('refresh').disabled=false}
}
function switchTab(all){
 whole=all;$('summary').hidden=all;$('more').hidden=all;$('filters').hidden=!all;
 $('heading').textContent=all?'Request log':'Gateway overview';
 $('requests').classList.toggle('active',all);$('overview').classList.toggle('active',!all);
 render();window.scrollTo(0,0);
}
function dialog(title,html){$('dialogTitle').textContent=title;$('details').innerHTML=html;$('dialog').showModal()}
$('requests').onclick=$('more').onclick=()=>switchTab(true);$('overview').onclick=()=>switchTab(false);
$('sort').onchange=$('filter').onchange=table;$('series').onchange=$('limit').onchange=plot;
$('replay').onclick=()=>{
 if(mode==='replay'){snapshot(saved,'saved');return}
 snapshot({log:saved.log.slice(0,1)},'replay');
 $('sort').value='latest';
 replayTimer=setInterval(()=>{
   if(rows.length>=saved.log.length){
     snapshot(saved,'saved');
     return;
   }
   rows.push(saved.log[rows.length]);
   stats=aggregate(rows);render();
 },1200);
};
function returnToSource(){
 if(offlineViewer)return snapshot(saved,'saved');
 snapshot({log:[]},'live');stats={};updated='';lastOK='';history=[];render();poll();
}
$('returnSource').onclick=returnToSource;
$('run').onclick=()=>{
 dialog('Check the response cache','<p>This sends the same short prompt twice to your local <b>/generate</b> endpoint, one request at a time. Both calls may use your GPU and appear in your gateway log.</p><p>Each run uses a new test ID. The result shows the reported cache status and round-trip time.</p><button id="startPair" class="outline accent">Send 2 requests</button>');
 $('startPair').onclick=async()=>{
   $('dialog').close();testing=true;
   const output=$('pairResult');
   output.textContent='Waiting for the gateway. This can take up to 90 seconds per request.';render();
   try{
     const results=await API.testPair();
     if(!results.length)throw Error();
     output.textContent=results.map((r,i)=>'Request '+(i+1)+' · '+status(r)+' · '+unit(r.client_seconds*1000,' ms',1)).join('     /     ')+
        (results.length<2?'  |  Second request failed or lacked metrics.':'  |  Round trips measured by the launcher.');
   }catch{output.textContent='No usable test result. Check FastAPI, Ollama and the /generate response format.'}
   finally{testing=false;render();if(mode==='live')poll()}
 };
};
$('pause').onclick=()=>{paused=!paused;version++;render();if(!paused)poll()};
$('refresh').onclick=()=>poll(true);
$('close').onclick=()=>$('dialog').close();
$('info').onclick=()=>dialog('Cache hit ratio','<p>Hits ÷ (hits + misses) × 100</p><p>Only requests marked as hits or misses count. Legacy records have no cache status. With no classified requests, the ratio is unavailable.</p>');
$('settings').onclick=()=>{
 dialog('Data sources','<p>'+(mode==='live'?'Polling <b>127.0.0.1:8000</b> every 5 seconds.<br>/stats · '+(num(stats.total_requests)?'Available':'Unavailable')+'<br>/healthz · '+(health?'Available':'Unavailable')+'<br>Local log · '+rows.length+' records':mode==='replay'?'Replaying eight recorded entries at 1.2-second intervals. No new requests are generated.':mode==='saved'?'Saved /stats response from 1 Jan 2027 and eight separate request records. This view is offline.':'Viewing an imported log offline. Totals reflect only the loaded records.')+'</p><p>Model label comes from your Qwen configuration. First-token time and token speed use the last non-cached generation when available. Chart points follow request order.</p><p>'+(offlineViewer?'For live updates, run Start Dashboard.bat from the extracted package.':'Place the dashboard folder inside local-ai-monitor to read logs/requests.jsonl automatically.')+'</p><button class="outline" id="change">'+(mode==='saved'&&offlineViewer?'Open JSONL':mode==='live'||offlineViewer?'View saved snapshot':'Connect to FastAPI')+'</button>');
 $('change').onclick=()=>{$('dialog').close();if(mode==='saved'&&offlineViewer)$('file').click();else if(mode==='live'||offlineViewer)snapshot(saved,'saved');else{returnToSource()}};
};
$('import').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value='';
 try{
  const lines=(await file.slice(-4194304).text()).split(/\r?\n/),data=[];
  for(const line of lines){try{data.push(JSON.parse(line))}catch{}}
  const log=clean(data).slice(-500);
  if(!log.length)throw Error();
  snapshot({log},'file');
  if(file.size>4194304||data.length>500){error='Showing up to 500 recent valid records from the last 4 MB.';render()}
 }catch{dialog('Could not read this log','<p>Choose a JSONL file with timestamp and metrics fields, one request per line.</p>')}
};
$('export').onclick=()=>{
 const list=selected();
 const keys=['total_latency_seconds','ttft_seconds','tokens_per_second','prompt_tokens','output_tokens','gpu','ram','vram'];
 const columns=['total_requests','cache_hits','cache_misses','classified_requests','legacy_requests','cache_hit_ratio_percent','average_latency_seconds'];
 const csv=list.length?[['timestamp_utc','cache',...keys.slice(0,5),'gpu_percent','ram_percent','vram_percent'],...list.map(r=>[new Date(r.timestamp).toISOString(),status(r),...keys.map(k=>num(point(r,k))?point(r,k):'')])]:[columns,columns.map(k=>num(stats[k])?stats[k]:'')];
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv.map(r=>r.join(',')).join('\r\n')],{type:'text/csv'}));a.download=list.length?'requests.csv':'stats.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
new ResizeObserver(()=>{if(!whole)plot()}).observe($('plot'));
if(offlineViewer)snapshot(saved,'saved');else{render();poll();setInterval(()=>poll(),5000)}
