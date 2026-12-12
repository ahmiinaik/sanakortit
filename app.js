/* Sanakortit: spaced-repetition Finnish vocabulary. See CLAUDE.md for how the app is organised. */
{
const slug=s=>s.toLowerCase().replace(/[^a-z0-9åäö]+/g,'-').replace(/^-|-$/g,'');
const BUILT=[];const seen=new Set();
const DATA=window.SANAKORTIT_DATA||[];
for(const [topic,ws] of DATA)for(const [fi,en,note] of ws){let id='b:'+slug(fi);while(seen.has(id))id+='x';seen.add(id);BUILT.push({id,fi,en,note:note||'',topic})}
const BUILT_TOPICS=DATA.map(d=>d[0]);

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MIN=60e3,DAY=864e5,H4=4*3600e3,GOAL=10;
const blank=()=>({v:1,t:0,cards:{},custom:[],hidden:[],settings:{newPerDay:10,dir:'fe',type:'all',typeV2:1,off:[]},log:{}});
function norm(o){const b=blank();if(!o||typeof o!=='object')return b;const r={...b,...o};r.settings={...b.settings,...(o.settings||{})};if(!Array.isArray(r.custom))r.custom=[];if(!Array.isArray(r.hidden))r.hidden=[];if(!Array.isArray(r.gone))r.gone=[];if(!Array.isArray(r.settings.off))r.settings.off=[];if(r.settings.type===true)r.settings.type='ef';if(!['off','ef','all'].includes(r.settings.type))r.settings.type='all';if(!(o.settings&&o.settings.typeV2)){r.settings.type='all';r.settings.typeV2=1}r.cards=r.cards&&typeof r.cards==='object'?r.cards:{};r.log=r.log&&typeof r.log==='object'?r.log:{};return r}
const LS='sanakortit-v1';
function loadLocal(){try{const j=localStorage.getItem(LS);if(j)return JSON.parse(j)}catch(e){}return null}
function saveLocal(){try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){}}
let S=norm(loadLocal());

/* time */
function dayKey(ms=Date.now()){const d=new Date(ms-H4);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function dayStart(ms=Date.now()){const d=new Date(ms-H4);d.setHours(4,0,0,0);return d.getTime()}

/* ---------- cloud accounts and sync (Supabase) ---------- */
const CFG=window.SANAKORTIT_CONFIG||{};
let sb=null,user=null,syncing=false,syncAgain=false,timer=0,syncState='local';
try{if(CFG.supabaseUrl&&CFG.supabaseAnonKey&&window.supabase)sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}})}catch(e){sb=null}
function setSync(s){if(s)syncState=s;const em=user&&user.email?' · '+user.email:'';const m={ok:'Synced to your account'+em,saving:'Saving…',local:sb?'Saved on this device only':'Saved on this device',offline:'Offline: saved on this device, will sync later',err:'Could not reach the server; saved on this device'};$('syncText').textContent=m[syncState]||'';$('signInChip').hidden=!sb||!!user}
function persist(){S.t=Date.now();saveLocal();if(!user){setSync('local');return}setSync('saving');clearTimeout(timer);timer=setTimeout(sync,1500)}
/* merge two copies of the progress so studying on two devices never loses work */
function better(a,b){if(!a)return b;if(!b)return a;if(a[3]!==b[3])return a[3]>b[3]?a:b;return a[0]>=b[0]?a:b}
function merge(a,b){if(!b)return a;if(!a)return b;
 if((a.resetAt||0)!==(b.resetAt||0))return (a.resetAt||0)>(b.resetAt||0)?a:b;
 const r=norm(JSON.parse(JSON.stringify((a.t||0)>=(b.t||0)?a:b)));
 const o=(a.t||0)>=(b.t||0)?b:a;
 for(const [k,v] of Object.entries(o.cards||{}))r.cards[k]=better(r.cards[k],v);
 for(const [k,v] of Object.entries(o.log||{})){const x=r.log[k]||{r:0,n:0};r.log[k]={r:Math.max(x.r||0,v.r||0),n:Math.max(x.n||0,v.n||0),x:Math.max(x.x||0,v.x||0)}}
 const gone=new Set([...(r.gone||[]),...(o.gone||[])]);r.gone=[...gone];
 const ids=new Set(r.custom.map(w=>w.id));for(const w of (o.custom||[]))if(!ids.has(w.id))r.custom.push(w);
 r.custom=r.custom.filter(w=>!gone.has(w.id));
 r.hidden=[...new Set([...(r.hidden||[]),...(o.hidden||[])])];
 r.t=Math.max(a.t||0,b.t||0);return r}
async function sync(){if(!sb||!user)return;if(syncing){syncAgain=true;return}syncing=true;setSync('saving');
 try{const {data,error}=await sb.from('progress').select('data').eq('user_id',user.id).maybeSingle();if(error)throw error;
  const remote=data&&data.data?norm(data.data):null;const before=JSON.stringify(S);
  if(S.demo||(S.owner&&S.owner!==user.id)){const keep=S.settings;S=blank();S.settings=keep}
  S=merge(S,remote);S.owner=user.id;
  const merged=JSON.stringify(S);saveLocal();if(merged!==before)renderAll();
  if(!remote||JSON.stringify(remote)!==merged){const {error:e2}=await sb.from('progress').upsert({user_id:user.id,data:S,updated_at:new Date().toISOString()});if(e2)throw e2}
  setSync('ok')}
 catch(e){setSync(navigator.onLine===false?'offline':'err')}
 syncing=false;if(syncAgain){syncAgain=false;sync()}}
if(sb){sb.auth.onAuthStateChange((ev,session)=>{const u=session?session.user:null;const changed=(u&&u.id)!==(user&&user.id);user=u;setSync(user?'saving':'local');renderAccount();if(user&&changed)setTimeout(sync,0)});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&user)sync()});
 window.addEventListener('online',()=>{if(user)sync()})}

/* ---------- account screen ---------- */
let otpEmail='';
function renderAccount(){const box=$('account');if(!box)return;
 if(!sb){box.innerHTML='<p class="hint2">Cloud accounts are not set up in this copy of the app. Your progress is saved on this device; use Backup below to move it.</p>';return}
 if(user){box.innerHTML='<p>Signed in as <b>'+esc(user.email||'')+'</b>. Your progress is saved to your account and syncs to every device where you sign in.</p><button class="btn alt" id="signOut" type="button">Sign out</button> <button class="btn warn" id="delAcct" type="button">Delete my account and data</button><p class="hint2" id="acctMsg" aria-live="polite"></p>';
  $('signOut').onclick=async()=>{await sync();await sb.auth.signOut();S=blank();saveLocal();renderAll();renderAccount();setSync('local')};
  $('delAcct').onclick=async e=>{const b=e.currentTarget;if(!b.dataset.armed){b.dataset.armed=1;b.textContent='Tap again: this permanently deletes your account';setTimeout(()=>{if(b.isConnected){delete b.dataset.armed;b.textContent='Delete my account and data'}},5000);return}
   b.disabled=true;const {error}=await sb.rpc('delete_my_account');if(error){$('acctMsg').textContent='Could not delete the account: '+error.message;b.disabled=false;return}
   await sb.auth.signOut();S=blank();saveLocal();renderAll();renderAccount();setSync('local')};return}
 box.innerHTML='<p>Create a free account or sign in to save your progress in the cloud and use it on any device. No password: we email you a sign-in code.</p>'+
  '<form id="otpForm"><label for="otpEmail">Email</label><input class="inp" id="otpEmail" type="email" autocomplete="email" required value="'+esc(otpEmail)+'"><button class="btn" type="submit">Email me a code</button></form>'+
  '<form id="codeForm" hidden><label for="otpCode">Code from the email</label><input class="inp" id="otpCode" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="10" style="max-width:220px;letter-spacing:.2em"><button class="btn" type="submit">Sign in</button></form>'+
  '<p class="hint2" id="acctMsg" aria-live="polite"></p><p class="hint2">Progress you made before signing in is added to your account.</p>';
 $('otpForm').onsubmit=async e=>{e.preventDefault();otpEmail=$('otpEmail').value.trim();$('acctMsg').textContent='Sending…';
  const {error}=await sb.auth.signInWithOtp({email:otpEmail,options:{shouldCreateUser:true,emailRedirectTo:location.href.split('#')[0].split('?')[0]}});
  if(error){$('acctMsg').textContent='Could not send the email: '+error.message;return}
  $('codeForm').hidden=false;$('acctMsg').textContent='Check '+otpEmail+' for a code (or tap the link in the email). It can take a minute; check spam too.';$('otpCode').focus()};
 $('codeForm').onsubmit=async e=>{e.preventDefault();const token=$('otpCode').value.trim();$('acctMsg').textContent='Signing in…';
  const {error}=await sb.auth.verifyOtp({email:otpEmail,token,type:'email'});
  if(error)$('acctMsg').textContent='That code did not work: '+error.message+'. Request a new one if it expired.'}}

/* ---------- feedback ---------- */
function renderFeedback(){const f=$('fbForm');if(!f)return;$('fbBox').hidden=!sb;
 f.onsubmit=async e=>{e.preventDefault();const rating=+(f.querySelector('input[name=fbRate]:checked')||{}).value||null;
  const row={role:$('fbRole').value,rating,comment:$('fbText').value.trim().slice(0,4000),contact:$('fbContact').value.trim().slice(0,200)};
  if(!row.rating&&!row.comment){$('fbMsg').textContent='Pick a rating or write a comment first.';return}
  $('fbMsg').textContent='Sending…';const {error}=await sb.from('feedback').insert(row);
  if(error){$('fbMsg').textContent='Could not send: '+error.message;return}
  f.reset();$('fbMsg').textContent='Kiitos! Thank you for the feedback.'}}

/* ---------- demo progress for showing the app ---------- */
function fillDemo(){let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;const now=Date.now(),ds=dayStart(now);const d=blank();d.settings=S.settings;d.custom=S.custom;d.demo=true;
 for(let i=1;i<=24;i++){if(rnd()<.15&&i>3)continue;d.log[dayKey(now-i*DAY)]={r:Math.round(12+rnd()*40),n:Math.round(4+rnd()*8)}}
 const ws=words().slice(0,170);ws.forEach((w,i)=>{const ivl=i<60?Math.round(21+rnd()*40):i<130?Math.round(1+rnd()*15):0;const due=i<160?ds+Math.round(rnd()*ivl)*DAY-(i%9===0?DAY:0):now;d.cards[w.id+'>f']=ivl?[due,ivl,250,Math.max(2,Math.round(ivl/4)),0,-1,0]:[now+5*MIN,0,250,1,0,1,0]});
 d.t=now;S=d;persist();renderAll()}

/* ---------- pronunciation (the device's own Finnish voice) ---------- */
const hasSynth=()=>{try{return 'speechSynthesis' in window&&typeof SpeechSynthesisUtterance!=='undefined'}catch(e){return false}};
const fiVoice=()=>{try{const vs=speechSynthesis.getVoices();return vs.find(v=>/^fi[-_]?FI/i.test(v.lang))||vs.find(v=>/^fi/i.test(v.lang))}catch(e){return null}};
try{if(hasSynth()){speechSynthesis.getVoices();speechSynthesis.onvoiceschanged=()=>renderVoice()}}catch(e){}
const canSpeak=()=>true;
function spkMsg(t){const m=$('spkMsg');m.textContent=t;m.hidden=!t}
const NOVOICE='No Finnish voice found on this device. iPhone/Mac: Settings → Accessibility → Spoken Content → Voices → add Finnish. Android: Settings → Text-to-speech → install Finnish. Then reload.';
function speak(text){const t=text.replace(/…/g,'').trim();const v=fiVoice();if(!hasSynth()||!v){spkMsg(NOVOICE);return false}
 try{if(speechSynthesis.speaking||speechSynthesis.pending)speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang=v.lang||'fi-FI';try{u.voice=v}catch(e){}u.rate=.9;
  u.onerror=e=>{if(e.error!=='interrupted'&&e.error!=='canceled')spkMsg('The voice could not play ('+e.error+'). Check that the device is not on silent.')};speechSynthesis.speak(u);spkMsg('');return true}
 catch(e){spkMsg('The voice could not play.');return false}}
function renderVoice(){const v=fiVoice();const el=$('voiceInfo');if(el)el.textContent='Finnish voice on this device: '+(v?v.name:'not found')+'.';showFace()}

const SPK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
$('spkF').innerHTML=SPK+'Listen';$('spkB').innerHTML=SPK+'Listen';
$('spkF').onclick=()=>cur&&speak(cur.w.fi);$('spkB').onclick=()=>cur&&speak(cur.w.fi);

/* cards */
function words(){const h=new Set(S.hidden);return S.custom.concat(BUILT).filter(w=>!h.has(w.id))}
function dirs(){return S.settings.dir==='both'?['f','e']:[S.settings.dir==='ef'?'e':'f']}
function allCards(){const off=new Set(S.settings.off),out=[];for(const w of words())for(const d of dirs())out.push({cid:w.id+'>'+d,w,d,active:!off.has(w.topic)});return out}
function lg(k=dayKey()){return S.log[k]||(S.log[k]={r:0,n:0})}
function newLeft(){const g=S.log[dayKey()]||{};return Math.max(0,S.settings.newPerDay+(g.x||0)-(g.n||0))}
function scan(){const now=Date.now(),L=[],R=[],N=[],Ls=[];for(const c of allCards()){const s=S.cards[c.cid];if(!s){if(c.active)N.push(c);continue}if(s[5]>=0){if(s[0]<=now)L.push(c);else if(s[0]<=now+20*MIN)Ls.push(c)}else if(s[0]<=now)R.push(c)}const by=(a,b)=>S.cards[a.cid][0]-S.cards[b.cid][0];L.sort(by);R.sort(by);Ls.sort(by);return{L,R,N,Ls}}
function sched(s,g,now){let [due,ivl,ease,reps,lapses,step,rl]=s||[0,0,250,0,0,0,0];
 if(step>=0){const st=rl?[10]:[1,10];
  if(g===1){step=0;due=now+st[0]*MIN}
  else if(g===2){const m=step===0&&st.length>1?(st[0]+st[1])/2:st[Math.min(step,st.length-1)]*1.5;due=now+Math.round(m)*MIN}
  else if(g===3){step++;if(step>=st.length){ivl=rl?Math.max(1,ivl):1;step=-1;rl=0;due=dayStart(now)+ivl*DAY}else due=now+st[step]*MIN}
  else{ivl=rl?Math.max(1,ivl)+1:4;step=-1;rl=0;due=dayStart(now)+ivl*DAY}}
 else{if(g===1){lapses++;ease=Math.max(130,ease-20);ivl=Math.max(1,Math.round(ivl*.5));step=0;rl=1;due=now+10*MIN}
  else{const E=ease/100;if(g===2){ivl=Math.max(ivl+1,Math.round(ivl*1.2));ease=Math.max(130,ease-15)}else if(g===3)ivl=Math.max(ivl+1,Math.round(ivl*E));else{ivl=Math.max(ivl+1,Math.round(ivl*E*1.3));ease+=15}ivl=Math.min(ivl,3650);due=dayStart(now)+ivl*DAY}}
 return[due,ivl,ease,reps+1,lapses,step,rl]}
function fmt(n,now){if(n[5]>=0){const m=Math.max(1,Math.round((n[0]-now)/MIN));return m+' min'}const d=n[1];return d<30?d+(d===1?' day':' days'):d<365?Math.round(d/30)+' mo':(d/365).toFixed(1)+' yr'}

/* study */
let cur=null,revealed=false,lastCid='',count=0,undo=[];
function pick(){const q=scan(),nl=newLeft();const order=[...q.L];const useNew=nl>0&&q.N.length&&(!q.R.length||count%4===3);if(useNew)order.push(q.N[0]);order.push(...q.R.slice(0,3));if(nl>0&&q.N.length)order.push(...q.N.slice(0,2));order.push(...q.Ls);$('qNew').textContent=Math.min(nl,q.N.length);$('qLearn').textContent=q.L.length+q.Ls.length;$('qRev').textContent=q.R.length;return order.find(c=>c.cid!==lastCid)||order[0]||null}
const typeOn=c=>S.settings.type==='all'||(S.settings.type==='ef'&&c.d==='e');
function showFace(){if(!cur)return;const c=cur,fiFront=c.d==='f',typing=typeOn(c);$('typeIn').placeholder=fiFront?'Type the English meaning':'Type the Finnish word';
 $('cLabel').textContent=fiFront?'Finnish → English':'English → Finnish';$('cTopic').textContent=c.w.topic;
 $('cPrompt').textContent=fiFront?c.w.fi:c.w.en;
 $('spkF').hidden=!(fiFront&&canSpeak());$('spkB').hidden=!(!fiFront&&canSpeak()&&revealed);
 $('typeForm').hidden=!typing||revealed;$('back').hidden=!revealed;
 $('cAns').textContent=fiFront?c.w.en:c.w.fi;$('cNote').textContent=c.w.note||'';
 $('showBtn').hidden=revealed;$('grades').hidden=!revealed;$('knowBtn').hidden=!!S.cards[c.cid]}
function next(){cur=pick();revealed=false;$('cCheck').textContent='';$('cCheck').className='check';$('cFix').innerHTML='';$('typeIn').value='';spkMsg('');document.querySelectorAll('.grades button').forEach(b=>b.classList.remove('hint'));
 const done=!cur;$('face').hidden=done;$('done').hidden=!done;$('cLabel').textContent='';$('cTopic').textContent='';
 if(done){$('knowBtn').hidden=true;$('showBtn').hidden=true;$('grades').hidden=true;$('spkF').hidden=true;const t=lg();$('doneMsg').textContent='You studied '+t.r+' cards today, '+t.n+' of them new.';const q=scan();const ups=Object.values(S.cards).map(s=>s[0]).filter(d=>d>Date.now()).sort((a,b)=>a-b);const nx=ups[0];$('doneNext').textContent=nx?(nx-Date.now()<DAY?'Next review: '+new Date(nx).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+(dayKey(nx)!==dayKey()?' tomorrow':' today'):'Next review: '+new Date(nx).toLocaleDateString([],{weekday:'long'})):'';$('moreBtn').hidden=!q.N.length}
 else{showFace();const card=$('card');card.classList.remove('flip');void card.offsetWidth;card.classList.add('flip');if(!$('typeForm').hidden)setTimeout(()=>$('typeIn').focus({preventScroll:true}),30)}
 renderHead()}
const clean=s=>s.toLowerCase().normalize('NFC').replace(/[.,!?…"'()]/g,'').replace(/\s+/g,' ').trim();
const fold=s=>s.replace(/[äåá]/g,'a').replace(/ö/g,'o');
const tidy=s=>s.toLowerCase().normalize('NFC').replace(/[’‘`]/g,"'").replace(/'re\b/g,' are').replace(/n't\b/g,' not').replace(/'m\b/g,' am').replace(/'ll\b/g,' will').replace(/[.,!?…"';:]/g,'').replace(/\s+/g,' ').trim();
const drop=s=>s.replace(/^(to|a|an|the) /,'');
function lev(a,b){const m=b.length;let p=Array.from({length:m+1},(_,j)=>j);for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=m;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q}return p[m]}
const tol=n=>n>=8?2:n>=4?1:0;
function alts(c){const raw=c.d==='e'?[c.w.fi]:c.w.en.split(/[\/,]/);const out=new Set();for(let a of raw){a=a.trim();if(!a)continue;const bare=a.replace(/\([^)]*\)/g,' '),full=a.replace(/[()]/g,'');for(const v of [bare,full]){const t=tidy(v);if(t){out.add(t);out.add(drop(t))}}}return[...out]}
function grade(input,c){const fin=c.d==='e';const tries=fin?[tidy(input)]:input.split(/[\/,;]/).map(x=>drop(tidy(x))).filter(Boolean);if(!tries.length||!tries[0])return{lv:'empty'};let best={lv:'no',d:99,u:tries[0],t:alts(c)[0]||''};for(const u of tries)for(const t of alts(c)){if(u===t)return{lv:'ok',u,t};const fu=fold(u),ft=fold(t);if(fu===ft){best={lv:'dots',d:0,u,t};continue}const d=lev(fu,ft);if(d<=tol(ft.length)&&d<best.d&&best.lv!=='dots')best={lv:'typo',d,u,t};else if(best.lv==='no'&&d<best.d)best={lv:'no',d,u,t}}return best}
function marks(u,t){const n=u.length,m=t.length,D=[];for(let i=0;i<=n;i++){D.push(new Array(m+1).fill(0));D[i][0]=i}for(let j=0;j<=m;j++)D[0][j]=j;for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)D[i][j]=Math.min(D[i-1][j]+1,D[i][j-1]+1,D[i-1][j-1]+(u[i-1]===t[j-1]?0:1));const ok=new Array(m).fill(false);let i=n,j=m;while(i>0&&j>0){if(u[i-1]===t[j-1]&&D[i][j]===D[i-1][j-1]){ok[j-1]=true;i--;j--}else if(D[i][j]===D[i-1][j-1]+1){i--;j--}else if(D[i][j]===D[i][j-1]+1)j--;else i--}return[...t].map((ch,k)=>ok[k]?esc(ch):'<mark>'+esc(ch)+'</mark>').join('')}
function reveal(){if(!cur||revealed)return;revealed=true;const ch=$('cCheck'),fx=$('cFix');fx.innerHTML='';
 if(typeOn(cur)){const typed=$('typeIn').value,r=grade(typed,cur);const msg={ok:'Oikein! Correct',dots:'Correct, just mind the dots',typo:'Almost: check the spelling',no:'Not quite',empty:'No answer typed'}[r.lv];ch.className='check '+(r.lv==='ok'||r.lv==='dots'?'ok':r.lv==='typo'?'close':'no');ch.textContent=msg;
  if(r.lv==='dots'||r.lv==='typo')fx.innerHTML='You wrote <b>'+esc(typed.trim())+'</b> · correct: '+marks(r.u,r.t);else if(r.lv==='no')fx.innerHTML='You wrote <b>'+esc(typed.trim())+'</b>';
  const hint=r.lv==='ok'||r.lv==='dots'?'.g3':r.lv==='typo'?'.g2':'.g1';document.querySelector(hint).classList.add('hint')}
 const now=Date.now(),s=S.cards[cur.cid];for(let g=1;g<=4;g++)$('i'+g).textContent=fmt(sched(s,g,now),now);
 showFace();if(matchMedia('(max-width:600px)').matches)setTimeout(()=>$('grades').scrollIntoView({block:'nearest',behavior:'smooth'}),60);if(cur.d==='e'&&fiVoice())speak(cur.w.fi)}
function answer(g){if(!cur||!revealed)return;const now=Date.now(),s=S.cards[cur.cid],k=dayKey();undo.push({cid:cur.cid,prev:s,k,isNew:!s});if(undo.length>20)undo.shift();S.cards[cur.cid]=sched(s,g,now);const t=lg(k);t.r++;if(!s)t.n++;count++;lastCid=cur.cid;$('undoBtn').disabled=false;persist();next()}
function undoLast(){const u=undo.pop();if(!u)return;if(u.prev)S.cards[u.cid]=u.prev;else delete S.cards[u.cid];const t=S.log[u.k];if(t){t.r=Math.max(0,t.r-1);if(u.isNew)t.n=Math.max(0,t.n-1)}$('undoBtn').disabled=!undo.length;persist();const c=allCards().find(c=>c.cid===u.cid);if(c){cur=c;revealed=false;$('face').hidden=false;$('done').hidden=true;$('cCheck').textContent='';$('cFix').innerHTML='';$('typeIn').value='';showFace();pick();renderHead()}else next()}
$('showBtn').onclick=reveal;
function syncTgl(){const on=S.settings.type!=='off';$('typeTgl').setAttribute('aria-pressed',on);$('typeTgl').textContent='Typing: '+(on?'on':'off')}
$('typeTgl').onclick=()=>{S.settings.type=S.settings.type==='off'?'all':'off';persist();syncTgl();if(cur&&!revealed){showFace();if(!$('typeForm').hidden)$('typeIn').focus()}};
$('card').onclick=e=>{if(!cur||revealed||e.target.closest('button,input,form'))return;if(typeOn(cur)){$('typeIn').focus();return}reveal()};
if(matchMedia('(hover:none)').matches&&!S.settings.hintDone)$('install').hidden=false;
$('installX').onclick=()=>{$('install').hidden=true;S.settings.hintDone=1;persist()};
$('typeForm').onsubmit=e=>{e.preventDefault();reveal()};
$('grades').onclick=e=>{const b=e.target.closest('button');if(b)answer(+b.dataset.g)};
$('undoBtn').onclick=undoLast;
$('knowBtn').onclick=()=>{if(!cur||S.cards[cur.cid])return;const k=dayKey();undo.push({cid:cur.cid,prev:undefined,k,isNew:false});S.cards[cur.cid]=[dayStart()+60*DAY,60,250,1,0,-1,0];lg(k).r++;count++;lastCid=cur.cid;$('undoBtn').disabled=false;persist();next()};
$('moreBtn').onclick=()=>{const t=lg();t.x=(t.x||0)+5;persist();next()};
document.addEventListener('keydown',e=>{if($('p-study').hidden)return;const tg=e.target.tagName;if(tg==='TEXTAREA'||tg==='SELECT'||(tg==='INPUT'&&e.target.id!=='typeIn'))return;if(e.target.id==='typeIn')return;if(tg==='BUTTON'&&(e.key===' '||e.key==='Enter'))return;if((e.key===' '||e.key==='Enter')&&!revealed&&cur){e.preventDefault();reveal()}else if(revealed&&/^[1-4]$/.test(e.key)){answer(+e.key)}else if((e.key===' '||e.key==='Enter')&&revealed){e.preventDefault();answer(3)}});


/* header */
function streak(){let n=0,ms=Date.now();if(!((S.log[dayKey(ms)]||{}).r))ms-=DAY;while((S.log[dayKey(ms)]||{}).r){n++;ms-=DAY}return n}
function best(){const ks=Object.keys(S.log).filter(k=>S.log[k].r).sort();let b=0,c=0,prev=null;for(const k of ks){const d=Date.parse(k+'T12:00:00');c=prev&&Math.round((d-prev)/DAY)===1?c+1:1;b=Math.max(b,c);prev=d}return b}
function renderHead(){syncTgl();const t=(S.log[dayKey()]||{}).r||0;$('streak').textContent=streak();$('today').textContent=t;$('meter').style.width=Math.min(100,t/GOAL*100)+'%'}

/* tabs */
const TABS=['study','words','progress','settings'];
function tab(n){for(const t of TABS){$('t-'+t).setAttribute('aria-selected',t===n);$('p-'+t).hidden=t!==n}if(n==='study')next();if(n==='words')renderWords();if(n==='progress')renderProgress();if(n==='settings')renderSettings()}
for(const t of TABS)$('t-'+t).onclick=()=>tab(t);

/* words */
const status=w=>{const ss=dirs().map(d=>S.cards[w.id+'>'+d]).filter(Boolean);if(!ss.length)return'new';const s=ss.reduce((a,b)=>a[1]<b[1]?a:b);if(s[5]>=0)return'learning';if(s[1]>=21)return'known';const d=Math.max(0,Math.round((s[0]-Date.now())/DAY));return d?'next in '+d+' d':'due'};
function topicsAll(){const ct=[...new Set(S.custom.map(w=>w.topic))];return ct.concat(BUILT_TOPICS.filter(t=>!ct.includes(t)))}
function renderWords(){const q=clean($('search').value||'');const all=words();const hiddenN=S.hidden.length;const m=q?all.filter(w=>clean(w.fi).includes(q)||clean(w.en).includes(q)):all;const shown=m.slice(0,150);
 $('listInfo').innerHTML=esc(m.length+' words'+(m.length>150?', showing first 150':''))+(hiddenN?' · '+hiddenN+' hidden <button class="mini" id="unhide" type="button">Show hidden</button>':'');
 $('list').innerHTML=shown.map(w=>'<div class="row"><div><div class="f">'+esc(w.fi)+'</div><div class="e">'+esc(w.en)+' · '+esc(w.topic)+'</div></div><div class="x"><span class="s">'+esc(status(w))+'</span><button class="mini" type="button" data-id="'+esc(w.id)+'">'+(w.id.startsWith('c:')?'Delete':'Hide')+'</button></div></div>').join('')||'<p class="hint2">No words match.</p>';
 const u=$('unhide');if(u)u.onclick=()=>{S.hidden=[];persist();renderWords()};
 const sug=new Set(topicsAll());for(let i=1;i<=12;i++)sug.add('Suomen mestari 1 · kpl '+i);$('topicList').innerHTML=[...sug].map(t=>'<option value="'+esc(t)+'">').join('');
 if(!$('aTopic').value)$('aTopic').value=S.settings.lastTopic||'Suomen mestari 1 · kpl 1'}
$('search').oninput=renderWords;
$('list').onclick=e=>{const b=e.target.closest('button[data-id]');if(!b)return;if(!b.classList.contains('armed')){b.classList.add('armed');b.textContent='Sure?';setTimeout(()=>{if(b.isConnected){b.classList.remove('armed');b.textContent=b.dataset.id.startsWith('c:')?'Delete':'Hide'}},3000);return}const id=b.dataset.id;if(id.startsWith('c:')){S.custom=S.custom.filter(w=>w.id!==id);S.gone.push(id);for(const k of Object.keys(S.cards))if(k.startsWith(id+'>'))delete S.cards[k]}else S.hidden.push(id);persist();renderWords()};
function addWord(fi,en,note,topic){fi=fi.trim();en=en.trim();if(!fi||!en)return false;if(S.custom.some(w=>w.fi===fi&&w.en===en&&w.topic===topic))return false;S.custom.push({id:'c:'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),fi,en,note:(note||'').trim(),topic});return true}
$('addForm').onsubmit=e=>{e.preventDefault();const topic=$('aTopic').value.trim()||'My words';S.settings.lastTopic=topic;const ok=addWord($('aFi').value,$('aEn').value,$('aNote').value,topic);$('addMsg').textContent=ok?'Added "'+$('aFi').value.trim()+'". It comes up first among your new words.':'That word is already in this topic.';if(ok){$('aFi').value='';$('aEn').value='';$('aNote').value='';persist();renderWords()}$('aFi').focus()};
$('bulkBtn').onclick=()=>{const topic=$('aTopic').value.trim()||'My words';S.settings.lastTopic=topic;let n=0,bad=0;for(const line of $('bulk').value.split('\n')){if(!line.trim())continue;const m=line.match(/^(.+?)\s*(?:=|\t| - | – )\s*(.+)$/);if(m&&addWord(m[1],m[2],'',topic))n++;else bad++}$('addMsg').textContent='Added '+n+' words to "'+topic+'"'+(bad?'; '+bad+' lines skipped (use Finnish = English)':'')+'.';if(n){$('bulk').value='';persist();renderWords()}};

/* progress */
function renderProgress(){const today=dayStart();const dow=(new Date(today).getDay()+6)%7;const startMs=today-(77+dow)*DAY;let h='';for(let i=0;i<84;i++){const ms=startMs+i*DAY+H4+1;const k=dayKey(ms);const r=(S.log[k]||{}).r||0;const fut=ms>Date.now()+DAY;const l=r>=60?4:r>=30?3:r>=10?2:r>0?1:0;h+='<i class="'+(fut?'':'l'+l)+(k===dayKey()?' today':'')+'" title="'+esc(k+': '+r+' cards')+'"'+(fut?' style="opacity:.25"':'')+'></i>'}$('heat').innerHTML=h;
 const ws=words();let started=0,known=0;const per={};for(const w of ws){const p=per[w.topic]||(per[w.topic]={t:0,s:0,k:0});p.t++;const ss=['f','e'].map(d=>S.cards[w.id+'>'+d]).filter(Boolean);if(ss.length){started++;p.s++;if(ss.some(s=>s[5]<0&&s[1]>=21)){known++;p.k++}}}
 const total=Object.values(S.log).reduce((a,b)=>a+(b.r||0),0);
 $('nums').innerHTML=[[streak(),'day streak'],[best(),'best streak'],[started,'words started of '+ws.length],[known,'words known well'],[total,'cards studied in all']].map(([b,s])=>'<div><b>'+b+'</b><span>'+esc(s)+'</span></div>').join('');
 $('bars').innerHTML=topicsAll().filter(t=>per[t]).map(t=>{const p=per[t];return'<div class="t"><span>'+esc(t)+'</span><span class="track"><i class="known" style="width:'+(p.k/p.t*100)+'%"></i><i class="seen" style="width:'+((p.s-p.k)/p.t*100)+'%"></i></span><span class="n">'+p.s+' / '+p.t+'</span></div>'}).join('')}

/* settings */
function renderSettings(){renderVoice();renderAccount();renderFeedback();$('sNew').value=String(S.settings.newPerDay);document.querySelectorAll('input[name=dir]').forEach(r=>r.checked=r.value===S.settings.dir);$('sType').value=S.settings.type;const off=new Set(S.settings.off);$('topicOpts').innerHTML=topicsAll().map((t,i)=>'<label><input type="checkbox" data-t="'+i+'"'+(off.has(t)?'':' checked')+'>'+esc(t)+'</label>').join('')}
$('voiceTest').onclick=()=>{speak('Hyvää huomenta');setTimeout(()=>{if(!$('spkMsg').hidden)$('voiceInfo').textContent=$('spkMsg').textContent},600)};
$('sNew').onchange=()=>{S.settings.newPerDay=+$('sNew').value;persist()};
document.querySelectorAll('input[name=dir]').forEach(r=>r.onchange=()=>{S.settings.dir=r.value;persist()});
$('sType').onchange=()=>{S.settings.type=$('sType').value;persist()};
$('topicOpts').onchange=e=>{const i=e.target.dataset.t;if(i==null)return;const t=topicsAll()[+i];const off=new Set(S.settings.off);e.target.checked?off.delete(t):off.add(t);S.settings.off=[...off];persist()};
$('copyBtn').onclick=async()=>{const j=JSON.stringify(S);$('backup').value=j;try{await navigator.clipboard.writeText(j);$('setMsg').textContent='Backup copied. Paste it into a note or email to yourself.'}catch(e){$('backup').select();$('setMsg').textContent='Backup is in the box above: select it and copy.'}};
$('restoreBtn').onclick=()=>{try{const o=JSON.parse($('backup').value);if(!o||o.v!==1||!o.cards)throw 0;S=norm(o);delete S.owner;S.resetAt=Date.now();persist();renderSettings();renderHead();$('setMsg').textContent='Backup restored.'}catch(e){$('setMsg').textContent='That doesn’t look like a Sanakortit backup.'}};
$('resetBtn').onclick=e=>{const b=e.currentTarget;if(!b.dataset.armed){b.dataset.armed=1;b.textContent='Tap again to erase all progress';setTimeout(()=>{delete b.dataset.armed;b.textContent='Reset all progress'},4000);return}delete b.dataset.armed;b.textContent='Reset all progress';const keep=S.custom,ks=S.settings;S=blank();S.custom=keep;S.settings=ks;S.resetAt=Date.now();persist();renderHead();$('setMsg').textContent='Progress reset. Your own words are kept.'};

function renderAll(){renderHead();const open=TABS.find(t=>!$('p-'+t).hidden)||'study';if(open==='study'){if(!revealed)next()}else tab(open)}
setSync();renderHead();next();renderAccount();
$('signInChip').onclick=()=>tab('settings');
$('demoBtn').onclick=()=>{if(user){$('setMsg').textContent='Demo data is only for showing the app without an account. Sign out first.';return}fillDemo();$('setMsg').textContent='Demo progress added. Use Reset all progress to start fresh.'};
let deferredInstall=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;$('installBtn').hidden=false});
$('installBtn').onclick=async()=>{if(!deferredInstall)return;deferredInstall.prompt();try{await deferredInstall.userChoice}catch(e){}deferredInstall=null;$('installBtn').hidden=true};
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;if(standalone)$('install').hidden=true;
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
setInterval(()=>{if(!$('p-study').hidden&&!cur)next()},60e3);
}
