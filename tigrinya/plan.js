/* ===== 📅 Weekly plan: a few new letter families each week, short daily steps, automatic review =====
   Uses from the app: LANG, view, store, say, S, react, confetti, FIDEL, formsOf, rowOf, soundOf, first, wordHtml, picHtml,
   ANIMALS, BODY, LV, playerInfo, go, openFocus, TEN, seg, cleanupFns, printSheet & friends from paint.js */

let FOCUS=null;   // when set, the games only use these letters
const PLAN={
  INT:[0,1,2,4,8,16],                                   // days until a letter comes back, by box
  per(){ return {easy:2,normal:2,hard:2}[(playerInfo()||{level:"normal"}).level]||2; },
  easy(){ return !LV().forms; },
  lettersOf(bases){ return this.easy()?bases.slice():bases.flatMap(b=>formsOf(b)); },
  today(d=new Date()){ return d.toISOString().slice(0,10); },
  monday(d=new Date()){ const x=new Date(d); x.setHours(12,0,0,0); x.setDate(x.getDate()-((x.getDay()+6)%7)); return this.today(x); },
  dayIndex(d=new Date()){ return (d.getDay()+6)%7; },
  addDays(iso,n){ const x=new Date(iso+"T12:00:00"); x.setDate(x.getDate()+n); return x; },
  // which plan day (0..6) it is: counted from the day this plan week started
  planDay(){ const s=this.state(); if(!s||!s.weekStart) return this.dayIndex(this.now());
    const d=Math.floor((new Date(this.today(this.now())+"T12:00:00")-new Date(s.weekStart+"T12:00:00"))/864e5); return Math.max(0,Math.min(6,d)); },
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
  ensureWeek(){ const now=this.now(), t=this.today(now); let s=this.state();
    if(!s||!s.bases||!s.bases.length){ s={bases:this.nextBases(0),weekStart:t,week:1,done:{},note:""}; this.save(s); return s; }
    if(this.today(this.addDays(s.weekStart,7))<=t){ const m=this.mastery(this.lettersOf(s.bases));
      if(m>=.6){ const last=FIDEL.indexOf(s.bases[s.bases.length-1]); const nb=this.nextBases(last+1); s.bases=nb.length?nb:this.nextBases(0); s.week=(s.week||1)+1; s.note=""; }
      else s.note="repeat";
      s.weekStart=t; s.done={}; this.save(s); }
    if(!s.bases.length){ s.bases=FIDEL.slice(0,this.per()); this.save(s); }
    // nothing done yet this week: the week waits for the child (day 1 = the first day they actually start)
    if(!Object.keys(s.done||{}).length && (s.weekStart<t || s.bases.length>this.per())){ s.weekStart=t; s.bases=s.bases.slice(0,this.per()); this.save(s); }
    return s; },
  setBases(bases){ const s=this.ensureWeek(); s.bases=bases; s.done={}; s.note=""; this.save(s); },
  // letters from earlier weeks that are due again (weakest first)
  reviewLetters(n=4){ const s=this.state()||{bases:[]}, cur=new Set(this.lettersOf(s.bases)), st=this.stats(), t=this.now().getTime();
    return Object.keys(st).filter(c=>!cur.has(c)&&(!this.easy()||FIDEL.includes(c))).sort((a,b)=>(st[a].due-st[b].due)||(st[a].b-st[b].b)).filter(c=>st[c].due<=t+864e5).slice(0,n); },
  // extra picture words so every common letter family has one (used by the week pack only)
  EXTRA:[
  {id:"x-violin",w:"ቫዮሊን",e:"🎻"},{id:"x-chocolate",w:"ቸኮላታ",e:"🍫"},{id:"x-jebena",w:"ጀበና",e:"☕"},{id:"x-sun",w:"ጸሓይ",e:"☀️"},
  {id:"x-apple",w:"ፖም",e:"🍎"},{id:"x-ball",w:"ኩዕሶ",e:"⚽"},{id:"x-car",w:"መኪና",e:"🚗"},{id:"x-sugar",w:"ሽኮር",e:"🍬"},{id:"x-leaf",w:"ቆጽሊ",e:"🍃"},{id:"x-red",w:"ቐይሕ",e:"🔴"},{id:"x-oil",w:"ዘይቲ",e:"🫒"},{id:"x-salt",w:"ጨው",e:"🧂"},{id:"x-pagume",w:"ጳጉሜን",e:"📅"},{id:"x-sun2",w:"ፀሓይ",e:"☀️"},
  {id:"w-baby",w:"ህጻን",e:"👶"},{id:"w-gift",w:"ህያብ",e:"🎁"},{id:"w-helicopter",w:"ሄሊኮፕተር",e:"🚁"},{id:"w-lemon",w:"ለሚን",e:"🍋"},{id:"w-flashlight",w:"ላምባዲና",e:"🔦"},{id:"w-greens",w:"ሓምሊ",e:"🥬"},{id:"w-sand",w:"ሑጻ",e:"🏖️"},{id:"w-metal",w:"ሓጺን",e:"🧲"},{id:"w-chair",w:"መንበር",e:"🪑"},{id:"w-banana",w:"ሙዝ",e:"🍌"},{id:"w-scale",w:"ሚዛን",e:"⚖️"},{id:"w-water",w:"ማይ",e:"💧"},{id:"w-broom",w:"መጥረጊ",e:"🧹"},{id:"w-river",w:"ሩባ",e:"🏞️"},{id:"w-rice",w:"ሩዝ",e:"🍚"},{id:"w-radio",w:"ራድዮ",e:"📻"},{id:"w-pomegranate",w:"ሮማን",e:"🍎"},{id:"w-robot",w:"ሮቦት",e:"🤖"},{id:"w-clock",w:"ሰዓት",e:"⏰"},{id:"w-table",w:"ሰደቓ",e:"🪵"},{id:"w-pants",w:"ሱሪ",e:"👖"},{id:"w-cup",w:"ሲኒ",e:"☕"},{id:"w-sofa",w:"ሶፋ",e:"🛋️"},{id:"w-fork",w:"ሹካ",e:"🍴"},{id:"w-tea",w:"ሻሂ",e:"🍵"},{id:"w-shirt",w:"ሸሚዝ",e:"👔"},{id:"w-sweater",w:"ሹራብ",e:"🧶"},{id:"w-shampoo",w:"ሻምፖ",e:"🧴"},{id:"w-ring",w:"ቀለበት",e:"💍"},{id:"w-breakfast",w:"ቁርሲ",e:"🍳"},{id:"w-rainbow",w:"ቀስተደመና",e:"🌈"},{id:"w-hat",w:"ቆብዕ",e:"🧢"},{id:"w-horn",w:"ቀርኒ",e:"🦏"},{id:"w-arrow",w:"ቐስቲ",e:"🏹"},{id:"w-number",w:"ቑጽሪ",e:"🔢"},{id:"w-coin",w:"ቐርሺ",e:"🪙"},{id:"w-pepper",w:"በርበረ",e:"🌶️"},{id:"w-coffee",w:"ቡን",e:"☕"},{id:"w-bicycle",w:"ቢስክሌት",e:"🚲"},{id:"w-sea",w:"ባሕሪ",e:"🌊"},{id:"w-house",w:"ቤት",e:"🏠"},{id:"w-television",w:"ተሌቪዥን",e:"📺"},{id:"w-apple",w:"ቱፋሕ",e:"🍏"},{id:"w-tomato",w:"ቲማቲም",e:"🍅"},{id:"w-taxi",w:"ታክሲ",e:"🚕"},{id:"w-watermelon",w:"ተርቡዝ",e:"🍉"},{id:"w-airplane",w:"ነፋሪት",e:"✈️"},{id:"w-medal",w:"ኒሻን",e:"🏅"},{id:"w-sandals",w:"ናዕሊ",e:"🩴"},{id:"w-shawl",w:"ነጸላ",e:"🧣"},{id:"w-bed",w:"ኣልጋ",e:"🛏️"},{id:"w-flatbread",w:"እንጀራ",e:"🫓"},{id:"w-egg",w:"እንቋቝሖ",e:"🥚"},{id:"w-bus",w:"ኣውቶቡስ",e:"🚌"},{id:"w-tree",w:"ኦም",e:"🌳"},{id:"w-drum",w:"ከበሮ",e:"🥁"},{id:"w-mug",w:"ኩባያ",e:"🥛"},{id:"w-pocket",w:"ኪስ",e:"👛"},{id:"w-clothes",w:"ክዳን",e:"👗"},{id:"w-cap",w:"ኮፍያ",e:"🧢"},{id:"w-gold",w:"ወርቂ",e:"🥇"},{id:"w-paper",w:"ወረቐት",e:"📄"},{id:"w-moon",w:"ወርሒ",e:"🌙"},{id:"w-trophy",w:"ዋንጫ",e:"🏆"},{id:"w-flute",w:"ዋሽንት",e:"🪈"},{id:"w-bed",w:"ዓራት",e:"🛏️"},{id:"w-flower",w:"ዓንባባ",e:"🌸"},{id:"w-cart",w:"ዓረብያ",e:"🛒"},{id:"w-peas",w:"ዓተር",e:"🫛"},{id:"w-scorpion",w:"ዕንቅርቢት",e:"🦂"},{id:"w-raisins",w:"ዘቢብ",e:"🍇"},{id:"w-dress",w:"ዙርያ",e:"👗"},{id:"w-ginger",w:"ዛንጅቢል",e:"🫚"},{id:"w-stick",w:"ዘንጊ",e:"🦯"},{id:"w-zipper",w:"ዚፕ",e:"🤐"},{id:"w-notebook",w:"ደብተር",e:"📓"},{id:"w-pumpkin",w:"ዱባ",e:"🎃"},{id:"w-cooking-pot",w:"ድስቲ",e:"🍲"},{id:"w-bell",w:"ደወል",e:"🔔"},{id:"w-cloud",w:"ደመና",e:"☁️"},{id:"w-jacket",w:"ጃኬት",e:"🧥"},{id:"w-boat",w:"ጃልባ",e:"⛵"},{id:"w-hyena",w:"ጅብ",e:"🐺"},{id:"w-jeans",w:"ጂንስ",e:"👖"},{id:"w-house",w:"ገዛ",e:"🏠"},{id:"w-log",w:"ጉንዱእ",e:"🪵"},{id:"w-newspaper",w:"ጋዜጣ",e:"📰"},{id:"w-guitar",w:"ጊታር",e:"🎸"},{id:"w-tire",w:"ጎማ",e:"🛞"},{id:"w-butter",w:"ጠስሚ",e:"🧈"},{id:"w-table",w:"ጣውላ",e:"🪵"},{id:"w-exercise-book",w:"ጥራዝ",e:"📒"},{id:"w-bottle",w:"ጠርሙዝ",e:"🍾"},{id:"w-candle",w:"ጥዋፍ",e:"🕯️"},{id:"w-shoe",w:"ጫማ",e:"👞"},{id:"w-sunbeam",w:"ጩራ",e:"☀️"},{id:"w-tail",w:"ጭራ",e:"🐒"},{id:"w-ladle",w:"ጭልፋ",e:"🥄"},{id:"w-milk",w:"ጸባ",e:"🥛"},{id:"w-umbrella",w:"ጽላል",e:"☂️"},{id:"w-white",w:"ጻዕዳ",e:"⚪"},{id:"w-black",w:"ጸሊም",e:"⚫"},{id:"w-toy",w:"ጸወታ",e:"🧸"},{id:"w-lantern",w:"ፋኑስ",e:"🏮"},{id:"w-peanuts",w:"ፉሉ",e:"🥜"},{id:"w-letter",w:"ፊደል",e:"🔤"},{id:"w-fruit",w:"ፍረ",e:"🍎"},{id:"w-fork",w:"ፎርኬታ",e:"🍴"},{id:"w-pasta",w:"ፓስታ",e:"🍝"},{id:"w-pizza",w:"ፒዛ",e:"🍕"},{id:"w-envelope",w:"ፖስታ",e:"✉️"},{id:"w-police",w:"ፖሊስ",e:"👮"}],
  words(bases){ const all=ANIMALS.concat(BODY,this.EXTRA), fam=c=>(rowOf(c)||{}).b;
    const starts=all.filter(x=>bases.includes(fam(first(x.w))));
    const inside=all.filter(x=>!starts.includes(x)&&[...x.w].some(c=>bases.includes(fam(c))&&!starts.some(y=>fam(first(y.w))===fam(c))));
    return starts.concat(inside); },
  // one whole family (all 7 sounds) per day: Monday the first family, Tuesday the second
  partLetters(bases,k){ const fam=k===0?bases.slice(0,1):bases.slice(1); return fam.flatMap(b=>formsOf(b)); },
  daySteps(d){ const easy=this.easy(), s=this.state()||{bases:[]}, legsOk=s.bases.some(b=>legsOf(b));
    const D=easy?[
      [["meet","👀","Meet the new letters"],["trace","✍️","Trace them"]],
      [["print","🖨️","Print this week's sheets"],["write","📷","Write on paper & check"]],
      [["words","🦁","Words with these letters"],["color","🎨","Colour a page"]],
      [["listen","👂","Listen & pick"],["match","🧩","Match"],["memory","🃏","Memory"]],
      [["review","🔁","Review quiz"],...(legsOk?[["legs","🦵","How many legs?"]]:[])],
      easy?[["color2","🎨","Colour another page"],["colorrate","📷⭐","Photo of a page coloured on paper"]]:[["cross","🔠","Crossword"],["colorrate","📷⭐","Photo of a page coloured on paper"]],
      [["summary","⭐","This week's stars"],["free","🎮","Free play"]]] : [
      [["meet","👀","Meet "+this.partLetters(s.bases,0).join(" ")],["trace","✍️","Trace them"]],
      [["meet2","👀","Meet "+this.partLetters(s.bases,1).join(" ")],["print","🖨️","Print the writing sheets"]],
      [["write","✏️","Write all 7 on paper & check"],["words","🦁","Words with these letters"]],
      [["listen","👂","Listen & pick"],["match","🧩","Match"],["memory","🃏","Memory"]],
      [["review","🔁","Review quiz"],...(legsOk?[["legs","🦵","How many legs?"]]:[])],
      [["cross","🔠","Crossword"],["color","🎨","Colour a word page"]],
      [["summary","⭐","This week's stars"],["free","🎮","Free play"]]];
    if(d===0&&(!store.get("storyRead",false)||this.isDone("story"))) D[0]=[["story","📖","Read Nib's story (3 min)"],...D[0]];
    return D[d].map(([id,ico,t])=>({id,ico,t})); },
  isDone(id){ const s=this.state(); return !!(s&&s.done&&s.done[id]); },
  markDone(id){ const s=this.ensureWeek(); if(s.done[id]) return; s.done[id]=true; this.save(s);
    const bar=document.getElementById("focusBar"); if(bar&&FOCUS&&FOCUS.step===id){ bar.classList.add("ok"); bar.querySelector(".fb-t").innerHTML=`✓ Done! <span class="eth">${FOCUS.bases.join(" ")}</span>`; S.play("star"); } },
  // games call this when a round ends
  finished(game){ if(!FOCUS) return; const map={trace:"trace",match:"match",memory:"memory",cross:"cross",write:"write",color:"color",colorrate:"colorrate",legs:"legs"};
    if(game==="listen") this.markDone(FOCUS.step==="review"?"review":"listen");
    else if(game==="animals"||game==="body"||game==="fruits") this.markDone("words");
    else if(map[game]&&(FOCUS.step===map[game]||(game==="color"&&FOCUS.step==="color2"))) this.markDone(FOCUS.step); },
  // start one step of the day
  start(step){ const s=this.ensureWeek(), bases=s.bases, rev=this.reviewLetters();
    const revBases=[...new Set(rev.map(c=>rowOf(c).b))];
    FOCUS={step:step.id,bases:step.id==="review"?[...new Set(bases.concat(revBases))]:bases.slice(),
      letters:step.id==="review"?[...new Set(this.lettersOf(bases).concat(rev))]:(step.id==="trace"&&!this.easy()&&this.planDay()===0)?this.partLetters(bases,0):this.lettersOf(bases), label:`${step.ico} ${step.t}`};
    S.play("open");
    const P=(tab,key,val)=>{ store.set(key,val); go(tab,false,true); };
    switch(step.id){
      case "meet": case "meet2": { const id=step.id; go("plan",true,true); FOCUS=null; this.markDone(id);
        const ls=this.easy()?this.lettersOf(bases):this.partLetters(bases,id==="meet"?0:1);
        openFocus(ls.map(l=>({letter:l})),0); return; }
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
      case "story": this.markDone("story"); store.set("storyRead",true); FOCUS=null; go("book"); return;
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
function focusPick(all,n,distinct){ // only words for this week's letter families; other letters only if there are almost none
  const fam=c=>(rowOf(c)||{}).b, pool=all.concat(PLAN.EXTRA.filter(x=>!all.includes(x))).filter(x=>FOCUS.bases.includes(fam(first(x.w))));
  const mine=pickN(pool,n,distinct);
  if(mine.length>=2) return shuffle(mine);
  const rest=pickN(all.filter(x=>!mine.includes(x)),2-mine.length,(x,out)=>distinct(x,mine.concat(out)));
  return shuffle(mine.concat(rest)); }

/* ---------- the 📅 tab ---------- */
let planDay=null;
function renderPlan(){
  const p=playerInfo();
  if(!p){ const L=(typeof FIDEL!=="undefined"&&FIDEL[0])||"ሀ";
    view.innerHTML=`<section class="lesson guest"><div class="title-bar">📅 ${LANG.planTab}</div>
      <div class="hint" style="margin:14px 0 6px">Try it now: tap the letter 🔊</div>
      <div class="g-letter" id="gL">${L}</div>
      <div class="g-btns">
        <button class="btn grn" id="gMeet">▶ Learn the sounds of <span class="eth">${L}</span></button>
        <button class="btn" id="gBook">📖 Read Nib's story</button>
        <button class="btn" id="gPlay">🎮 Play a game</button>
      </div>
      <div class="g-cta"><div>Want a weekly plan: one or two short steps a day, with paper practice?</div>
        <button class="btn grn" id="plPick">➕ Add your child · ${frT().add}</button></div></section>`;
    document.getElementById("gL").onclick=()=>{ try{ S.init(); }catch(e){} say(L); };
    document.getElementById("gMeet").onclick=()=>{ try{ S.init(); S.play("open"); }catch(e){} openFocus(PLAN.lettersOf([L]).map(l=>({letter:l})),0); };
    document.getElementById("gBook").onclick=()=>go("book");
    document.getElementById("gPlay").onclick=()=>go("play");
    document.getElementById("plPick").onclick=()=>showPicker(false); return; }
  const s=PLAN.ensureWeek(), today=PLAN.planDay(); if(planDay===null) planDay=today;
  const letters=PLAN.lettersOf(s.bases), m=PLAN.mastery(letters), parent=store.get("recMode",false);
  const steps=PLAN.daySteps(planDay);
  view.innerHTML=`<section class="lesson plan">
    <div class="pl-head"><div class="pl-wk">${LANG.planTab} ${s.week||1}</div>
      ${parent?`<button class="btn pl-mini" id="plPrev">◀</button>`:""}
      <div class="pl-letters">${s.bases.map((b,i)=>`<button class="eth c${i%3}" data-b="${b}">${b}</button>`).join("")}</div>
      ${parent?`<button class="btn pl-mini" id="plNext">▶</button>`:""}</div>
    ${s.note==="repeat"?`<div class="hint">🔁 Same letters again this week — practice makes perfect!</div>`:""}
    ${PLAN.easy()?"":`<div class="pl-forms eth">${s.bases.map(b=>formsOf(b).join(" ")).join("<br>")}</div>`}
    <div class="pl-meter"><i style="width:${Math.round(m*100)}%"></i></div><div class="hint" style="margin-top:2px">${m>0?Math.round(m*100)+"% learnt this week":"This week: "+letters.length+" letters to learn. Stars fill this bar."}</div>${planNext(today)}
    <div class="pl-days">${LANG.days.map((d,i)=>{ const all=PLAN.daySteps(i).every(x=>PLAN.isDone(x.id));
      return `<button data-d="${i}" class="${i===planDay?"on":""} ${i===today?"today":""}">${(()=>{ const wd=PLAN.dayIndex(PLAN.addDays(s.weekStart,i)); return `<span class="eth">${LANG.days[wd]}</span><small class="pl-en">${["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][wd]}</small>`; })()}${all?"✓":""}</button>`; }).join("")}</div>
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
  const pages=bases.map(b=>`<div class="ps-page">${PLAN.easy()?sheetHtml(b):familySheetHtml(b)}</div>`);
  const ws=bases.map(b=>PLAN.words([b])[0]).filter(Boolean).filter((w,i,a)=>a.indexOf(w)===i);
  ws.forEach(w=>pages.push(`<div class="ps-page"><img class="ps-color" src="${makePrintCanvas(w).toDataURL("image/png")}"></div>`));
  if(!PLAN.easy()){ const saved=FOCUS; FOCUS={bases}; const p=cwPuzzle(true); FOCUS=saved; pages.push(`<div class="ps-page">${crossHtml(p)}</div>`); }
  el.innerHTML=pages.join("");
  document.body.classList.add("printing"); endPrintingLater(); setTimeout(()=>{ try{ window.print(); }catch(e){} },300);
}

/* ===== 🐝 first run: welcome → add child → hello from Nib → first letter → star → paper ===== */
const FR_ALL={
  Amharic:{who:"ማን ይማራል?",add:"ልጅ ያክሉ",go:"እንጀምር!",paper:"በወረቀት እንለማመድ?",print:"አትም",done:"ለዛሬ በቃ",great:"ጎበዝ!"},
  Tigrinya:{who:"መን ይመሃር?",add:"ቆልዓ ወስኹ",go:"ንጀምር!",paper:"ብወረቐት ንለማመድ?",print:"ሕተም",done:"ንሎሚ ይኣክል",great:"ጎበዝ!"}
};
const frT=()=>FR_ALL[LANG.name]||FR_ALL.Amharic;
var onFocusClosed=null;
(function(){ const st=document.createElement("style"); st.textContent=`
.fr{position:fixed;inset:0;z-index:9;background:var(--cream,#FBF6EE);display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto}
.fr .in{max-width:420px;width:100%;text-align:center}
.fr img.bee{width:150px;height:auto;display:block;margin:0 auto 6px}
.fr .t1{font-family:Eth,sans-serif;font-weight:900;font-size:34px;color:var(--purple,#6a3fa0);line-height:1.2}
.fr .t2{font:700 22px Fredoka,system-ui,sans-serif;margin:2px 0 8px}
.fr .p{color:#6b5443;margin:6px 0 18px;font-size:17px;line-height:1.45}
.fr .big{display:block;width:100%;font:700 22px Fredoka,system-ui,sans-serif;border:0;border-radius:22px;padding:16px;background:var(--green,#2e9e5b);color:#fff;box-shadow:0 6px 0 #1f7a43;cursor:pointer;margin-top:6px}
.fr .big .eth{font-family:Eth,sans-serif;font-weight:900;margin-left:6px}
.fr .big.alt{background:#fff;color:var(--ink,#3B2416);box-shadow:0 6px 0 #ddd;border:3px solid #eee}
.fr .link{background:none;border:0;color:#6b5443;text-decoration:underline;font-size:16px;margin-top:18px;cursor:pointer;padding:8px}
.fr .letter{font-family:Eth,sans-serif;font-weight:900;font-size:130px;line-height:1;margin:8px auto 4px;background:#fff;border:5px solid var(--honey,#E3A33B);border-radius:30px;width:190px;padding:14px 0;cursor:pointer}
.fr .bubble{background:#fff;border:3px solid #f1e6d6;border-radius:22px;padding:12px 16px;font-size:19px;margin:4px 0 12px}
.fr .bubble b{font-family:Eth,Fredoka,sans-serif}
.pk-en{font:600 15px system-ui,sans-serif;color:#6b5443;margin:-6px 0 10px}
.guest .g-letter{font-family:Eth,sans-serif;font-weight:900;font-size:120px;line-height:1;margin:6px auto;background:#fff;border:5px solid var(--honey,#E3A33B);border-radius:28px;width:170px;padding:12px 0;cursor:pointer;text-align:center}
.guest .g-btns{display:flex;flex-direction:column;gap:10px;align-items:center;margin:16px 0}
.guest .g-btns .btn{min-width:260px}
.guest .g-cta{margin:18px auto 8px;max-width:420px;background:#fff;border:3px dashed #e6d7bf;border-radius:20px;padding:14px;text-align:center;color:#6b5443}
.guest .g-cta .btn{margin-top:10px}`; document.head.appendChild(st); })();
function frBox(html){ document.querySelectorAll(".fr").forEach(x=>x.remove()); const d=document.createElement("div"); d.className="fr"; d.innerHTML=`<div class="in">${html}</div>`; document.body.appendChild(d); return d; }
function firstRunWelcome(){
  const d=frBox(`<img class="bee" src="bee.png" alt="">
    <div class="t1">${frT().who}</div><div class="t2">Who is learning?</div>
    <div class="p">Add your child to get a weekly plan: one or two short steps a day, with paper practice. No name needed, just an age and a nickname animal.</div>
    <button class="big" id="frAdd">➕ Add your child<span class="eth">· ${frT().add}</span></button>
    <button class="link" id="frGuest">Just look around first</button>`);
  d.querySelector("#frAdd").onclick=()=>{ S.init(); S.play("open"); playerEditor(null,rec=>{ if(!rec) return; d.remove(); choosePlayer(rec.id); firstRunHello(rec); }); };
  d.querySelector("#frGuest").onclick=()=>{ d.remove(); PLAYER=null; try{ sessionStorage.setItem("picked","1"); }catch(e){} updatePlayerBtn(); go("plan",true); };
}
function firstRunHello(rec){
  const s=PLAN.ensureWeek(), L=s.bases[0]||FIDEL[0], name=String(rec.name||"").replace(/[<>&"]/g,"");
  const d=frBox(`<img class="bee" src="bee.png" alt="">
    <div class="bubble">ሰላም <b>${name}</b>! 🐝<br>Your first letter today is:</div>
    <div class="letter" id="frL">${L}</div><div class="p" style="margin-top:4px">Tap the letter to hear it again 🔊</div>
    <button class="big" id="frGo">▶ Learn the sounds of <span class="eth">${L}</span><span class="eth">· ${frT().go}</span></button>`);
  setTimeout(()=>{ try{ say(name).then(()=>say(L)); }catch(e){} },300);
  d.querySelector("#frL").onclick=()=>{ S.init(); say(L); };
  d.querySelector("#frGo").onclick=()=>{ S.init(); d.remove(); onFocusClosed=null;
    window.frFinish=true; S.play("open"); PLAN.markDone("meet"); openFocus(PLAN.lettersOf([L]).map(l=>({letter:l})),0); setTimeout(()=>{ onFocusClosed=()=>firstRunDone(rec,L); },400); };
}
function firstRunDone(rec,L){
  const name=String(rec.name||"").replace(/[<>&"]/g,"");
  const d=frBox(`<div style="font-size:84px;line-height:1">⭐</div>
    <div class="t1">${frT().great}</div><div class="t2">Great start, ${name}!</div>
    <div class="p">You met <b class="eth">${L}</b> and its sounds. Have a printer? Print a sheet and trace it with a pencil.<br><span class="eth">${frT().paper}</span></div>
    <button class="big" id="frMore">▶ Keep learning<span class="eth">· ቀጽል</span></button>
    <button class="big alt" id="frPrint" style="margin-top:14px">🖨️ Print a practice sheet<span class="eth">· ${frT().print}</span></button>
    <button class="link" id="frDone">✓ Done for today · ${frT().done}</button>
    <div class="p" style="margin-top:6px;font-size:15px">The 📅 tab always shows the next step.</div>`);
  try{ S.play("star"); }catch(e){}
  d.querySelector("#frPrint").onclick=()=>{ d.remove(); renderPlan(); printSheet(L); };
  d.querySelector("#frDone").onclick=()=>{ d.remove(); go("plan",true); };
  d.querySelector("#frMore").onclick=()=>{ d.remove(); go("plan",true); const st=PLAN.daySteps(PLAN.planDay()).find(x=>!PLAN.isDone(x.id)); if(st) setTimeout(()=>PLAN.start(st),250); };
}

// "what now?" card at the top of the week tab
function planNext(today){
  const st=PLAN.daySteps(today), nx=st.find(x=>!PLAN.isDone(x.id));
  const tm=PLAN.daySteps((today+1)%7)[0];
  if(nx) return `<button class="pl-next" onclick="PLAN.start(PLAN.daySteps(${today}).find(x=>x.id==='${nx.id}'))"><small>👉 Next today</small><b>${nx.ico} ${nx.t}</b><i>▶</i></button>`;
  return `<div class="pl-next done"><small>✓ Today is done!</small><b>Tomorrow: ${tm.ico} ${tm.t}</b></div>`;
}
(function(){ const st=document.createElement("style"); st.textContent=`
.pl-next{display:grid;grid-template-columns:1fr auto;align-items:center;width:100%;text-align:left;margin:10px 0 4px;background:#fff7df;border:3px solid var(--honey,#E3A33B);border-radius:18px;padding:10px 14px;font:inherit;color:inherit;cursor:pointer}
.pl-next small{grid-column:1;font-size:13px;color:#8a6a2a;font-weight:700} .pl-next b{grid-column:1;font-size:18px} .pl-next i{grid-row:1/3;grid-column:2;font-style:normal;font-size:22px;color:var(--honey,#E3A33B)}
.pl-next.done{background:#e9f8ee;border-color:#9fd8b0;cursor:default}
.pl-days .pl-en{display:block;font-size:10px;opacity:.7;line-height:1}`; document.head.appendChild(st); })();
