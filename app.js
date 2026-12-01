const SUPABASE_URL="https://awzlnouoikspzqywcqoo.supabase.co";
const SUPABASE_KEY="sb_publishable_EhOnFzKFx17IqWT64gvJcg_ptwWjC3Q";
const db=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const $=s=>document.querySelector(s);
const LANG={ko:"한국어",es:"Español",en:"English"};
let me=null,partner=null,signup=false,channel=null,GUEST=false,TARGET="es";
const LTTS={ko:"ko-KR",en:"en-US",es:"es-ES"},TLANGS=["ko","en","es"];   /* 배울 언어별 음성(TTS) */
const DEFT=n=>n==="ko"?"es":"ko";                                        /* 모국어별 기본 배울 언어 */

/* ---------- 진행 데이터 (XP · 연속 출석 · 간격 반복) — 이 기기의 localStorage에 저장 ---------- */
const GOAL=50,INTV=[0,1,2,4,8,16];
let PROG={xp:0,day:"",dayXp:0,streak:0,last:""},SRS=[];
const dayStr=o=>{const d=new Date();d.setDate(d.getDate()+(o||0));return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const ukey=k=>k+"_"+((me&&me.id)||"guest");
const tgtKey=()=>ukey("tgt");
const srsKey=()=>TARGET===DEFT(me&&me.native_lang)?ukey("srs"):ukey("srs_"+TARGET);   /* 기본 언어는 예전 저장 키 그대로 */
const lvKey=()=>TARGET==="ko"?"klv":TARGET==="es"?"lv":"lv_"+TARGET;
function initLocal(){
  PROG={xp:0,day:"",dayXp:0,streak:0,last:""};
  try{Object.assign(PROG,JSON.parse(localStorage.getItem(ukey("prog"))||"{}"))}catch(e){}
  loadSrs();
}
function loadSrs(){SRS=[];try{SRS=JSON.parse(localStorage.getItem(srsKey())||"[]")}catch(e){SRS=[]}}
function saveProg(){try{localStorage.setItem(ukey("prog"),JSON.stringify(PROG))}catch(e){}}
function saveSrs(){try{localStorage.setItem(srsKey(),JSON.stringify(SRS))}catch(e){}}
function addXp(n){
  if(!n)return;const t=dayStr();
  if(PROG.day!==t){PROG.day=t;PROG.dayXp=0}
  if(PROG.last!==t){PROG.streak=PROG.last===dayStr(-1)?PROG.streak+1:1;PROG.last=t}
  PROG.xp+=n;PROG.dayXp+=n;saveProg();
}
function srsMark(w,m,ok){
  let it=SRS.find(x=>x.w===w);
  if(!it){if(ok)return;it={w,m,box:0,due:0};SRS.push(it)}
  it.box=ok?Math.min(5,it.box+1):0;
  it.due=it.box===0?0:Date.now()+INTV[it.box]*864e5;
  saveSrs();
}
function srsAdd(w,m){if(!SRS.some(x=>x.w===w)){SRS.push({w,m,box:0,due:0});saveSrs()}}
const srsDue=()=>SRS.filter(x=>x.due<=Date.now());
function renderStats(){
  const st=$("#stats");if(!st||!me)return;
  const alive=PROG.last===dayStr()||PROG.last===dayStr(-1)?PROG.streak:0;
  const dx=PROG.day===dayStr()?PROG.dayXp:0,due=srsDue().length;
  st.innerHTML=`<div class="stats"><span>🔥 ${alive}일 연속</span><span>⭐ Lv.${Math.floor(PROG.xp/100)+1} · ${PROG.xp} XP</span></div><div class="goal"><small>오늘의 목표 ${Math.min(dx,GOAL)}/${GOAL} XP${dx>=GOAL?" ✓":""}</small><div class="bar"><i style="width:${Math.min(100,dx/GOAL*100)}%"></i></div></div>`;
  const r=document.querySelector('.gcard[data-g=review] span');if(r)r.textContent=due?`지금 복습할 단어 ${due}개`:"복습할 단어가 아직 없어요";
}
const guestNote=()=>GUEST?'<p class="gnote">체험 중이에요. 가입하면 대화·친구 대결을 쓸 수 있고, 단어장도 계정에 저장돼요.</p>':"";

/* ---------- 학습 데이터 (스페인어, 한국어) · 수준별 ---------- */
let LV="A1";
/* ---------- 배울 언어(TARGET) · 수준 · 학습 데이터 불러오기 ----------
   데이터 파일: data/{배울언어}_{수준}.json  예) ko_T1.json, en_A1.json, es_A1.json
   (같은 이름에 _b, _c를 붙인 확장 파일 ko_T1_b.json 등은 있으면 함께 불러와요) */
const WORDS={},FILL={},ORDER={},SIT={},KLOADED={},ROMAN={};
const KLEVELS=[["T1","TOPIK 1급","한글과 인사, 숫자, 가족, 음식처럼 가장 기본적인 말"],["T2","TOPIK 2급","일상생활과 간단한 공공시설 이용에 필요한 말"],["T3","TOPIK 3급","일상 대화와 자주 쓰는 사회적 표현"],["T4","TOPIK 4급","공공시설 이용과 사회 전반의 대화"],["T5","TOPIK 5급","전문 분야의 내용을 이해하고 의견 표현"],["T6","TOPIK 6급","고급 수준의 자연스럽고 정확한 의사소통"]];
const LEGACY={ko_T1:["data/topik1.json","data/topik1_b.json","data/topik1_c.json"]};   /* 예전 파일 이름도 계속 인식 */
const isKo=()=>TARGET==="ko";                            /* 한국어를 배우는 중인지 */
const K=()=>TARGET+"_"+LV;                               /* 현재 배울 언어+수준 키 */
const lvName=()=>isKo()?LV.slice(1)+"급":LV;
const EASY=()=>LV==="A1"||LV==="T1"||LV==="T2";         /* 쉬운 수준은 모국어 힌트를 바로 보여줌 */
const rm=w=>ROMAN[w]?` [${ROMAN[w]}]`:"";
const LURL=(t,l)=>["data/"+t+"_"+l+".json","data/"+t+"_"+l+"_b.json","data/"+t+"_"+l+"_c.json"];
async function fetchJ(u){try{const r=await fetch(u);if(!r.ok)throw 0;return await r.json()}catch(e){return null}}
async function getAll(urls){                              /* 첫 파일이 있어야 확장 파일도 찾아봐요 */
  const first=await fetchJ(urls[0]);if(!first)return [];
  const rest=await Promise.all(urls.slice(1).map(fetchJ));
  return [first,...rest.filter(Boolean)];
}
/* 파일 형식 통일:
   {"words":[{"w":"hello","r":"(발음 표기, 선택)","t":{"ko":"안녕","es":"hola"}}],
    "fill":[{"q":"I ___ water.","a":"want","x":["wants","wanted","wanting"],"t":{"ko":"…","es":"…"}}],
    "order":[{"s":"I have a dog.","alt":[],"t":{"ko":"…","es":"…"}}],
    "situation":[{"p":"Hello!","a":"Hi!","x":["오답1","오답2","오답3"],"t":{"ko":"…","es":"…"}}]}
   t 안의 키는 '모국어' 코드예요. 예전 TOPIK 배열 형식도 자동으로 변환해서 읽어요. */
function normalize(d){
  if(d.words&&!Array.isArray(d.words)){
    return{
      words:Object.values(d.words).flat().map(w=>({w:w[0],r:w[1],t:{en:w[2],es:w[3]}})),
      fill:(d.fill||[]).map(f=>({q:f[0],a:f[1],x:f[2],t:{en:f[3],es:f[4]}})),
      order:(d.order||[]).map(o=>({s:o[0],alt:o[3]||[],t:{en:o[1],es:o[2]}})),
      situation:(d.situation||[]).map(x=>({p:x[0],a:x[1],x:x[2],t:{en:x[3],es:x[4]}}))
    };
  }
  return{words:d.words||[],fill:d.fill||[],order:d.order||[],situation:d.situation||[]};
}
function buildBank(ds,N){
  const seen=new Set(),words=[],fill=[],order=[],sit=[];
  ds.map(normalize).forEach(d=>{
    d.words.forEach(x=>{const m=x.t&&x.t[N];if(!m||!x.w||seen.has(x.w))return;seen.add(x.w);if(x.r)ROMAN[x.w]=x.r;words.push([x.w,m])});
    d.fill.forEach(x=>{const m=x.t&&x.t[N];if(m&&x.q&&x.a&&x.x)fill.push([x.q,x.a,x.x,m])});
    d.order.forEach(x=>{const m=x.t&&x.t[N];if(m&&x.s)order.push([x.s,m,x.alt||[]])});
    d.situation.forEach(x=>{const m=x.t&&x.t[N];if(m&&x.p&&x.a&&x.x)sit.push([x.p,x.a,x.x,m])});
  });
  return{words,fill,order,sit};
}
/* data.js에 들어 있는 내장 스페인어 데이터 (모국어가 한국어일 때만, 외부 파일이 없을 때 대신 사용) */
function builtin(lv,tgt){
  if(tgt!=="es"||me.native_lang!=="ko"||!ES_WORDS[lv])return null;
  return{words:ES_WORDS[lv].map(x=>[x[0],x[1]]),fill:(ES_FILL[lv]||[]).slice(),order:(ES_ORDER[lv]||[]).map(o=>[o[0],o[1],[]]),sit:(ES_SIT[lv]||[]).slice()};
}
/* 모든 테이블은 [배울 언어 단어, 내 모국어 뜻] 순서로 통일 (단어=0번, 뜻=1번) */
async function loadLevelData(lv,tgt=TARGET){
  const key=tgt+"_"+lv,ck=key+"_"+me.native_lang;
  if(KLOADED[ck]&&WORDS[key])return true;
  let ds=await getAll(LURL(tgt,lv));
  if(!ds.length&&LEGACY[key])ds=await getAll(LEGACY[key]);
  let bank=ds.length?buildBank(ds,me.native_lang):null;
  if(!bank||!bank.words.length)bank=builtin(lv,tgt);
  if(!bank||!bank.words.length)return false;
  WORDS[key]=bank.words;FILL[key]=bank.fill;ORDER[key]=bank.order;SIT[key]=bank.sit;KLOADED[ck]=true;return true;
}
function pickTarget(user){
  let s=null;try{s=localStorage.getItem(tgtKey())}catch(e){}
  const m=((user&&user.user_metadata)||{}).learn_lang,ok=v=>TLANGS.includes(v)&&v!==me.native_lang;
  return ok(s)?s:ok(m)?m:DEFT(me.native_lang);
}
function renderTargetSel(){
  const s=$("#hlearn");if(!s||!me)return;
  s.innerHTML=TLANGS.map(c=>`<option value="${c}"${c===me.native_lang?" disabled":""}${c===TARGET?" selected":""}>${LANG[c]}</option>`).join("");
}
async function setTrack(){
  let s=null;try{s=localStorage.getItem(lvKey())}catch(e){}
  LV=isKo()?(KLEVELS.some(l=>l[0]===s)?s:"T1"):(s&&LEVELS.some(l=>l[0]===s)?s:"A1");
  loadSrs();renderTargetSel();
  await loadLevelData(LV);
  renderLevels();
}
/* 내 모국어와 같은 언어는 '배울 언어'에서 고를 수 없게 막아요 */
function lockSame(nSel,tSel){
  if(!nSel||!tSel)return;
  [...tSel.options].forEach(o=>{o.disabled=o.value===nSel.value});
  if(tSel.value===nSel.value)tSel.value=DEFT(nSel.value);
}
/* 단어장에 담긴 단어는 언어 표시가 없어서, 글자 모양으로 읽을 음성을 추정해요 */
function wlang(w){
  if(/[가-힣]/.test(w))return"ko-KR";
  if(/[áéíóúñü¿¡]/i.test(w))return"es-ES";
  if(TARGET!=="ko")return TL();
  return me.native_lang==="en"?"es-ES":me.native_lang==="es"?"en-US":"es-ES";
}
const SEEN={};
function drawN(list,key,n){const s=SEEN[key]||(SEEN[key]=[]);let f=list.filter(x=>!s.includes(x));if(f.length<n){s.length=0;f=list}const o=shuffle(f).slice(0,n);s.push(...o);return o}

function show(id){document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("on",s.id===id));if(id==="s-home")renderStats()}
function el(html){const d=document.createElement("div");d.innerHTML=html;return d.firstElementChild}
function txt(s){const d=document.createElement("div");d.textContent=s;return d.innerHTML}
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

/* ---------- 로그인 / 가입 ---------- */
function setMode(){
  $("#signup-only").style.display=signup?"block":"none";
  $("#go").textContent=signup?"가입하기":"로그인";
  $("#toggle").textContent=signup?"이미 계정이 있어요":"처음이세요? 가입하기";
  $("#auth-err").textContent="";
}
$("#toggle").onclick=()=>{signup=!signup;setMode()};
$("#go").onclick=async()=>{
  const email=$("#email").value.trim(),password=$("#pw").value,err=$("#auth-err");
  err.textContent="";
  if(!email||password.length<6){err.textContent="이메일과 6자 이상의 비밀번호를 입력해 주세요.";return}
  if(signup&&!$("#name").value.trim()){err.textContent="이름을 입력해 주세요.";return}
  $("#go").disabled=true;
  let r;
  if(signup){
    r=await db.auth.signUp({email,password,options:{data:{display_name:$("#name").value.trim(),native_lang:$("#lang").value,learn_lang:$("#learn").value}}});
    if(!r.error&&!r.data.session){err.textContent="가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.";$("#go").disabled=false;return}
  }else{
    r=await db.auth.signInWithPassword({email,password});
  }
  $("#go").disabled=false;
  if(r.error){err.textContent="실패: "+r.error.message;return}
  await start(r.data.session.user);
};
$("#out1").onclick=async()=>{if(!GUEST)await db.auth.signOut();location.reload()};
$("#guest").onclick=async()=>{
  GUEST=true;me={id:null,display_name:"손님",native_lang:$("#glang").value,guest:true};
  TARGET=$("#gtarget").value;if(TARGET===me.native_lang)TARGET=DEFT(me.native_lang);
  try{localStorage.setItem(tgtKey(),TARGET)}catch(e){}
  $("#hello").textContent="체험 중이에요";setUI(me.native_lang);$("#out1").textContent="가입/로그인";
  $("#go-chat").style.display="none";$("#inv-home").style.display="none";
  initLocal();await loadVoc();await setTrack();show("s-home");
};

async function start(user){
  let {data:p}=await db.from("profiles").select("*").eq("id",user.id).maybeSingle();
  if(!p){
    const m=user.user_metadata||{};
    const ins=await db.from("profiles").insert({id:user.id,display_name:m.display_name||user.email.split("@")[0],native_lang:m.native_lang||"ko"}).select().single();
    if(ins.error){$("#auth-err").textContent="프로필 생성 실패: "+ins.error.message;show("s-auth");return}
    p=ins.data;
    try{const r=localStorage.getItem("ref");if(r){await db.rpc("redeem_invite",{code:r});localStorage.removeItem("ref")}}catch(e){}
  }
  me=p;TARGET=pickTarget(user);initLocal();$("#hello").textContent=me.display_name+"님, 안녕하세요";await loadHearts();await loadVoc();await setTrack();
  await loadFriends();setUI(me.native_lang);show("s-home");listen();
}

/* ---------- 홈 / 게임 ---------- */
const area=$("#area");
const TITLES={match:"단어 짝 맞추기",fill:"빈칸 채우기",order:"문장 순서 배열",duel:"대결 퀴즈",listen:"듣기 퀴즈",review:"오늘의 복습",situation:"상황 대화"};
document.querySelectorAll(".gcard[data-g]").forEach(b=>b.onclick=()=>openGame(b.dataset.g));
$("#gback").onclick=()=>{leaveDuel();show("s-home")};
$("#go-chat").onclick=async()=>{await loadFriends();friendsScreen()};
$("#pback").onclick=()=>show("s-home");
$("#hlearn").onchange=async e=>{
  const v=e.target.value;if(!me||v===me.native_lang||!TLANGS.includes(v)){renderTargetSel();return}
  TARGET=v;try{localStorage.setItem(tgtKey(),v)}catch(x){}
  await setTrack();renderStats();
};
async function openGame(g){
  leaveDuel();$("#game-title").textContent=TITLES[g]+" · "+lvName();area.innerHTML="";show("s-game");
  if(!WORDS[K()]&&!(await loadLevelData(LV))){area.innerHTML='<p class="empty">이 언어·수준의 학습 데이터가 아직 없어요.<br>다른 수준이나 배울 언어를 골라 보세요.</p>';return}
  if(["match","listen","duel"].includes(g)&&WORDS[K()].length<5){area.innerHTML='<p class="empty">이 수준의 문제는 아직 준비 중이에요.<br>다른 게임을 먼저 해 보세요.</p>';return}
  if(g!=="duel"){await loadHearts();if(HP.hearts<=0)return noHearts()}
  ({match:gMatch,fill:gFill,order:gOrder,duel:gDuel,listen:gListen,review:gReview,situation:gSituation})[g]();
}
function guard(tbl){
  const tb=(tbl||FILL)[K()];if(tb&&tb.length)return false;
  area.innerHTML='<p class="empty">이 수준의 문제는 아직 준비 중이에요.<br>다른 게임을 먼저 해 보세요.</p>';return true;
}
function finish(score,total,again){
  area.innerHTML=`<div class="result"><h2>완료!</h2><p class="sub">${txt(score)}</p><button class="btn" id="again">다시 하기</button><button class="btn alt" id="home">홈으로</button>${guestNote()}</div>`;
  $("#again").onclick=again;$("#home").onclick=()=>show("s-home");
}

/* 1) 단어 짝 맞추기 */
function gMatch(){
  const t=0,n=1,set=drawN(WORDS[K()],"w"+K(),5);
  let sel=null,found=0,miss=0;
  area.innerHTML='<p class="sub">같은 뜻끼리 짝을 지어 보세요</p><div class="grid2"><div id="L"></div><div id="R"></div></div><p class="sub" id="stat"></p>';
  const mk=(box,idx,side)=>shuffle(set.map((w,i)=>[w[idx],i])).forEach(([label,i])=>{
    const b=el(`<button class="tile">${txt(label)}${ROMAN[label]?`<br><small>${txt(ROMAN[label])}</small>`:""}</button>`);b.onclick=()=>pick(b,side,i);$(box).appendChild(b);
  });
  mk("#L",t,"L");mk("#R",n,"R");
  function pick(b,side,i){
    if(b.disabled)return;
    if(side==="L")speak(set[i][t],TL());
    if(sel&&sel.side!==side){
      const a=sel.b;
      if(sel.i===i){[a,b].forEach(x=>{x.classList.remove("sel");x.classList.add("ok");x.disabled=true});found++;srsMark(set[i][t],set[i][n],true)}
      else{miss++;[sel.i,i].forEach(j=>srsMark(set[j][t],set[j][n],false));[a,b].forEach(x=>x.classList.add("bad"));setTimeout(()=>[a,b].forEach(x=>x.classList.remove("bad","sel")),450);spend().then(h=>{if(h<=0)noHearts()})}
      sel=null;$("#stat").textContent=`맞춘 짝 ${found}/5 · 실수 ${miss}번`;
      if(found===5)setTimeout(()=>matchDone(set,miss,t,n),400);
    }else{if(sel)sel.b.classList.remove("sel");b.classList.add("sel");sel={b,side,i}}
  }
}

/* 2) 빈칸 채우기 */
function gFill(){
  if(guard())return;
  const qs=drawN(FILL[K()],"f"+K(),5);let k=0,score=0;
  (function q(){
    if(k===qs.length)return finish(`${qs.length}문제 중 ${score}문제 정답`,qs.length,gFill);
    const [s,ans,wr,ko]=qs[k];
    area.innerHTML=`<div class="bar"><i style="width:${k/qs.length*100}%"></i></div><h2 class="q">${txt(s.replace("___","＿＿＿"))}</h2>${EASY()?`<p class="sub">${txt(ko)}</p>`:`<button class="link" id="hint">한국어 힌트 보기</button><p class="sub" id="hintp" hidden>${txt(ko)}</p>`}<div id="o"></div><div class="fb" id="fb"></div>`;
    if($("#hint"))$("#hint").onclick=()=>{$("#hintp").hidden=false;$("#hint").hidden=true};
    shuffle([ans,...wr]).forEach(o=>{
      const b=el(`<button class="tile wide">${txt(o)}</button>`);
      b.onclick=()=>{
        const all=[...document.querySelectorAll("#o .tile")];all.forEach(x=>x.disabled=true);
        const ok=o===ans;if(ok){score++;addXp(10)}b.classList.add(ok?"ok":"bad");if(!ok)spend();
        if(!ok)all.find(x=>x.textContent===ans).classList.add("ok");
        $("#fb").innerHTML=(ok?"정답이에요! ":"아쉬워요. ")+txt(s.replace("___",ans))+' <button class="link" id="spk">🔊 듣기</button>';$("#spk").onclick=()=>speak(s.replace("___",ans),TL());
        const nx=el('<button class="btn">'+(k+1===qs.length?"결과 보기":"다음")+'</button>');nx.onclick=()=>{if(HP.hearts<=0)return noHearts();k++;q()};$("#fb").after(nx);
      };
      $("#o").appendChild(b);
    });
  })();
}

/* 3) 문장 순서 배열 */
function gOrder(){
  if(guard(ORDER))return;
  const qs=drawN(ORDER[K()],"o"+K(),4);let k=0,score=0;
  (function q(){
    if(k===qs.length)return finish(`${qs.length}문제 중 ${score}문제 정답`,qs.length,gOrder);
    const [s,ko,alts]=qs[k];
    area.innerHTML=`<div class="bar"><i style="width:${k/qs.length*100}%"></i></div><h2 class="q">${txt(ko)}</h2><p class="sub">${isKo()?"":"문장 첫 단어는 대문자로 시작해요. "}단어를 눌러 순서를 맞춰 보세요</p><div class="slot" id="ans" aria-label="내 답"></div><div class="pool" id="pool"></div><div class="fb" id="fb"></div><button class="btn" id="chk">확인</button>`;
    shuffle(s.split(" ")).forEach(w=>{
      const b=el(`<button class="chip">${txt(w)}</button>`);
      b.onclick=()=>{(b.parentElement.id==="pool"?$("#ans"):$("#pool")).appendChild(b)};
      $("#pool").appendChild(b);
    });
    $("#chk").onclick=()=>{
      const mine=[...$("#ans").children].map(b=>b.textContent).join(" "),ok=mine===s||(alts||[]).includes(mine);
      document.querySelectorAll(".chip").forEach(x=>x.disabled=true);
      if(ok){score++;addXp(15)}else spend();
      $("#fb").innerHTML=(ok?"정답이에요!":"정답: "+txt(s))+' <button class="link" id="spk">🔊 듣기</button>';$("#spk").onclick=()=>speak(s,TL());
      const c=$("#chk");c.textContent=k+1===qs.length?"결과 보기":"다음";c.onclick=()=>{if(HP.hearts<=0)return noHearts();k++;q()};
    };
  })();
}

function gSituation(){
  if(guard(SIT))return;
  const qs=drawN(SIT[K()],"s"+K(),3);let k=0,score=0;
  (function q(){
    if(k===qs.length)return finish(`${qs.length}문제 중 ${score}문제 정답`,qs.length,gSituation);
    const [p,ans,wr,ko]=qs[k];
    area.innerHTML=`<div class="bar"><i style="width:${k/qs.length*100}%"></i></div><h2 class="q">💬 ${txt(p)}</h2><button class="link" id="dsp">🔊 듣기</button>${EASY()?`<p class="sub">${txt(ko)}</p>`:`<button class="link" id="hint">한국어 힌트 보기</button><p class="sub" id="hintp" hidden>${txt(ko)}</p>`}<p class="sub">알맞은 대답을 골라 보세요</p><div id="o"></div><div class="fb" id="fb"></div>`;
    $("#dsp").onclick=()=>speak(p,TL());setTimeout(()=>speak(p,TL()),250);
    if($("#hint"))$("#hint").onclick=()=>{$("#hintp").hidden=false;$("#hint").hidden=true};
    shuffle([ans,...wr]).forEach(o=>{
      const b=el(`<button class="tile wide">${txt(o)}</button>`);
      b.onclick=()=>{
        const all=[...document.querySelectorAll("#o .tile")];all.forEach(x=>x.disabled=true);
        const ok=o===ans;if(ok){score++;addXp(15)}else spend();
        b.classList.add(ok?"ok":"bad");if(!ok)all.find(x=>x.textContent===ans).classList.add("ok");
        $("#fb").innerHTML=(ok?"좋아요! ":"아쉬워요. ")+`<span class="sub">${txt(ko)}</span>`;
        const nx=el('<button class="btn">'+(k+1===qs.length?"결과 보기":"다음")+'</button>');nx.onclick=()=>{if(HP.hearts<=0)return noHearts();k++;q()};$("#fb").after(nx);
      };
      $("#o").appendChild(b);
    });
  })();
}

/* 4) 듣기 퀴즈 — 소리만 듣고 단어를 고르는 게임 (한국어 없이 진행) */
function gListen(){
  if(!window.speechSynthesis){area.innerHTML='<p class="empty">이 브라우저는 음성 읽기를 지원하지 않아요.</p>';return}
  const t=0,n=1,pool=WORDS[K()],qs=drawN(pool,"l"+K(),6);let k=0,score=0;
  (function q(){
    if(k===qs.length)return finish(`${qs.length}문제 중 ${score}문제 정답`,qs.length,gListen);
    const w=qs[k],opts=shuffle([w[t],...shuffle(pool.filter(x=>x!==w)).slice(0,3).map(x=>x[t])]);
    area.innerHTML=`<div class="bar"><i style="width:${k/qs.length*100}%"></i></div><h2 class="q">🔊 잘 들어 보세요</h2><p class="sub">들은 단어를 골라 보세요</p><button class="btn alt" id="play" style="margin:0 0 14px">다시 듣기</button><div id="o"></div><div class="fb" id="fb"></div>`;
    const play=()=>speak(w[t],TL());$("#play").onclick=play;setTimeout(play,250);
    opts.forEach(o=>{
      const b=el(`<button class="tile wide">${txt(o)}</button>`);
      b.onclick=()=>{
        const all=[...document.querySelectorAll("#o .tile")];all.forEach(x=>x.disabled=true);
        const ok=o===w[t];if(ok){score++;addXp(10)}else spend();srsMark(w[t],w[n],ok);
        b.classList.add(ok?"ok":"bad");if(!ok)all.find(x=>x.textContent===w[t]).classList.add("ok");
        $("#fb").innerHTML=(ok?"정답이에요! ":"아쉬워요. ")+`<b>${txt(w[t])}</b>${txt(rm(w[t]))} · ${txt(w[n])}`;
        const nx=el('<button class="btn">'+(k+1===qs.length?"결과 보기":"다음")+'</button>');nx.onclick=()=>{if(HP.hearts<=0)return noHearts();k++;q()};$("#fb").after(nx);
      };
      $("#o").appendChild(b);
    });
  })();
}

/* 5) 오늘의 복습 — 틀렸거나 단어장에 담은 단어가 복습 시기에 맞춰 돌아와요 */
function gReview(){
  const due=shuffle(srsDue()).slice(0,6);
  if(!due.length){
    area.innerHTML='<div class="result"><h2>복습할 단어가 없어요</h2><p class="sub">게임에서 틀린 단어나 단어장에 담은 단어가<br>복습 시기에 맞춰 여기로 돌아와요.</p><button class="btn" id="gm">단어 짝 맞추기 하러 가기</button><button class="btn alt" id="home">홈으로</button></div>';
    $("#gm").onclick=()=>openGame("match");$("#home").onclick=()=>show("s-home");return;
  }
  const n=1,ALL=Object.entries(WORDS).filter(([key])=>key.startsWith(TARGET+"_")).flatMap(e=>e[1]);let k=0,score=0;
  (function q(){
    if(k===due.length)return finish(`${due.length}문제 중 ${score}문제 정답`,due.length,gReview);
    const it=due[k],opts=shuffle([it.m,...shuffle([...new Set(ALL.map(x=>x[n]))].filter(m=>m!==it.m)).slice(0,3)]);
    area.innerHTML=`<div class="bar"><i style="width:${k/due.length*100}%"></i></div><h2 class="q">${txt(it.w)}</h2><p class="sub">${txt(rm(it.w).trim())} 알맞은 뜻을 골라 주세요</p><button class="link" id="dsp">🔊 듣기</button><div id="o"></div><div class="fb" id="fb"></div>`;
    $("#dsp").onclick=()=>speak(it.w,TL());
    opts.forEach(o=>{
      const b=el(`<button class="tile wide">${txt(o)}</button>`);
      b.onclick=()=>{
        const all=[...document.querySelectorAll("#o .tile")];all.forEach(x=>x.disabled=true);
        const ok=o===it.m;if(ok){score++;addXp(10)}else spend();srsMark(it.w,it.m,ok);
        b.classList.add(ok?"ok":"bad");if(!ok)all.find(x=>x.textContent===it.m).classList.add("ok");
        $("#fb").textContent=ok?"정답이에요! 다음 복습은 더 늦게 나와요.":"괜찮아요. 곧 다시 나올 거예요.";
        const nx=el('<button class="btn">'+(k+1===due.length?"결과 보기":"다음")+'</button>');nx.onclick=()=>{if(HP.hearts<=0)return noHearts();k++;q()};$("#fb").after(nx);
      };
      $("#o").appendChild(b);
    });
  })();
}

/* ---------- 발음 듣기 (브라우저 내장 음성, 무료) ---------- */
function speak(text,lang){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=lang;u.rate=.9;speechSynthesis.speak(u)}catch(e){}}
const TL=()=>LTTS[TARGET]||"en-US";

/* ---------- 내 단어장 ---------- */
let VOC=[];
function vocCount(){$("#go-vocab").textContent=`내 단어장 (${VOC.length})`}
function gvSave(){try{localStorage.setItem("gvoc",JSON.stringify(VOC))}catch(e){}}
async function loadVoc(){
  if(GUEST){try{VOC=JSON.parse(localStorage.getItem("gvoc")||"[]")}catch(e){VOC=[]}return vocCount()}
  try{const {data}=await db.from("saved_words").select("*").order("created_at",{ascending:false});VOC=data||[]}catch(e){}vocCount()}
async function saveWord(word,meaning){
  if(VOC.some(v=>v.word===word))return true;
  if(GUEST){VOC.unshift({id:"g"+Date.now()+Math.random(),word,meaning});gvSave();vocCount();srsAdd(word,meaning);return true}
  const {data,error}=await db.from("saved_words").insert({user_id:me.id,word,meaning}).select().single();
  if(error)return false;VOC.unshift(data);vocCount();srsAdd(word,meaning);return true;
}
function matchDone(set,miss,t,n){
  addXp(Math.max(10,25-miss*5));
  area.innerHTML=`<div class="result" style="margin-top:20px"><h2>완료!</h2><p class="sub">실수 ${miss}번 · 외우고 싶은 단어는 단어장에 담아 보세요</p></div><div id="wl"></div><button class="btn" id="again">다시 하기</button><button class="btn alt" id="home">홈으로</button>${guestNote()}`;
  set.forEach(w=>{
    const saved=VOC.some(v=>v.word===w[t]);
    const r=el(`<div class="vrow"><span><b>${txt(w[t])}</b>${txt(rm(w[t]))} · ${txt(w[n])}</span><button class="link">${saved?"담김 ✓":"단어장에 담기"}</button></div>`);
    const b=r.querySelector("button");b.disabled=saved;
    b.onclick=async()=>{b.disabled=true;b.textContent=(await saveWord(w[t],w[n]))?"담김 ✓":"저장 실패"};
    $("#wl").appendChild(r);
  });
  $("#again").onclick=gMatch;$("#home").onclick=()=>show("s-home");
}
function vocScreen(){
  show("s-vocab");const box=$("#vocab");
  if(!VOC.length){box.innerHTML='<p class="empty">아직 담은 단어가 없어요.<br>단어 짝 맞추기를 마치면 단어장에 담을 수 있어요.</p>';return}
  box.innerHTML='<button class="btn" id="vrev" style="margin:0 0 14px">카드로 복습하기</button><div id="vl"></div>';
  $("#vrev").onclick=vocReview;
  VOC.forEach(v=>{
    const r=el(`<div class="vrow"><span><b>${txt(v.word)}</b> · ${txt(v.meaning)}</span><span><button class="link" data-a="s">🔊</button><button class="link" data-a="d">삭제</button></span></div>`);
    r.querySelector('[data-a="s"]').onclick=()=>speak(v.word,wlang(v.word));
    r.querySelector('[data-a="d"]').onclick=async()=>{
      const error=GUEST?null:(await db.from("saved_words").delete().eq("id",v.id)).error;
      if(!error){VOC=VOC.filter(x=>x.id!==v.id);if(GUEST)gvSave();SRS=SRS.filter(x=>x.w!==v.word);saveSrs();vocCount();vocScreen()}};
    $("#vl").appendChild(r);
  });
}
function vocReview(){
  const cards=shuffle(VOC);let k=0,flip=false;
  (function r(){
    if(k>=cards.length){$("#vocab").innerHTML='<div class="result"><h2>복습 끝!</h2><button class="btn" id="vb">단어장으로</button></div>';$("#vb").onclick=vocScreen;return}
    const c=cards[k];
    $("#vocab").innerHTML=`<div class="bar"><i style="width:${k/cards.length*100}%"></i></div><button class="vcard ${flip?"back":""}" id="vc">${txt(flip?c.meaning:c.word)}<small>${flip?c.word:"눌러서 뜻 보기"}</small></button><button class="link" id="vs">🔊 듣기</button><div style="display:flex;gap:10px"><button class="btn alt" id="va">다시 볼래요</button><button class="btn" id="vk">알아요</button></div>`;
    $("#vc").onclick=()=>{flip=!flip;r()};$("#vs").onclick=()=>speak(c.word,wlang(c.word));
    $("#va").onclick=()=>{cards.push(c);srsMark(c.word,c.meaning,false);k++;flip=false;r()};$("#vk").onclick=()=>{srsMark(c.word,c.meaning,true);addXp(3);k++;flip=false;r()};
  })();
}
$("#go-vocab").onclick=()=>{loadVoc().then(vocScreen)};
$("#vback").onclick=()=>show("s-home");

/* ---------- 하트 (최대 7개, 3시간마다 +1, 친구 초대 +2) ---------- */
try{const r=new URLSearchParams(location.search).get("ref");if(r)localStorage.setItem("ref",r)}catch(e){}
let HP={hearts:7,end:null};
const fmt=t=>`${Math.floor(t/3600)}:${String(Math.floor(t%3600/60)).padStart(2,"0")}:${String(t%60).padStart(2,"0")}`;
function setHP(d){if(!d)return;HP={hearts:d.hearts,end:d.next_seconds==null?null:Date.now()+d.next_seconds*1000};drawHP()}
function drawHP(){
  const t=HP.end?Math.max(0,Math.round((HP.end-Date.now())/1000)):null;
  document.querySelectorAll(".hp").forEach(e=>e.textContent=GUEST?"체험 모드 · 하트 없이 즐겨요":`❤️ ${HP.hearts}/7`+(t!=null?` · ${fmt(t)} 후 +1`:""));
  if(t===0&&HP.hearts<7){HP.end=null;loadHearts()}
}
setInterval(drawHP,1000);
async function loadHearts(){if(GUEST){drawHP();return}try{const {data}=await db.rpc("refresh_hearts");setHP(data)}catch(e){}}
async function spend(){if(GUEST)return 7;try{const {data}=await db.rpc("spend_heart");setHP(data);return data?data.hearts:HP.hearts}catch(e){return HP.hearts}}
function noHearts(){
  area.innerHTML='<div class="result"><h2>하트가 모두 떨어졌어요</h2><p class="sub">3시간마다 하트가 1개씩 충전돼요.<br>친구를 초대하면 하트 2개를 바로 받아요.</p><p class="hp"></p><button class="btn" id="inv">친구 초대하고 하트 받기</button><button class="btn alt" id="home">홈으로</button></div>';
  $("#inv").onclick=invite;$("#home").onclick=()=>show("s-home");drawHP();
}
async function invite(){
  if(!me||!me.invite_code){alert("초대 기능은 서버 설정을 마친 뒤에 쓸 수 있어요.");return}
  const url=location.origin+location.pathname+"?ref="+me.invite_code;
  try{
    if(navigator.share){await navigator.share({title:"idiomaster",text:"idiomaster에서 같이 스페인어·한국어 배워요!",url});return}
    await navigator.clipboard.writeText(url);alert("초대 링크를 복사했어요. 친구에게 보내 주세요!\n"+url);
  }catch(e){prompt("이 링크를 복사해 친구에게 보내 주세요",url)}
}
$("#inv-home").onclick=invite;

/* ---------- 수준 선택 ---------- */
function renderLevels(){
  const ks=isKo();
  const L=ks?KLEVELS.map(l=>({k:l[0],btn:l[0].slice(1)+"급",name:l[1],desc:l[2],ok:true})):LEVELS.map(l=>({k:l[0],btn:l[0],name:l[0]+" · "+l[1],desc:l[3],age:l[2],ok:true}));
  $("#lv").innerHTML=L.map(l=>`<button class="lvb ${l.k===LV?"on":""}" data-l="${l.k}" ${l.ok?"":"disabled"}>${l.btn}</button>`).join("");
  const c=L.find(x=>x.k===LV)||L[0];
  $("#lvinfo").innerHTML=`<b>${c.name}</b>`+(c.age?`<br>원어민 기준 비유: <b>${c.age}</b>`:"")+`<br><small>${c.desc}</small>`;
  const an=$("#agenote");if(an)an.style.display=ks?"none":"";
  document.querySelectorAll(".lvb").forEach(b=>b.onclick=async()=>{
    if(b.disabled)return;LV=b.dataset.l;try{localStorage.setItem(lvKey(),LV)}catch(e){}
    renderLevels();await loadLevelData(LV);
  });
}

/* 4) 2인 실시간 대결 퀴즈 (Supabase Realtime) */
let duelCh=null;
let botTok=0,botTimer=null;
function leaveDuel(){botTok++;clearTimeout(botTimer);if(duelCh){db.removeChannel(duelCh);duelCh=null}}
/* 봇과 연습 대결 — 혼자서도 바로 시작 (문제당 8초) */
function duelBot(){
  leaveDuel();const tok=botTok;
  const t=0,n=1,pool=WORDS[K()],total=5,secs=8;
  const acc={A1:.85,A2:.8,B1:.7,B2:.65,C1:.6,C2:.55}[LV]||.7;
  const qs=drawN(pool,"b"+K(),total);let k=0,score=0,bot=0;
  area.innerHTML='<h2>봇과 연습 대결</h2><p class="sub" id="st"></p><div id="stage"></div>';
  const board=()=>`<div class="score"><span>나 ${score}점</span><span>🤖 봇 ${bot}점</span></div>`;
  (function q(){
    if(tok!==botTok)return;
    if(k===total){
      const msg=score>bot?"내가 이겼어요! 🎉":score<bot?"아쉽게 졌어요":"무승부예요";
      $("#st").textContent="";
      $("#stage").innerHTML=`<div class="result"><h2>${msg}</h2><p class="sub">나 ${score}점 · 봇 ${bot}점</p><button class="btn" id="again">다시 대결하기</button><button class="btn alt" id="home">홈으로</button>${guestNote()}</div>`;
      $("#again").onclick=duelBot;$("#home").onclick=()=>{leaveDuel();show("s-home")};return;
    }
    const w=qs[k],opts=shuffle([w[n],...shuffle(pool.filter(x=>x!==w)).slice(0,3).map(x=>x[n])]);
    $("#st").textContent=`문제 ${k+1}/${total} · 수준 ${LV}`;
    $("#stage").innerHTML=board()+`<div class="timer"><i id="tm" style="transition:width ${secs}s linear"></i></div><h2 class="q">${txt(w[t])}</h2><p class="sub">${txt(rm(w[t]).trim())} 알맞은 뜻을 골라 주세요</p><button class="link" id="dsp">🔊 듣기</button><div id="o"></div>`;
    $("#dsp").onclick=()=>speak(w[t],TL());
    const tm=$("#tm");setTimeout(()=>{if(tm)tm.style.width="0%"},30);
    let done=false;
    const answer=(o,b)=>{
      if(done||tok!==botTok)return;done=true;clearTimeout(botTimer);
      const all=[...document.querySelectorAll("#o .tile")];all.forEach(x=>x.disabled=true);
      const ok=o===w[n];if(ok){score+=10;addXp(10)}
      if(b)b.classList.add(ok?"ok":"bad");
      if(!ok)all.find(x=>x.textContent===w[n]).classList.add("ok");
      srsMark(w[t],w[n],ok);if(Math.random()<acc)bot+=10;
      const e=$(".score");if(e)e.outerHTML=board();
      k++;botTimer=setTimeout(q,900);
    };
    opts.forEach(o=>{const b=el(`<button class="tile wide">${txt(o)}</button>`);b.onclick=()=>answer(o,b);$("#o").appendChild(b)});
    botTimer=setTimeout(()=>answer(null,null),secs*1000);
  })();
}
async function gDuel(){
  leaveDuel();
  area.innerHTML='<button class="person" id="bot"><span class="av">🤖</span><span>봇과 연습 대결<small>혼자서 바로 시작해요</small></span></button><p class="sub" id="dsub"></p><div id="dp"></div>';
  $("#bot").onclick=duelBot;
  if(GUEST){$("#dsub").textContent="친구와 실시간 대결은 가입 후에 쓸 수 있어요.";return}
  $("#dsub").textContent="또는 함께 대결할 친구를 골라 주세요. 상대도 이 화면에서 나를 골라야 시작돼요. (대화창의 게임 제안으로도 초대할 수 있어요)";
  await loadFriends();
  if(!FR.friends.length){$("#dp").innerHTML='<p class="empty">아직 친구가 없어요.<br>먼저 친구를 추가해 주세요.</p>';return}
  FR.friends.forEach(({u})=>{const b=el(`<button class="person"><span class="av">${txt(u.display_name.slice(0,1))}</span><span><b translate="no">${txt(u.display_name)}</b></span></button>`);b.onclick=()=>duelRoom(u,LV);$("#dp").appendChild(b)});
}
function duelRoom(u,roomLvl=LV){
  leaveDuel();
  const ch=duelCh=db.channel("duel-"+[me.id,u.id].sort().join("_"),{config:{broadcast:{self:false},presence:{key:me.id}}});
  const host=me.id<u.id,total=5;
  let started=false,score=0,opp=0,oppDone=false,myDone=false;
  area.innerHTML=`<h2>${txt(u.display_name)}님과 대결</h2><p class="sub" id="st">상대가 들어오길 기다리는 중…</p><div id="stage"></div>`;
  const board=()=>`<div class="score"><span>나 ${score}점</span><span>${txt(u.display_name)} ${opp}점</span></div>`;
  const upd=()=>{const e=$(".score");if(e)e.outerHTML=board()};
  ch.on("presence",{event:"sync"},()=>{
    if(started)return;
    const n=Object.keys(ch.presenceState()).length;
    if(n<2){$("#st").textContent="상대가 들어오길 기다리는 중…";$("#stage").innerHTML="";return}
    if(host){
      $("#st").textContent="상대가 들어왔어요!";
      $("#stage").innerHTML='<button class="btn" id="st-go">대결 시작</button>';
      $("#st-go").onclick=async()=>{const rl=LV,key=TARGET+"_"+rl;if(!(await loadLevelData(rl))||WORDS[key].length<4){$("#st").textContent="이 수준의 문제는 아직 준비 중이에요.";return}const p={tgt:TARGET,lvl:rl,ws:shuffle(WORDS[key].map(x=>x[0])).slice(0,total)};ch.send({type:"broadcast",event:"start",payload:p});begin(p)};
    }else $("#st").textContent="상대가 들어왔어요. 시작을 기다리는 중…";
  })
  .on("broadcast",{event:"start"},({payload})=>begin(payload))
  .on("broadcast",{event:"score"},({payload})=>{opp=payload.score;oppDone=payload.done;if(started)upd();if(myDone&&oppDone)result()})
  .subscribe(s=>{if(s==="SUBSCRIBED")ch.track({name:me.display_name})});
  async function begin({tgt,lvl,ws}){
    if(started)return;started=true;score=0;let k=0;
    const T=tgt||TARGET,okData=T!==me.native_lang&&await loadLevelData(lvl,T),pool=okData?WORDS[T+"_"+lvl]:null;
    const qs=pool?(ws||[]).map(x=>pool.find(p=>p[0]===x)).filter(Boolean):[];
    if(!qs.length){myDone=true;$("#st").textContent="";$("#stage").innerHTML=board()+'<p class="empty">'+(T===me.native_lang?"상대가 고른 언어가 내 모국어라서 이 대결에는 참여할 수 없어요.":"이 수준의 문제는 아직 준비 중이에요.")+'</p>';ch.send({type:"broadcast",event:"score",payload:{score:0,done:true}});return}
    const tl=LTTS[T];
    (function q(){
      if(k===qs.length){myDone=true;$("#st").textContent="";if(oppDone)return result();$("#stage").innerHTML=board()+'<p class="empty">상대가 끝낼 때까지 기다리는 중…</p>';return}
      const w=qs[k];
      const opts=shuffle([w[1],...shuffle(pool.filter(x=>x!==w)).slice(0,3).map(x=>x[1])]);
      $("#st").textContent=`문제 ${k+1}/${qs.length} · 수준 ${lvl}`;
      $("#stage").innerHTML=board()+`<h2 class="q">${txt(w[0])}</h2><p class="sub">${txt(rm(w[0]).trim())} 알맞은 뜻을 골라 주세요</p><button class="link" id="dsp">🔊 듣기</button><div id="o"></div>`;$("#dsp").onclick=()=>speak(w[0],tl);
      opts.forEach(o=>{
        const b=el(`<button class="tile wide">${txt(o)}</button>`);
        b.onclick=()=>{
          const all=[...document.querySelectorAll("#o .tile")];all.forEach(x=>x.disabled=true);
          const ok=o===w[1];if(ok)score+=10;b.classList.add(ok?"ok":"bad");
          if(!ok)all.find(x=>x.textContent===w[1]).classList.add("ok");
          k++;ch.send({type:"broadcast",event:"score",payload:{score,done:k===qs.length}});
          upd();setTimeout(q,900);
        };
        $("#o").appendChild(b);
      });
    })();
  }
  function result(){
    const msg=score>opp?"내가 이겼어요! 🎉":score<opp?"아쉽게 졌어요":"무승부예요";
    addXp(score);$("#st").textContent="";
    $("#stage").innerHTML=`<div class="result"><h2>${msg}</h2><p class="sub">나 ${score}점 · ${txt(u.display_name)} ${opp}점</p><button class="btn" id="again">다른 상대와 하기</button><button class="btn alt" id="home">홈으로</button></div>`;
    $("#again").onclick=gDuel;$("#home").onclick=()=>{leaveDuel();show("s-home")};
  }
}

/* ---------- 친구 (수락한 친구하고만 대화) ---------- */
let FR={friends:[],incoming:[],outgoing:[]};
async function loadFriends(){
  if(GUEST||!me||!me.id)return;
  try{
    const {data:f}=await db.from("friendships").select("*");
    const rows=f||[],other=x=>x.requester_id===me.id?x.addressee_id:x.requester_id;
    const ids=[...new Set(rows.map(other))];
    let ps=[];if(ids.length){const r=await db.from("profiles").select("*").in("id",ids);ps=r.data||[]}
    const P=Object.fromEntries(ps.map(p=>[p.id,p]));
    FR={friends:[],incoming:[],outgoing:[]};
    rows.forEach(x=>{const u=P[other(x)];if(!u)return;
      if(x.status==="accepted")FR.friends.push({fid:x.id,u});
      else if(x.addressee_id===me.id)FR.incoming.push({fid:x.id,u});
      else FR.outgoing.push({fid:x.id,u})});
  }catch(e){}
  const n=FR.incoming.length;
  $("#go-chat").textContent=n?`친구와 메시지 (받은 요청 ${n})`:"친구와 메시지 (번역 대화)";
}
async function friendsRefresh(msg){await loadFriends();friendsScreen();if(msg)$("#fmsg").textContent=msg}
function friendsScreen(){
  show("s-people");const box=$("#people");box.innerHTML="";
  box.appendChild(el(`<div class="lvinfo"><b>내 친구 코드</b><br><span style="font-size:22px;letter-spacing:2px" translate="no">${txt(me.invite_code||"-")}</span><br><button class="link" id="cp">링크 복사·공유</button></div>`));
  box.appendChild(el('<div style="display:flex;gap:8px;margin:12px 0 4px"><input id="fcode" placeholder="친구 코드 입력" aria-label="친구 코드 입력" autocomplete="off"><button class="btn" id="fadd" style="width:auto;margin:0;padding:0 16px">요청</button></div>'));
  box.appendChild(el('<p class="hp" id="fmsg" role="status"></p>'));
  const sect=t=>box.appendChild(el(`<p class="sect">${t}</p>`));
  if(FR.incoming.length){
    sect("받은 친구 요청");
    FR.incoming.forEach(({fid,u})=>{
      const r=el(`<div class="vrow"><b translate="no">${txt(u.display_name)}</b><span><button class="link" data-a="y">수락</button><button class="link" data-a="n">거절</button></span></div>`);
      r.querySelector('[data-a="y"]').onclick=async()=>{await db.rpc("accept_friend",{fid});friendsRefresh()};
      r.querySelector('[data-a="n"]').onclick=async()=>{await db.from("friendships").delete().eq("id",fid);friendsRefresh()};
      box.appendChild(r);
    });
  }
  sect("내 친구");
  if(!FR.friends.length)box.appendChild(el('<p class="empty" style="margin-top:12px">아직 친구가 없어요.<br>친구 코드를 입력하거나 내 코드를 공유해 보세요.</p>'));
  FR.friends.forEach(({fid,u})=>{
    const r=el(`<div class="fr"><button class="person"><span class="av">${txt(u.display_name.slice(0,1))}</span><span><b translate="no">${txt(u.display_name)}</b><small>모국어: ${LANG[u.native_lang]||u.native_lang}</small></span></button><button class="link" data-a="x">끊기</button></div>`);
    r.querySelector(".person").onclick=()=>openChat(u);
    r.querySelector('[data-a="x"]').onclick=async()=>{if(!confirm("친구를 끊을까요? 대화 기록은 남지만 새 메시지는 보낼 수 없어요."))return;await db.from("friendships").delete().eq("id",fid);friendsRefresh()};
    box.appendChild(r);
  });
  if(FR.outgoing.length){
    sect("보낸 요청 (대기 중)");
    FR.outgoing.forEach(({fid,u})=>{
      const r=el(`<div class="vrow"><b translate="no">${txt(u.display_name)}</b><button class="link">취소</button></div>`);
      r.querySelector("button").onclick=async()=>{await db.from("friendships").delete().eq("id",fid);friendsRefresh()};
      box.appendChild(r);
    });
  }
  $("#cp").onclick=invite;
  $("#fadd").onclick=async()=>{
    const c=$("#fcode").value.trim();if(!c)return;
    const {data,error}=await db.rpc("send_friend_request",{code:c});
    const M={not_found:"그 코드를 가진 사용자를 찾지 못했어요.",self:"내 코드예요.",already_friends:"이미 친구예요.",already_sent:"이미 요청을 보냈어요."};
    const msg=error||!data?"요청에 실패했어요. 서버 설정(SQL)이 끝났는지 확인해 주세요.":data.ok?(data.accepted?"서로 요청해서 바로 친구가 됐어요!":"친구 요청을 보냈어요."):(M[data.error]||"요청에 실패했어요. 서버 설정(SQL)이 끝났는지 확인해 주세요.");
    friendsRefresh(msg);
  };
}

/* ---------- 채팅 ---------- */
function bubble(m){
  const mine=m.sender_id===me.id;
  if(m.kind==="game_invite"){
    const fresh=Date.now()-new Date(m.created_at)<10*60*1000;
    const d=el(`<div class="msg ${mine?"out":"in"}">🎮 대결 퀴즈 · 수준 ${txt(m.original_text)}<span class="orig">${fresh?(mine?"상대의 참여를 기다리고 있어요":"지금 참여할 수 있어요"):"제안이 만료됐어요"}</span></div>`);
    if(!mine&&fresh){const b=el('<button class="link">참여하기</button>');b.onclick=()=>joinDuel(m.original_text);d.appendChild(b)}
    return d;
  }
  const main=mine?m.original_text:(m.translated_text||m.original_text);
  const sub=mine?m.translated_text:(m.translated_text?m.original_text:null);
  return el(`<div class="msg ${mine?"out":"in"}" translate="no">${txt(main)}${sub?`<span class="orig">${txt(sub)}</span>`:""}</div>`);
}
function add(m){const box=$("#msgs");box.appendChild(bubble(m));box.scrollTop=box.scrollHeight}
async function openChat(u){
  partner=u;$("#chat-title").textContent=u.display_name;$("#msgs").innerHTML="";show("s-chat");
  const {data}=await db.from("messages").select("*")
    .or(`and(sender_id.eq.${me.id},receiver_id.eq.${u.id}),and(sender_id.eq.${u.id},receiver_id.eq.${me.id})`)
    .order("created_at");
  (data||[]).forEach(add);
  if(!(data||[]).length)$("#msgs").innerHTML='<p class="empty" id="none">첫 메시지를 보내 보세요.</p>';
}
$("#back").onclick=()=>{partner=null;friendsScreen()};
async function send(){
  const v=$("#inp").value.trim();if(!v||!partner)return;
  $("#inp").value="";
  const {data,error}=await db.from("messages").insert({sender_id:me.id,receiver_id:partner.id,original_text:v,source_lang:me.native_lang}).select().single();
  if(error){alert("보내기 실패: "+error.message);return}
  $("#none")?.remove();add(data);
}
$("#send").onclick=send;
$("#inp").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing)send()});
async function proposeGame(){
  if(!partner)return;
  const {data,error}=await db.from("messages").insert({sender_id:me.id,receiver_id:partner.id,original_text:LV,source_lang:me.native_lang,kind:"game_invite"}).select().single();
  if(error){alert("제안을 보내지 못했어요: "+error.message);return}
  $("#none")?.remove();add(data);enterDuel(partner,LV);
}
function enterDuel(u,lvl){$("#game-title").textContent=TITLES.duel+" · "+lvName();area.innerHTML="";show("s-game");duelRoom(u,lvl)}
function joinDuel(lvl){if(partner)enterDuel(partner,lvl)}
$("#chat-game").onclick=proposeGame;
function toast(u,m){
  document.querySelectorAll(".toast").forEach(x=>x.remove());
  const b=el(`<button class="toast"><b translate="no">${txt(u.display_name)}</b> ${m.kind==="game_invite"?"· 🎮 게임을 제안했어요":"· 새 메시지가 왔어요"}</button>`);
  b.onclick=()=>{b.remove();openChat(u)};document.body.appendChild(b);setTimeout(()=>b.remove(),6000);
}
function listen(){
  if(channel)db.removeChannel(channel);
  channel=db.channel("incoming").on("postgres_changes",{event:"INSERT",schema:"public",table:"messages",filter:`receiver_id=eq.${me.id}`},
    payload=>{const m=payload.new;
      if(partner&&m.sender_id===partner.id&&$("#s-chat").classList.contains("on")){$("#none")?.remove();add(m);return}
      const f=FR.friends.find(x=>x.u.id===m.sender_id);if(f)toast(f.u,m)}).subscribe();
}

/* ---------- 화면 언어: 모국어에 맞춰 한국어 / English / Español ---------- */
/*I18N-START*/
let UI="ko";try{UI=localStorage.getItem("ui")||"ko"}catch(e){}
const TRL=[
["대화로 이해하고, 배움으로 연결되다","Understand through conversation, connect through learning","Entiende conversando, aprende conectando"],
["이름","Name","Nombre"],["내 모국어","My native language","Mi lengua materna"],["이메일","Email","Correo electrónico"],
["비밀번호 (6자 이상)","Password (6+ characters)","Contraseña (mín. 6 caracteres)"],
["로그인","Log in","Iniciar sesión"],["가입하기","Sign up","Registrarse"],
["처음이세요? 가입하기","New here? Sign up","¿Eres nuevo? Regístrate"],
["이미 계정이 있어요","I already have an account","Ya tengo una cuenta"],
["체험 모드 · 내 모국어","Trial mode · My native language","Modo de prueba · Mi lengua materna"],
["English (한국어 배우기)","English (learn Korean)","English (aprender coreano)"],
["Español (한국어 배우기)","Español (learn Korean)","Español (aprender coreano)"],
["한국어 (스페인어 배우기)","한국어 (learn Spanish)","한국어 (aprender español)"],
["가입 없이 먼저 체험하기","Try it first without signing up","Pruébalo sin registrarte"],
["로그아웃","Log out","Cerrar sesión"],["가입/로그인","Sign up / Log in","Registrarse / Iniciar sesión"],
["체험 중이에요","You're trying the app","Estás en modo de prueba"],["손님","Guest","Invitado"],
["체험 중이에요. 가입하면 대화·친구 대결을 쓸 수 있고, 단어장도 계정에 저장돼요.","You're in trial mode. Sign up to chat and duel friends, and your word list will be saved to your account.","Estás en modo de prueba. Si te registras podrás chatear y retar a amigos, y tu vocabulario se guardará en tu cuenta."],
["이메일과 6자 이상의 비밀번호를 입력해 주세요.","Enter your email and a password of at least 6 characters.","Escribe tu correo y una contraseña de al menos 6 caracteres."],
["이름을 입력해 주세요.","Enter your name.","Escribe tu nombre."],
["가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.","We sent a confirmation email. Click the link, then log in.","Te enviamos un correo de confirmación. Pulsa el enlace y luego inicia sesión."],
["오늘의 학습 게임","Today's games","Juegos de hoy"],
["내 수준을 고르고 게임으로 익혀 보세요","Pick your level and learn by playing","Elige tu nivel y aprende jugando"],
["친구 초대하고 하트 +2","Invite a friend, get ❤️ +2","Invita a un amigo y gana ❤️ +2"],
["나이는 공식 기준이 아니라, 원어민 아이의 말 발달에 빗댄 대략적인 비유예요.","Ages are not an official standard, just a rough comparison with how native children's speech develops.","Las edades no son un criterio oficial, solo una analogía aproximada con el desarrollo del habla de un niño nativo."],
["오늘의 복습","Today's review","Repaso de hoy"],
["복습할 단어가 아직 없어요","No words to review yet","Aún no hay palabras para repasar"],
["단어 짝 맞추기","Match the words","Emparejar palabras"],
["같은 뜻의 단어를 연결해요","Connect words with the same meaning","Une palabras con el mismo significado"],
["듣기 퀴즈","Listening quiz","Quiz de escucha"],
["소리를 듣고 알맞은 단어를 골라요","Listen and pick the right word","Escucha y elige la palabra correcta"],
["상황 대화","Situation dialogue","Diálogo de situación"],
["한마디에 알맞게 대답해요","Reply fittingly to a line","Responde adecuadamente a una frase"],
["빈칸 채우기","Fill in the blank","Completar huecos"],
["문장에 알맞은 표현을 골라요","Pick the right expression for the sentence","Elige la expresión adecuada para la frase"],
["문장 순서 배열","Sentence ordering","Ordenar frases"],
["흩어진 단어로 문장을 완성해요","Build a sentence from scrambled words","Forma la frase con las palabras desordenadas"],
["대결 퀴즈","Quiz duel","Duelo de quiz"],
["봇과 연습하거나, 친구와 실시간으로 겨뤄요","Practice with a bot or compete live with a friend","Practica con un bot o compite en vivo con un amigo"],
["내 단어장","My word list","Mi vocabulario"],
["친구와 메시지 (번역 대화)","Friends & messages (translated chat)","Amigos y mensajes (chat traducido)"],
["친구","Friends","Amigos"],["메시지 입력","Type a message","Escribe un mensaje"],["보내기","Send","Enviar"],
["홈으로","Home","Inicio"],["뒤로","Back","Atrás"],
["🎮 게임 제안","🎮 Propose a game","🎮 Proponer juego"],
["입문","Beginner","Inicial"],["초급","Elementary","Básico"],["중급","Intermediate","Intermedio"],
["중상급","Upper-intermediate","Intermedio alto"],["고급","Advanced","Avanzado"],["최상급","Mastery","Dominio"],
["만 3~5세","ages 3–5","3–5 años"],["만 6~8세","ages 6–8","6–8 años"],["만 9~12세","ages 9–12","9–12 años"],
["만 13~15세","ages 13–15","13–15 años"],["만 16~18세 (고등학생)","ages 16–18 (high school)","16–18 años (bachillerato)"],
["교양 있는 성인 (대졸 원어민)","an educated adult (native, university level)","adulto culto (nativo universitario)"],
["인사, 숫자, 물건 이름처럼 아주 기본적인 말","The very basics: greetings, numbers, object names","Lo más básico: saludos, números y nombres de objetos"],
["가족, 쇼핑, 일상 이야기를 짧게 나누는 수준","Short chats about family, shopping and daily life","Charlas breves sobre familia, compras y vida diaria"],
["경험과 계획을 말하고 의견을 간단히 표현","Talk about experiences and plans, give simple opinions","Hablar de experiencias y planes y dar opiniones sencillas"],
["복잡한 글을 이해하고 자연스럽게 토론","Understand complex texts and debate naturally","Entender textos complejos y debatir con naturalidad"],
["학업·업무에서도 막힘없이 유창하게 표현","Express yourself fluently in study and work","Expresarse con fluidez en estudios y trabajo"],
["거의 모든 말을 미묘한 뉘앙스까지 이해","Understand almost everything, even subtle nuances","Entender casi todo, hasta los matices"],
["원어민 기준 비유:","Native-speaker comparison:","Equivalente nativo:"],
["한글과 인사, 숫자, 가족, 음식처럼 가장 기본적인 말","The very basics: Hangul, greetings, numbers, family, food","Lo más básico: hangul, saludos, números, familia y comida"],
["준비 중","Coming soon","Próximamente"],
["학습 데이터를 불러오지 못했어요.","Couldn't load the study data.","No se pudieron cargar los datos de estudio."],
["인터넷 연결을 확인하고 다시 시도해 주세요.","Check your internet connection and try again.","Revisa tu conexión a internet e inténtalo de nuevo."],
["이 수준의 문제는 아직 준비 중이에요.","Questions for this level are still being prepared.","Las preguntas de este nivel aún están en preparación."],
["다른 게임을 먼저 해 보세요.","Try another game first.","Prueba primero otro juego."],
["완료!","Done!","¡Listo!"],["다시 하기","Play again","Jugar otra vez"],
["같은 뜻끼리 짝을 지어 보세요","Pair up words with the same meaning","Une los pares con el mismo significado"],
["한국어 힌트 보기","Show hint","Ver pista"],["🔊 듣기","🔊 Listen","🔊 Escuchar"],
["결과 보기","See results","Ver resultado"],["다음","Next","Siguiente"],["확인","Check","Comprobar"],["내 답","My answer","Mi respuesta"],
["문장 첫 단어는 대문자로 시작해요. 단어를 눌러 순서를 맞춰 보세요","The first word starts with a capital letter. Tap the words to put them in order","La primera palabra empieza con mayúscula. Toca las palabras para ordenarlas"],
["단어를 눌러 순서를 맞춰 보세요","Tap the words to put them in order","Toca las palabras para ordenarlas"],
["정답이에요!","Correct!","¡Correcto!"],["좋아요!","Nice!","¡Bien!"],["아쉬워요.","Not quite.","Casi."],
["알맞은 대답을 골라 보세요","Pick the right reply","Elige la respuesta adecuada"],
["이 브라우저는 음성 읽기를 지원하지 않아요.","This browser doesn't support speech playback.","Este navegador no admite la lectura en voz alta."],
["🔊 잘 들어 보세요","🔊 Listen carefully","🔊 Escucha con atención"],
["들은 단어를 골라 보세요","Pick the word you heard","Elige la palabra que oíste"],
["다시 듣기","Listen again","Escuchar de nuevo"],
["복습할 단어가 없어요","No words to review","No hay palabras para repasar"],
["게임에서 틀린 단어나 단어장에 담은 단어가","Words you missed in games or saved to your list","Las palabras que fallaste en los juegos o guardaste"],
["복습 시기에 맞춰 여기로 돌아와요.","come back here when it's time to review.","vuelven aquí cuando toca repasarlas."],
["단어 짝 맞추기 하러 가기","Go play Match the words","Ir a Emparejar palabras"],
["정답이에요! 다음 복습은 더 늦게 나와요.","Correct! The next review comes later.","¡Correcto! El próximo repaso llegará más tarde."],
["괜찮아요. 곧 다시 나올 거예요.","It's okay. It will come back soon.","No pasa nada. Volverá pronto."],
["아직 담은 단어가 없어요.","You haven't saved any words yet.","Aún no has guardado palabras."],
["단어 짝 맞추기를 마치면 단어장에 담을 수 있어요.","After Match the words, you can save words here.","Al terminar Emparejar palabras podrás guardarlas aquí."],
["카드로 복습하기","Review with cards","Repasar con tarjetas"],["삭제","Delete","Eliminar"],
["복습 끝!","Review done!","¡Repaso terminado!"],["단어장으로","To my word list","Al vocabulario"],
["눌러서 뜻 보기","Tap to see the meaning","Toca para ver el significado"],
["다시 볼래요","Show again","Repetir"],["알아요","I know it","Ya la sé"],
["담김 ✓","Saved ✓","Guardada ✓"],["단어장에 담기","Save to my list","Guardar en mi vocabulario"],["저장 실패","Couldn't save","No se pudo guardar"],
["체험 모드 · 하트 없이 즐겨요","Trial mode · no hearts needed","Modo de prueba · sin corazones"],
["하트가 모두 떨어졌어요","You're out of hearts","Te quedaste sin corazones"],
["3시간마다 하트가 1개씩 충전돼요.","You get 1 heart back every 3 hours.","Recuperas 1 corazón cada 3 horas."],
["친구를 초대하면 하트 2개를 바로 받아요.","Invite a friend to get 2 hearts right away.","Si invitas a un amigo, ganas 2 corazones al instante."],
["친구 초대하고 하트 받기","Invite a friend, get hearts","Invita y gana corazones"],
["초대 기능은 서버 설정을 마친 뒤에 쓸 수 있어요.","Invites work once the server setup is finished.","La invitación estará disponible cuando termine la configuración del servidor."],
["이 링크를 복사해 친구에게 보내 주세요","Copy this link and send it to your friend","Copia este enlace y envíaselo a tu amigo"],
["봇과 연습 대결","Practice duel with the bot","Duelo de práctica con el bot"],
["혼자서 바로 시작해요","Start right away, solo","Empieza ya, tú solo"],
["친구와 실시간 대결은 가입 후에 쓸 수 있어요.","Live duels with friends need an account.","Los duelos en vivo con amigos requieren una cuenta."],
["또는 함께 대결할 친구를 골라 주세요. 상대도 이 화면에서 나를 골라야 시작돼요. (대화창의 게임 제안으로도 초대할 수 있어요)","Or pick a friend to duel. They must pick you on their screen too. (You can also invite them with Propose a game in the chat.)","O elige a un amigo para el duelo. Él también debe elegirte en su pantalla. (También puedes invitarlo con Proponer juego en el chat.)"],
["아직 친구가 없어요.","You don't have any friends yet.","Aún no tienes amigos."],
["먼저 친구를 추가해 주세요.","Add a friend first.","Primero añade a un amigo."],
["상대가 들어오길 기다리는 중…","Waiting for your opponent to join…","Esperando a que entre tu rival…"],
["상대가 들어왔어요!","Your opponent has joined!","¡Tu rival ya entró!"],["대결 시작","Start duel","Empezar duelo"],
["상대가 들어왔어요. 시작을 기다리는 중…","Your opponent joined. Waiting to start…","Tu rival entró. Esperando el inicio…"],
["상대가 끝낼 때까지 기다리는 중…","Waiting for your opponent to finish…","Esperando a que termine tu rival…"],
["내가 이겼어요! 🎉","I won! 🎉","¡Gané! 🎉"],["아쉽게 졌어요","I lost, so close","Perdí por poco"],["무승부예요","It's a tie","¡Empate!"],
["다른 상대와 하기","Play someone else","Jugar con otro amigo"],["다시 대결하기","Rematch","Revancha"],
["내 친구 코드","My friend code","Mi código de amigo"],["링크 복사·공유","Copy or share link","Copiar o compartir enlace"],
["요청","Request","Enviar"],["받은 친구 요청","Friend requests received","Solicitudes recibidas"],
["수락","Accept","Aceptar"],["거절","Decline","Rechazar"],["내 친구","My friends","Mis amigos"],
["친구 코드를 입력하거나 내 코드를 공유해 보세요.","Enter a friend code or share yours.","Escribe un código de amigo o comparte el tuyo."],
["끊기","Remove","Eliminar"],
["친구를 끊을까요? 대화 기록은 남지만 새 메시지는 보낼 수 없어요.","Remove this friend? The chat history stays, but you can't send new messages.","¿Eliminar a este amigo? El historial se conserva, pero no podrán enviarse mensajes nuevos."],
["보낸 요청 (대기 중)","Requests sent (pending)","Solicitudes enviadas (pendientes)"],["취소","Cancel","Cancelar"],
["친구 코드 입력","Enter friend code","Código de amigo"],
["그 코드를 가진 사용자를 찾지 못했어요.","No one has that code.","No encontramos a nadie con ese código."],
["내 코드예요.","That's your own code.","Ese es tu propio código."],
["이미 친구예요.","You're already friends.","Ya son amigos."],["이미 요청을 보냈어요.","You already sent a request.","Ya enviaste una solicitud."],
["서로 요청해서 바로 친구가 됐어요!","You requested each other, so you're friends now!","¡Se enviaron solicitud mutuamente y ya son amigos!"],
["친구 요청을 보냈어요.","Friend request sent.","Solicitud de amistad enviada."],
["요청에 실패했어요. 서버 설정(SQL)이 끝났는지 확인해 주세요.","Request failed. Check that the server setup (SQL) is finished.","No se pudo enviar. Revisa que la configuración del servidor (SQL) esté lista."],
["첫 메시지를 보내 보세요.","Send the first message.","Envía el primer mensaje."],["참여하기","Join","Unirse"],
["상대의 참여를 기다리고 있어요","Waiting for your friend to join","Esperando que tu amigo se una"],
["지금 참여할 수 있어요","You can join now","Puedes unirte ahora"],["제안이 만료됐어요","This proposal expired","La propuesta expiró"],
["· 🎮 게임을 제안했어요","· 🎮 proposed a game","· 🎮 propuso un juego"],["· 새 메시지가 왔어요","· new message","· mensaje nuevo"],
["배울 언어","Language to learn","Idioma que quieres aprender"],
["체험 모드 · 배울 언어","Trial mode · Language to learn","Modo de prueba · Idioma que quieres aprender"],
["이 언어·수준의 학습 데이터가 아직 없어요.","Study data for this language and level isn't available yet.","Aún no hay datos de estudio para este idioma y nivel."],
["다른 수준이나 배울 언어를 골라 보세요.","Try another level or language.","Prueba otro nivel u otro idioma."],
["상대가 고른 언어가 내 모국어라서 이 대결에는 참여할 수 없어요.","Your opponent picked my native language, so I can't join this duel.","Tu rival eligió mi lengua materna, así que no puedo unirme a este duelo."],
["일상생활과 간단한 공공시설 이용에 필요한 말","Everyday life and using simple public facilities","La vida diaria y el uso de servicios públicos sencillos"],
["일상 대화와 자주 쓰는 사회적 표현","Everyday conversation and common social expressions","Conversación diaria y expresiones sociales comunes"],
["공공시설 이용과 사회 전반의 대화","Using public facilities and talking about general social topics","Uso de servicios públicos y conversación sobre temas sociales"],
["전문 분야의 내용을 이해하고 의견 표현","Understand specialized topics and express opinions","Entender temas especializados y expresar opiniones"],
["고급 수준의 자연스럽고 정확한 의사소통","Fluent, precise communication at an advanced level","Comunicación fluida y precisa a nivel avanzado"]
];
const MAPT={};TRL.forEach(([k,e,s])=>{MAPT[k]={en:e,es:s}});
const KN={"한국어":["Korean","Coreano"]};
const RXT=[
 [/^(.*)님, 안녕하세요$/,m=>({en:`Hello, ${m[1]}`,es:`Hola, ${m[1]}`})],
 [/^🔥 (\d+)일 연속$/,m=>({en:`🔥 ${m[1]}-day streak`,es:`🔥 ${m[1]} días seguidos`})],
 [/^오늘의 목표 (\d+)\/(\d+) XP( ✓)?$/,m=>({en:`Today's goal ${m[1]}/${m[2]} XP${m[3]||""}`,es:`Meta de hoy ${m[1]}/${m[2]} XP${m[3]||""}`})],
 [/^지금 복습할 단어 (\d+)개$/,m=>({en:`${m[1]} words to review now`,es:`${m[1]} palabras para repasar ahora`})],
 [/^친구와 메시지 \(받은 요청 (\d+)\)$/,m=>({en:`Friends & messages (${m[1]} new requests)`,es:`Amigos y mensajes (${m[1]} solicitudes nuevas)`})],
 [/^TOPIK (\d)급$/,m=>({en:`TOPIK Level ${m[1]}`,es:`TOPIK nivel ${m[1]}`})],
 [/^(\d)급$/,m=>({en:`Lv. ${m[1]}`,es:`Nv. ${m[1]}`})],
 [/^맞춘 짝 (\d+)\/5 · 실수 (\d+)번$/,m=>({en:`Pairs ${m[1]}/5 · Mistakes ${m[2]}`,es:`Pares ${m[1]}/5 · Errores ${m[2]}`})],
 [/^(\d+)문제 중 (\d+)문제 정답$/,m=>({en:`${m[2]} of ${m[1]} correct`,es:`${m[2]} de ${m[1]} correctas`})],
 [/^실수 (\d+)번 · 외우고 싶은 단어는 단어장에 담아 보세요$/,m=>({en:`${m[1]} mistakes · Save the words you want to memorize`,es:`${m[1]} errores · Guarda las palabras que quieras memorizar`})],
 [/^정답이에요! (.+)$/,m=>({en:`Correct! ${m[1]}`,es:`¡Correcto! ${m[1]}`})],
 [/^정답: (.+)$/,m=>({en:`Answer: ${m[1]}`,es:`Respuesta: ${m[1]}`})],
 [/^(.*?)\s*알맞은 뜻을 골라 주세요$/,m=>({en:`${m[1]?m[1]+" ":""}Pick the right meaning`,es:`${m[1]?m[1]+" ":""}Elige el significado correcto`})],
 [/^문제 (\d+)\/(\d+) · 수준 (\w+)$/,m=>({en:`Question ${m[1]}/${m[2]} · Level ${m[3]}`,es:`Pregunta ${m[1]}/${m[2]} · Nivel ${m[3]}`})],
 [/^나 (\d+)점 · (.+) (\d+)점$/,m=>({en:`Me ${m[1]} pts · ${m[2]} ${m[3]} pts`,es:`Yo ${m[1]} pts · ${m[2]} ${m[3]} pts`})],
 [/^나 (\d+)점$/,m=>({en:`Me ${m[1]} pts`,es:`Yo ${m[1]} pts`})],
 [/^🤖 봇 (\d+)점$/,m=>({en:`🤖 Bot ${m[1]} pts`,es:`🤖 Bot ${m[1]} pts`})],
 [/^(.+)님과 대결$/,m=>({en:`Duel with ${m[1]}`,es:`Duelo con ${m[1]}`})],
 [/^(.+) (\d+)점$/,m=>({en:`${m[1]} ${m[2]} pts`,es:`${m[1]} ${m[2]} pts`})],
 [/^모국어: (.+)$/,m=>({en:`Native language: ${(KN[m[1]]||[m[1]])[0]}`,es:`Lengua materna: ${(KN[m[1]]||[m[1],m[1]])[1]}`})],
 [/^내 단어장 \((\d+)\)$/,m=>({en:`My word list (${m[1]})`,es:`Mi vocabulario (${m[1]})`})],
 [/^❤️ (\d+)\/7(?: · ([\d:]+) 후 \+1)?$/,m=>({en:`❤️ ${m[1]}/7`+(m[2]?` · +1 in ${m[2]}`:""),es:`❤️ ${m[1]}/7`+(m[2]?` · +1 en ${m[2]}`:"")})],
 [/^🎮 대결 퀴즈 · 수준 (\w+)$/,m=>({en:`🎮 Quiz duel · Level ${m[1]}`,es:`🎮 Duelo de quiz · Nivel ${m[1]}`})],
 [/^실패: ([\s\S]*)$/,m=>({en:`Failed: ${m[1]}`,es:`Error: ${m[1]}`})],
 [/^프로필 생성 실패: ([\s\S]*)$/,m=>({en:`Couldn't create profile: ${m[1]}`,es:`No se pudo crear el perfil: ${m[1]}`})],
 [/^보내기 실패: ([\s\S]*)$/,m=>({en:`Couldn't send: ${m[1]}`,es:`No se pudo enviar: ${m[1]}`})],
 [/^제안을 보내지 못했어요: ([\s\S]*)$/,m=>({en:`Couldn't send the proposal: ${m[1]}`,es:`No se pudo enviar la propuesta: ${m[1]}`})],
 [/^초대 링크를 복사했어요\. 친구에게 보내 주세요!\n([\s\S]*)$/,m=>({en:`Invite link copied. Send it to your friend!\n${m[1]}`,es:`Enlace de invitación copiado. ¡Envíaselo a tu amigo!\n${m[1]}`})]
];
function look(k,gen){
  if(MAPT[k])return MAPT[k];
  for(const [r,f] of RXT){const m=k.match(r);if(m)return f(m)}
  if(gen){const m=k.match(/^(.+?) · (.+)$/);if(m){const A=look(m[1]),B=look(m[2]);if(A||B)return{en:(A?A.en:m[1])+" · "+(B?B.en:m[2]),es:(A?A.es:m[1])+" · "+(B?B.es:m[2])}}}
  return null;
}
function tr(s){
  if(UI==="ko")return s;
  const k=s.trim();if(!k)return s;
  const r=look(k,true);if(!r)return s;
  const i=s.indexOf(k);return s.slice(0,i)+r[UI]+s.slice(i+k.length);
}
/*I18N-END*/
const SKIPT='script,style,[translate="no"],.tile,.vcard,.chip,.q,.vrow b';
function applyT(n){
  if(n.parentElement&&n.parentElement.closest(SKIPT))return;
  if(n.__o===undefined||(n.nodeValue!==n.__o&&n.nodeValue!==n.__k))n.__k=n.nodeValue;
  const out=UI==="ko"?n.__k:tr(n.__k);
  if(n.nodeValue!==out)n.nodeValue=out;
  n.__o=out;
}
function applyA(e){
  ["placeholder","aria-label"].forEach(a=>{
    if(!e.hasAttribute(a))return;
    const K="__a"+a;if(e[K]===undefined)e[K]=e.getAttribute(a);
    const v=UI==="ko"?e[K]:tr(e[K]);if(e.getAttribute(a)!==v)e.setAttribute(a,v);
  });
}
function walk(root){
  if(root.nodeType===3){applyT(root);return}
  if(root.nodeType!==1)return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))applyT(n);
  if(root.matches("[placeholder],[aria-label]"))applyA(root);
  root.querySelectorAll("[placeholder],[aria-label]").forEach(applyA);
}
new MutationObserver(ms=>ms.forEach(m=>{m.addedNodes.forEach(walk);if(m.type==="characterData")applyT(m.target)})).observe(document.body,{childList:true,subtree:true,characterData:true});
function setUI(l){
  UI=["ko","en","es"].includes(l)?l:"ko";
  try{localStorage.setItem("ui",UI)}catch(e){}
  document.documentElement.lang=UI;
  [$("#lang"),$("#glang")].forEach(x=>{if(x&&x.querySelector(`option[value="${UI}"]`))x.value=UI});
  lockSame($("#lang"),$("#learn"));lockSame($("#glang"),$("#gtarget"));
  walk(document.body);
}
["alert","confirm","prompt"].forEach(f=>{const o=window[f].bind(window);window[f]=(m,d)=>o(tr(String(m)),d)});
document.querySelectorAll(".langsw [data-ui]").forEach(b=>b.onclick=()=>setUI(b.dataset.ui));
$("#lang").onchange=()=>setUI($("#lang").value);
$("#glang").onchange=()=>setUI($("#glang").value);

setMode();renderLevels();setUI(UI);
db.auth.getSession().then(({data})=>{if(data.session)start(data.session.user)});
