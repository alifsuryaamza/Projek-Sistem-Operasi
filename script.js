const $=s=>document.querySelector(s);
let U=innerWidth<640?34:44;
const COL=[215,150,32,280,350,185].map(h=>`hsl(${h} 62% 46%)`);
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
let rows=[{n:'P1',at:0,bt:5},{n:'P2',at:1,bt:3}], res=null, k=0, timer=null;

function drawRows(){
  $('#rows').innerHTML=rows.map((r,i)=>`<tr><td data-l="Nama proses"><input type="text" maxlength="6" value="${esc(r.n)}" data-i="${i}" data-f="n"></td><td data-l="Arrival Time"><input type="number" min="0" value="${esc(r.at)}" data-i="${i}" data-f="at"></td><td data-l="Burst Time"><input type="number" min="1" value="${esc(r.bt)}" data-i="${i}" data-f="bt"></td><td class="del"><button class="ghost" data-del="${i}" ${rows.length<2?'disabled':''}>Hapus</button></td></tr>`).join('');
  $('#add').disabled=rows.length>=6; $('#cnt').textContent=rows.length+' / 6 proses';
}
$('#rows').addEventListener('input',e=>{const t=e.target;if(t.dataset.f)rows[t.dataset.i][t.dataset.f]=t.value});
$('#rows').addEventListener('click',e=>{const d=e.target.dataset.del;if(d!==undefined&&rows.length>1){rows.splice(+d,1);drawRows()}});
$('#add').onclick=()=>{if(rows.length>=6)return;let n=1;while(rows.some(r=>r.n==='P'+n))n++;rows.push({n:'P'+n,at:0,bt:1});drawRows()};
$('#ex').onclick=()=>{rows=[{n:'P1',at:0,bt:3},{n:'P2',at:1,bt:2},{n:'P3',at:8,bt:4}];drawRows();$('#err').textContent=''};
$('#pre').onchange=()=>{$('#l1').classList.toggle('on',!$('#pre').checked);$('#l2').classList.toggle('on',$('#pre').checked)};

function sim(ps,pre){
  const P=ps.map((p,i)=>({...p,i,rem:p.bt,ct:0,rt:-1}));
  let t=0,done=0,cur=null,prev=null,steps=[],log=[],lastRun;
  const key=p=>pre?p.rem:p.bt;
  while(done<P.length){
    const rd=P.filter(p=>p.at<=t&&p.rem>0).sort((a,b)=>key(a)-key(b)||a.at-b.at||a.i-b.i);
    let run=null;
    if(!rd.length){
      if(lastRun!==-1){
        const nx=Math.min(...P.filter(p=>p.rem>0).map(p=>p.at));
        log.push({at:t,text:`t=${t}: CPU IDLE, belum ada proses di Ready Queue. Menunggu ${P.filter(p=>p.rem>0&&p.at===nx).map(p=>p.n).join(', ')} yang tiba di t=${nx}.`});
      }
      lastRun=-1;cur=null;
    }else{
      run=(!pre&&cur&&cur.rem>0)?cur:rd[0];
      if(run.rt<0)run.rt=t-run.at;
      if(lastRun!==run.i){
        const sw=pre&&prev&&prev.rem>0&&prev!==run;
        let tx=`t=${t}: `+(sw?`PREEMPT, ${prev.n} (sisa ${prev.rem}) digeser. `:'');
        tx+=rd.length===1?`Hanya ${run.n} di Ready Queue, langsung dijalankan.`:`Ready Queue [${rd.map(p=>p.n+'('+key(p)+')').join(', ')}]. ${run.n} dipilih karena ${pre?'sisa burst':'burst time'} terkecil (${key(run)}).`+(rd[1]&&key(rd[1])===key(run)?` Seri dengan ${rd[1].n}, dipilih yang AT lebih awal.`:'');
        log.push({at:t,text:tx});
      }
      lastRun=run.i;
    }
    steps.push({t,run:run?run.i:-1,q:rd.filter(p=>p!==run).map(p=>({i:p.i,txt:`${p.n}(${key(p)})`}))});
    prev=run;
    if(run){run.rem--;if(!run.rem){run.ct=t+1;done++;cur=null;log.push({at:t+1,text:`t=${t+1}: ${run.n} selesai (CT=${run.ct}).`})}else cur=run}
    t++;
  }
  const segs=[];
  steps.forEach(s=>{const l=segs[segs.length-1];if(l&&l.run===s.run)l.e=s.t+1;else segs.push({run:s.run,s:s.t,e:s.t+1})});
  const m=P.map(p=>{const tat=p.ct-p.at;return{...p,tat,wt:tat-p.bt}});
  return{P:m,steps,segs,log,T:steps.length,pre};
}

$('#go').onclick=()=>{
  const names=new Set(),ps=[];let err='';
  rows.forEach((r,i)=>{
    const n=String(r.n).trim()||'P'+(i+1),at=Number(r.at),bt=Number(r.bt);
    if(r.at===''||!Number.isInteger(at)||at<0)err=`AT untuk ${n} harus bilangan bulat ≥ 0.`;
    else if(r.bt===''||!Number.isInteger(bt)||bt<1)err=`BT untuk ${n} harus bilangan bulat ≥ 1.`;
    else if(names.has(n))err=`Nama proses "${n}" dipakai dua kali.`;
    names.add(n);ps.push({n,at,bt});
  });
  $('#err').textContent=err;if(err)return;
  stop();res=sim(ps,$('#pre').checked);build();k=0;draw();$('#res').style.display='block';
  $('#res').scrollIntoView({behavior:'smooth'});setTimeout(play,500);
};

function build(){
  const tr=$('#track');tr.style.width=res.T*U+'px';
  tr.querySelectorAll('.seg').forEach(e=>e.remove());
  res.segs.forEach((s,i)=>{const d=document.createElement('div');d.className='seg'+(s.run<0?' idle':'');d.id='s'+i;
    d.style.left=s.s*U+'px';if(s.run>=0)d.style.background=COL[res.P[s.run].i%6];d.textContent=s.run<0?'IDLE':res.P[s.run].n;d.title=`${s.run<0?'IDLE':res.P[s.run].n}: t=${s.s} s/d ${s.e}`;d.onclick=()=>{stop();k=s.s;draw()};tr.appendChild(d)});
  $('#scrub').max=res.T;
  res.ticks=[...new Set([...res.segs.map(s=>s.s),res.T])];
  $('#ticks').style.width=res.T*U+'px';
  $('#ticks').innerHTML=res.ticks.map((t,i)=>`<span class="tick" id="t${i}" style="left:${t*U}px">${t}</span>`).join('');
  $('#legend').innerHTML=res.P.map(p=>`<span><i class="dot" style="background:${COL[p.i%6]}"></i>${esc(p.n)}</span>`).join('')+'<span><i class="dot" style="background:repeating-linear-gradient(45deg,#9aa3b5,#9aa3b5 3px,#c4cad6 3px,#c4cad6 6px)"></i>IDLE</span>';
  const f=x=>Number.isInteger(x)?x:x.toFixed(2),n=res.P.length,sum=g=>res.P.reduce((a,p)=>a+g(p),0);
  $('#tb').innerHTML=res.P.map(p=>`<tr><td class="l"><i class="dot" style="background:${COL[p.i%6]}"></i>${esc(p.n)}</td><td>${p.at}</td><td>${p.bt}</td><td>${p.ct}</td><td>${p.tat}</td><td>${p.wt}</td><td>${p.rt}</td></tr>`).join('');
  const aT=sum(p=>p.tat)/n,aW=sum(p=>p.wt)/n,aR=sum(p=>p.rt)/n,busy=sum(p=>p.bt),u=busy/res.T*100;
  $('#tf').innerHTML=`<tr><td class="l" colspan="4">Rata-rata</td><td>${aT.toFixed(2)}</td><td>${aW.toFixed(2)}</td><td>${aR.toFixed(2)}</td></tr>`;
  $('#stats').innerHTML=[['Rata-rata TAT',aT.toFixed(2)],['Rata-rata WT',aW.toFixed(2)],['Rata-rata RT',aR.toFixed(2)],['CPU Utilization',u.toFixed(2)+'%'],['Mode',res.pre?'SRTF':'Non-Preemptive']].map(a=>`<div class="stat"><small>${a[0]}</small><b>${a[1]}</b></div>`).join('');
}

function draw(){
  if(!res)return;
  res.segs.forEach((s,i)=>{$('#s'+i).style.width=Math.max(0,Math.min(s.e,k)-s.s)*U+'px'});
  res.ticks.forEach((t,i)=>$('#t'+i).classList.toggle('on',t<=k));
  $('#needle').style.left=k*U+'px';
  $('#clock').textContent='t = '+k;
  const st=res.steps[k];
  $('#now').innerHTML=!st?'<b style="color:var(--ok)">Simulasi selesai</b>':st.run<0?'<b>CPU IDLE</b> <span class="mu">(tidak ada proses siap)</span>':`<span class="chip" style="background:${COL[st.run%6]}">${esc(res.P[st.run].n)}</span> <span class="mu">jalan pada t=${k} s/d ${k+1}</span>`;
  $('#queue').innerHTML=!st||!st.q.length?'<span class="mu">(kosong)</span>':st.q.map(q=>`<span class="chip" style="background:${COL[q.i%6]}">${esc(q.txt)}</span>`).join('');
  const L=$('#log'),v=res.log.filter(l=>l.at<=k);
  L.innerHTML=v.length?v.map(l=>`<div>${esc(l.text)}</div>`).join(''):'<span class="mu">Tekan Play atau Step Next untuk mulai.</span>';
  L.scrollTop=L.scrollHeight;
  $('#scrub').value=k;
  $('#tb').querySelectorAll('tr').forEach((r,i)=>r.classList.toggle('hot',!!st&&st.run===i));
  $('#prev').disabled=k<=0;$('#next').disabled=k>=res.T;
  $('#play').textContent=timer?'⏸ Pause':'▶ Play';
  const gw=$('#gw');gw.scrollTo({left:k*U-gw.clientWidth/2,behavior:'smooth'});
}
const delay=()=>1100-$('#spd').value*100;
function stop(){clearInterval(timer);timer=null}
function tick(){if(k>=res.T){stop();draw();return}k++;draw();if(k>=res.T){stop();draw()}}
function play(){if(!res)return;if(timer){stop();draw();return}if(k>=res.T)k=0;timer=setInterval(tick,delay());draw()}
$('#play').onclick=play;
$('#next').onclick=()=>{stop();if(k<res.T)k++;draw()};
$('#prev').onclick=()=>{stop();if(k>0)k--;draw()};
$('#rst').onclick=()=>{stop();k=0;draw()};
$('#spd').oninput=()=>{$('#spdv').textContent=$('#spd').value+'x';if(timer){clearInterval(timer);timer=setInterval(tick,delay())}};
drawRows();

/* Interaksi tambahan */
$('#scrub').oninput=e=>{stop();k=+e.target.value;draw()};
const isDark=()=>document.documentElement.dataset.theme?document.documentElement.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;
$('#theme').onclick=()=>{document.documentElement.dataset.theme=isDark()?'light':'dark'};
addEventListener('keydown',e=>{
  if(!res||/INPUT|TEXTAREA/.test(e.target.tagName)&&e.target.type!=='range')return;
  if(e.code==='Space'){e.preventDefault();play()}
  else if(e.key==='ArrowRight')$('#next').click();
  else if(e.key==='ArrowLeft')$('#prev').click();
});
addEventListener('resize',()=>{const u=innerWidth<640?34:44;if(u!==U){U=u;if(res){build();draw()}}});

$('#faqbtn').onclick=()=>{$('#faq').scrollIntoView({behavior:'smooth'});$('#faq details').open=true};