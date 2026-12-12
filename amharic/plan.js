/* ===== 📅 Weekly plan: a few new letter families each week, short daily steps, automatic review =====
   Uses from the app: LANG, view, store, say, S, react, confetti, FIDEL, formsOf, rowOf, soundOf, first, wordHtml, picHtml,
   ANIMALS, BODY, LV, playerInfo, go, openFocus, TEN, seg, cleanupFns, printSheet & friends from paint.js */

let FOCUS=null;   // when set, the games only use these letters
const PLAN={
  INT:[0,1,2,4,8,16],                                   // days until a letter comes back, by box
  per(){ return {easy:2,normal:2,hard:3}[(playerInfo()||{level:"normal"}).level]||2; },
  easy(){ return !LV().forms; },
  lettersOf(bases){ return this.easy()?bases.slice():bases.flatMap(b=>formsOf(b)); },
  today(d=new Date()){ return d.toISOString().slice(0,10); },
  monday(d=new Date()){ const x=new Date(d); x.setHours(12,0,0,0); x.setDate(x.getDate()-((x.getDay()+6)%7)); return this.today(x); },
  dayIndex(d=new Date()){ return (d.getDay()+6)%7; },
  now(){ return window.__planNow?new Date(window.__planNow):new Date(); },   // tests can move the clock
  stats(){ return store.get("stats",{})||{}; },
  record(ch,ok){ if(!playerInfo()||!ch||!rowOf(ch)) return; const st=this.stats(), s=st[ch]||{b:0,r:0,w:0,d:"",due:0}, t=this.today(this.now());
    if(ok){ s.r++; if(s.d!==t){ s.b=Math.min(5,s.b+1); s.d=t; } } else { s.w++; s.b=Math.max(0,s.b-1); }
    s.due=this.now().getTime()+this.INT[s.b]*864e5; st[ch]=s; store.set("stats",st); },
  box(ch){ const s=this.stats()[ch]; return s?s.b:0; },
  mastery(chars){ if(!chars.length) return 0; return chars.reduce((a,c)=>a+Math.min(1,this.box(c)/3),0)/chars.length; },
  familyMastery(b){ return this.mastery(this.lettersOf([b])); },
  nextBases(fromIdx){ const out=[]; for(let i=fromIdx;i<FIDEL.length&&out.length<this.per();i++) if(this.familyMastery(FIDEL[i])<.6) out.push(FIDEL[i]); return out; },
  state(){ return store.get("plan",null); },
  save(s){ store.set("plan",s); },
  // start a plan, or move on when a new week has begun (only if this week's letters are mostly learnt)
  ensureWeek(){ const now=this.now(), mon=this.monday(now); let s=this.state();
    if(!s||!s.bases||!s.bases.length){ s={bases:this.nextBases(0),weekStart:mon,week:1,done:{},note:""}; this.save(s); return s; }
    if(mon>s.weekStart){ const m=this.mastery(this.lettersOf(s.bases));
      if(m>=.6){ const last=FIDEL.indexOf(s.bases[s.bases.length-1]); const nb=this.nextBases(last+1); s.bases=nb.length?nb:this.nextBases(0); s.week=(s.week||1)+1; s.note=""; }
      else s.note="repeat";
      s.weekStart=mon; s.done={}; this.save(s); }
    if(!s.bases.length){ s.bases=FIDEL.slice(0,this.per()); this.save(s); }
    return s; },
  setBases(bases){ const s=this.ensureWeek(); s.bases=bases; s.done={}; s.note=""; this.save(s); },
  // letters from earlier weeks that are due again (weakest first)
  reviewLetters(n=4){ const s=this.state()||{bases:[]}, cur=new Set(this.lettersOf(s.bases)), st=this.stats(), t=this.now().getTime();
    return Object.keys(st).filter(c=>!cur.has(c)&&(!this.easy()||FIDEL.includes(c))).sort((a,b)=>(st[a].due-st[b].due)||(st[a].b-st[b].b)).filter(c=>st[c].due<=t+864e5).slice(0,n); },
  // extra picture words so every common letter family has one (used by the week pack only)
  EXTRA:[
  {id:"x-two",w:"ሁለት",e:"✌️"},{id:"x-watermelon",w:"ሐብሐብ",e:"🍉"},{id:"x-car",w:"መኪና",e:"🚗"},{id:"x-clock",w:"ሰዓት",e:"⏰"},
  {id:"x-violin",w:"ቫዮሊን",e:"🎻"},{id:"x-tomato",w:"ቲማቲም",e:"🍅"},{id:"x-chocolate",w:"ቸኮሌት",e:"🍫"},{id:"x-ball",w:"ኳስ",e:"⚽"},
  {id:"x-friend",w:"ጓደኛ",e:"🧑‍🤝‍🧑"},{id:"x-moon",w:"ጨረቃ",e:"🌙"},{id:"x-sun",w:"ጸሐይ",e:"☀️"},{id:"x-apple",w:"ፖም",e:"🍎"},{id:"x-jebena",w:"ጀበና",e:"☕"}],
  words(bases){ const all=ANIMALS.concat(BODY,this.EXTRA), fam=c=>(rowOf(c)||{}).b;
    const starts=all.filter(x=>bases.includes(fam(first(x.w))));
    const inside=all.filter(x=>!starts.includes(x)&&[...x.w].some(c=>bases.includes(fam(c))&&!starts.some(y=>fam(first(y.w))===fam(c))));
    return starts.concat(inside); },
  daySteps(d){ const easy=this.easy(), s=this.state()||{bases:[]}, legsOk=s.bases.some(b=>legsOf(b));
    const D=[
      [["meet","👀","Meet the new letters"],["trace","✍️","Trace them"]],
      [["print","🖨️","Print this week's sheets"],["write","📷","Write on paper & check"]],
      [["words","🦁","Words with these letters"],["color","🎨","Colour a page"]],
      [["listen","👂","Listen & pick"],["match","🧩","Match"],["memory","🃏","Memory"]],
      [["review","🔁","Review quiz"],...(legsOk?[["legs","🦵","How many legs?"]]:[])],
      easy?[["color2","🎨","Colour another page"],["colorrate","📷⭐","Photo of a page coloured on paper"]]:[["cross","🔠","Crossword"],["colorrate","📷⭐","Photo of a page coloured on paper"]],
      [["summary","⭐","This week's stars"],["free","🎮","Free play"]]];
    return D[d].map(([id,ico,t])=>({id,ico,t})); },
  isDone(id){ const s=this.state(); return !!(s&&s.done&&s.done[id]); },
  markDone(id){ const s=this.ensureWeek(); if(s.done[id]) return; s.done[id]=true; this.save(s);
    const bar=document.getElementById("focusBar"); if(bar&&FOCUS&&FOCUS.step===id){ bar.classList.add("ok"); bar.querySelector(".fb-t").innerHTML=`✓ Done! <span class="eth">${FOCUS.bases.join(" ")}</span>`; S.play("star"); } },
  // games call this when a round ends
  finished(game){ if(!FOCUS) return; const map={trace:"trace",match:"match",memory:"memory",cross:"cross",write:"write",color:"color",colorrate:"colorrate",legs:"legs"};
    if(game==="listen") this.markDone(FOCUS.step==="review"?"review":"listen");
    else if(game==="animals"||game==="body") this.markDone("words");
    else if(map[game]&&(FOCUS.step===map[game]||(game==="color"&&FOCUS.step==="color2"))) this.markDone(FOCUS.step); },
  // start one step of the day
  start(step){ const s=this.ensureWeek(), bases=s.bases, rev=this.reviewLetters();
    const revBases=[...new Set(rev.map(c=>rowOf(c).b))];
    FOCUS={step:step.id,bases:step.id==="review"?[...new Set(bases.concat(revBases))]:bases.slice(),
      letters:step.id==="review"?[...new Set(this.lettersOf(bases).concat(rev))]:this.lettersOf(bases), label:`${step.ico} ${step.t}`};
    S.play("open");
    const P=(tab,key,val)=>{ store.set(key,val); go(tab,false,true); };
    switch(step.id){
      case "meet": go("plan",true,true); FOCUS=null; this.markDone("meet");
        openFocus(this.lettersOf(bases).map(l=>({letter:l})),0); return;
      case "trace": return P("play","playView","trace");
      case "print": this.markDone("print"); FOCUS=null; return printWeekPack(bases);
      case "write": return P("paint","paintView","write");
      case "words": this.markDone("words"); return P("animals","animalsView","cards");
      case "color": case "color2": store.set("colorSet","animals"); return P("paint","paintView","color");
      case "colorrate": store.set("colorSet","animals"); return P("paint","paintView","color");
      case "listen": case "review": return P("play","playView","listen");
      case "match": return P("play","playView","match");
      case "memory": return P("play","playView","memory");
      case "legs": return P("legs","legsView","game");
      case "cross": cwPuzzle(true); return P("paint","paintView","cross");
      case "summary": this.markDone("summary"); FOCUS=null; return weekSummary();
      case "free": this.markDone("free"); FOCUS=null; return go("play");
    } },
  clear(){ FOCUS=null; this.bar(); },
  bar(){ let b=document.getElementById("focusBar");
    if(!FOCUS){ if(b) b.remove(); return; }
    if(!b){ b=document.createElement("div"); b.id="focusBar"; document.getElementById("main").prepend(b); }
    b.className=this.isDone(FOCUS.step)?"ok":"";
    b.innerHTML=`<span class="fb-t">📅 ${FOCUS.label} · <span class="eth">${FOCUS.bases.join(" ")}</span></span><button id="fbBack">⬅ ${LANG.planTab}</button>`;
    b.querySelector("#fbBack").onclick=()=>{ S.play("tab"); FOCUS=null; go("plan"); }; }
};
const inFocus=ch=>!!(FOCUS&&ch&&rowOf(ch)&&FOCUS.bases.includes(rowOf(ch).b));
function focusPick(all,n,distinct){ // items for this week first, then others to fill up
  const mine=pickN(all.filter(x=>inFocus(first(x.w))),n,distinct);
  const rest=pickN(all.filter(x=>!mine.includes(x)),n-mine.length,(x,out)=>distinct(x,mine.concat(out)));
  return shuffle(mine.concat(rest)); }

/* ---------- the 📅 tab ---------- */
let planDay=null;
function renderPlan(){
  const p=playerInfo();
  if(!p){ view.innerHTML=`<section class="lesson"><div class="title-bar">📅 ${LANG.planTab}</div>
      <div class="hint" style="margin:16px 0">Choose or add a player to get a weekly plan</div><button class="btn grn" id="plPick">👧 👦</button></section>`;
    document.getElementById("plPick").onclick=()=>showPicker(false); return; }
  const s=PLAN.ensureWeek(), today=PLAN.dayIndex(PLAN.now()); if(planDay===null) planDay=today;
  const letters=PLAN.lettersOf(s.bases), m=PLAN.mastery(letters), parent=store.get("recMode",false);
  const steps=PLAN.daySteps(planDay);
  view.innerHTML=`<section class="lesson plan">
    <div class="pl-head"><div class="pl-wk">${LANG.planTab} ${s.week||1}</div>
      ${parent?`<button class="btn pl-mini" id="plPrev">◀</button>`:""}
      <div class="pl-letters">${s.bases.map((b,i)=>`<button class="eth c${i%3}" data-b="${b}">${b}</button>`).join("")}</div>
      ${parent?`<button class="btn pl-mini" id="plNext">▶</button>`:""}</div>
    ${s.note==="repeat"?`<div class="hint">🔁 Same letters again this week — practice makes perfect!</div>`:""}
    ${PLAN.easy()?"":`<div class="pl-forms eth">${s.bases.map(b=>formsOf(b).join(" ")).join("<br>")}</div>`}
    <div class="pl-meter"><i style="width:${Math.round(m*100)}%"></i></div><div class="hint" style="margin-top:2px">${Math.round(m*100)}% learnt this week</div>
    <div class="pl-days">${LANG.days.map((d,i)=>{ const all=PLAN.daySteps(i).every(x=>PLAN.isDone(x.id));
      return `<button data-d="${i}" class="${i===planDay?"on":""} ${i===today?"today":""}"><span class="eth">${d}</span>${all?"✓":""}</button>`; }).join("")}</div>
    <div class="pl-steps">${steps.map(x=>`<button class="pl-step ${PLAN.isDone(x.id)?"done":""}" data-id="${x.id}"><span class="ico">${x.ico}</span><span>${x.t}</span><b>${PLAN.isDone(x.id)?"✓":"▶"}</b></button>`).join("")}</div>
    <h3 style="margin:18px 0 6px;color:var(--purple)">🗺️ All letters</h3>
    <div class="pl-map">${FIDEL.map(b=>{ const fm=PLAN.familyMastery(b), cls=fm>=.6?"k":fm>0?"p":""; return `<div class="pl-cell ${cls} ${s.bases.includes(b)?"cur":""}"><span class="eth">${b}</span>${fm>=.6?"<i>⭐</i>":""}</div>`; }).join("")}</div>
    <div class="row" style="margin-top:12px"><button class="btn" id="plPack">🖨️ Week pack</button>${parent?`<button class="btn alt" id="plStart">🎯 Starting point</button>`:""}</div>
    <div class="note" style="text-align:center">${PLAN.easy()?"Easy: 2 new letters a week":LV().name+": "+PLAN.per()+" new letter families a week"} · new letters on Monday when this week's are ≥ 60% learnt</div>
  </section>`;
  view.querySelectorAll(".pl-letters button").forEach(b=>b.onclick=()=>{ flash(b); say(b.dataset.b); });
  view.querySelectorAll(".pl-days button").forEach(b=>b.onclick=()=>{ planDay=+b.dataset.d; S.play("tab"); renderPlan(); });
  view.querySelectorAll(".pl-step").forEach(b=>b.onclick=()=>PLAN.start(steps.find(x=>x.id===b.dataset.id)));
  document.getElementById("plPack").onclick=()=>printWeekPack(s.bases);
  if(parent){
    const shift=d=>{ const i=FIDEL.indexOf(s.bases[0]), n=PLAN.per(), j=Math.max(0,Math.min(FIDEL.length-n,i+d*n)); PLAN.setBases(FIDEL.slice(j,j+n)); S.play("tab"); renderPlan(); };
    document.getElementById("plPrev").onclick=()=>shift(-1); document.getElementById("plNext").onclick=()=>shift(1);
    document.getElementById("plStart").onclick=()=>startingPoint(); }
}
function weekSummary(){
  const s=PLAN.state(), letters=PLAN.lettersOf(s.bases), ov=document.createElement("div"); ov.className="overlay open";
  ov.innerHTML=`<div class="card"><h3 style="margin:0 0 8px">⭐ ${LANG.planTab} ${s.week||1}</h3>
    <div class="pl-sum">${letters.map(c=>{ const b=PLAN.box(c); return `<div><span class="eth">${c}</span><i>${"⭐".repeat(Math.min(3,b))}${"☆".repeat(Math.max(0,3-b))}</i></div>`; }).join("")}</div>
    <div class="hint">3 ⭐ = learnt. Letters come back for review until they stay learnt.</div><button class="btn grn" style="margin-top:10px">👍</button></div>`;
  document.body.appendChild(ov); const m=PLAN.mastery(letters); if(m>=.6){ S.play("star"); confetti(); }
  ov.querySelector("button").onclick=()=>{ ov.remove(); renderPlan(); }; cleanupFns.push(()=>ov.remove());
}
// parent marks the letters a child already knows, so the plan starts at the right place
function startingPoint(){
  const ov=document.createElement("div"); ov.className="overlay open"; const known=new Set(FIDEL.filter(b=>PLAN.familyMastery(b)>=.6));
  ov.innerHTML=`<div class="card"><h3 style="margin:0 0 6px">🎯 Which letters does ${(playerInfo()||{}).name||""} already know?</h3>
    <div class="hint">Tap the letter families she/he can read already</div><div class="pl-map pick">${FIDEL.map(b=>`<button class="pl-cell ${known.has(b)?"k":""}" data-b="${b}"><span class="eth">${b}</span></button>`).join("")}</div>
    <div class="row" style="margin-top:10px"><button class="btn grn" id="spOk">✓</button></div></div>`;
  document.body.appendChild(ov);
  ov.querySelectorAll(".pl-cell").forEach(c=>c.onclick=()=>{ const b=c.dataset.b; known.has(b)?known.delete(b):known.add(b); c.classList.toggle("k"); S.play("tap"); });
  ov.querySelector("#spOk").onclick=()=>{ const st=PLAN.stats(), far=Date.now()+8*864e5;
    FIDEL.forEach(b=>PLAN.lettersOf([b]).forEach(c=>{ if(known.has(b)) st[c]={b:3,r:3,w:0,d:"",due:far}; else if(st[c]&&st[c].b>=3) st[c].b=1; }));
    store.set("stats",st); PLAN.setBases(PLAN.nextBases(0)); ov.remove(); S.play("star"); renderPlan(); };
}
// one print job: practice sheets for this week's letters + a colouring page + (not for the youngest) a crossword
function printWeekPack(bases){
  let el=document.getElementById("printSheet"); if(!el){ el=document.createElement("div"); el.id="printSheet"; document.body.appendChild(el); }
  const pages=bases.map(b=>`<div class="ps-page">${sheetHtml(b)}</div>`);
  const ws=bases.map(b=>PLAN.words([b])[0]).filter(Boolean).filter((w,i,a)=>a.indexOf(w)===i);
  ws.forEach(w=>pages.push(`<div class="ps-page"><img class="ps-color" src="${makePrintCanvas(w).toDataURL("image/png")}"></div>`));
  if(!PLAN.easy()){ const saved=FOCUS; FOCUS={bases}; const p=cwPuzzle(true); FOCUS=saved; pages.push(`<div class="ps-page">${crossHtml(p)}</div>`); }
  el.innerHTML=pages.join("");
  document.body.classList.add("printing"); endPrintingLater(); setTimeout(()=>{ try{ window.print(); }catch(e){} },300);
}
