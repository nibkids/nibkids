/* ===== 🎨 Write on paper, scan, colour and paint — shared by the Tigrinya and Amharic apps =====
   Needs from the app: LANG, view, seg, bindSeg, cleanupFns, store, say, S, react, confetti, FIDEL, formsOf,
   soundOf, ANIMALS, BODY, first, wordHtml, picHtml, wait, shuffle */

/* ---------- small helpers ---------- */
const PX = {
  loadImage(file){ return new Promise((res,rej)=>{ const u=URL.createObjectURL(file), im=new Image();
    im.onload=()=>{ URL.revokeObjectURL(u); res(im); }; im.onerror=rej; im.src=u; }); },
  // photo -> grayscale canvas, max side `max`
  toGray(img,max=900){ const s=Math.min(1,max/Math.max(img.width,img.height)), w=Math.round(img.width*s), h=Math.round(img.height*s);
    const c=document.createElement("canvas"); c.width=w; c.height=h; const x=c.getContext("2d"); x.drawImage(img,0,0,w,h);
    const d=x.getImageData(0,0,w,h).data, g=new Float32Array(w*h);
    for(let i=0;i<w*h;i++) g[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];
    return {g,w,h,canvas:c}; },
  // dark-on-light ink, robust to uneven light (compares each pixel with its neighbourhood)
  inkMask({g,w,h},win=0,c=22){ win=win||Math.max(31,Math.round(Math.min(w,h)/5)|1);  // big window so thick marker strokes stay solid
    const I=new Float64Array((w+1)*(h+1));
    for(let y=0;y<h;y++){ let r=0; for(let x=0;x<w;x++){ r+=g[y*w+x]; I[(y+1)*(w+1)+x+1]=I[y*(w+1)+x+1]+r; } }
    const m=new Uint8Array(w*h), R=win>>1;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const x0=Math.max(0,x-R),y0=Math.max(0,y-R),x1=Math.min(w,x+R+1),y1=Math.min(h,y+R+1);
      const mean=(I[y1*(w+1)+x1]-I[y0*(w+1)+x1]-I[y1*(w+1)+x0]+I[y0*(w+1)+x0])/((x1-x0)*(y1-y0));
      const v=g[y*w+x]; m[y*w+x]= (v<mean-c && v<185) ? 1 : 0; }
    return m; },
  components(m,w,h){ const lab=new Int32Array(w*h).fill(-1), comps=[]; const st=[];
    for(let p=0;p<w*h;p++){ if(!m[p]||lab[p]>=0) continue; const id=comps.length; let n=0,x0=w,y0=h,x1=0,y1=0,border=false;
      st.push(p); lab[p]=id;
      while(st.length){ const q=st.pop(), x=q%w, y=(q/w)|0; n++; if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y;
        if(x<2||y<2||x>w-3||y>h-3) border=true;
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){ const X=x+dx,Y=y+dy; if(X<0||Y<0||X>=w||Y>=h) continue;
          const r=Y*w+X; if(m[r]&&lab[r]<0){ lab[r]=id; st.push(r); } } }
      comps.push({id,n,x0,y0,x1,y1,border}); }
    return {lab,comps}; },
  // pick the written letter: biggest blob not touching the photo edge, plus the small parts near it
  letterBox(m,w,h){ const {lab,comps}=PX.components(m,w,h); const minA=w*h*0.0004;
    const ok=comps.filter(c=>!c.border && c.n>minA && (c.x1-c.x0)<w*.95 && (c.y1-c.y0)<h*.95);
    if(!ok.length) return null;
    ok.sort((a,b)=>b.n-a.n); const big=ok[0]; const bw=big.x1-big.x0, bh=big.y1-big.y0, pad=Math.max(bw,bh)*.55;
    const keep=new Set([big.id]); let X0=big.x0,Y0=big.y0,X1=big.x1,Y1=big.y1;
    for(const c of ok.slice(1)){ if(c.x0>=big.x0-pad && c.x1<=big.x1+pad && c.y0>=big.y0-pad && c.y1<=big.y1+pad && c.n>big.n*0.01){
      keep.add(c.id); X0=Math.min(X0,c.x0); Y0=Math.min(Y0,c.y0); X1=Math.max(X1,c.x1); Y1=Math.max(Y1,c.y1); } }
    const mm=new Uint8Array(w*h); for(let p=0;p<w*h;p++) if(m[p]&&keep.has(lab[p])) mm[p]=1;
    return {m:mm,x0:X0,y0:Y0,x1:X1,y1:Y1}; },
  // crop + centre + scale a binary mask into an N×N grid
  normalize(m,w,h,box,N=64){ const bw=box.x1-box.x0+1, bh=box.y1-box.y0+1, S=Math.max(bw,bh)*1.12;
    const ox=box.x0-(S-bw)/2, oy=box.y0-(S-bh)/2, out=new Float32Array(N*N), cnt=new Float32Array(N*N);
    for(let y=box.y0;y<=box.y1;y++) for(let x=box.x0;x<=box.x1;x++){ const X=Math.floor((x-ox)/S*N), Y=Math.floor((y-oy)/S*N);
      if(X<0||Y<0||X>=N||Y>=N) continue; out[Y*N+X]+=m[y*w+x]; cnt[Y*N+X]++; }
    const b=new Uint8Array(N*N), cell=(S/N)*(S/N); for(let i=0;i<N*N;i++) b[i]= out[i]/Math.max(1,cell) > .18 ? 1:0; return b; },
  // Zhang–Suen thinning: reduce strokes to 1-pixel lines so pen thickness doesn't matter
  thin(b,N){ const a=b.slice(); let changed=true; const P=(x,y)=>(x<0||y<0||x>=N||y>=N)?0:a[y*N+x];
    while(changed){ changed=false; for(let it=0;it<2;it++){ const del=[];
      for(let y=0;y<N;y++) for(let x=0;x<N;x++){ if(!a[y*N+x]) continue;
        const p2=P(x,y-1),p3=P(x+1,y-1),p4=P(x+1,y),p5=P(x+1,y+1),p6=P(x,y+1),p7=P(x-1,y+1),p8=P(x-1,y),p9=P(x-1,y-1);
        const B=p2+p3+p4+p5+p6+p7+p8+p9; if(B<2||B>6) continue;
        const s=[p2,p3,p4,p5,p6,p7,p8,p9,p2]; let A=0; for(let k=0;k<8;k++) if(!s[k]&&s[k+1]) A++; if(A!==1) continue;
        if(it===0 ? (p2*p4*p6===0 && p4*p6*p8===0) : (p2*p4*p8===0 && p2*p6*p8===0)) del.push(y*N+x); }
      if(del.length){ changed=true; del.forEach(i=>a[i]=0); } } }
    return a; },
  dist(b,N){ const INF=1e6, d=new Float32Array(N*N); for(let i=0;i<N*N;i++) d[i]=b[i]?0:INF;
    for(let y=0;y<N;y++) for(let x=0;x<N;x++){ let v=d[y*N+x]; if(x>0) v=Math.min(v,d[y*N+x-1]+1); if(y>0) v=Math.min(v,d[(y-1)*N+x]+1);
      if(x>0&&y>0) v=Math.min(v,d[(y-1)*N+x-1]+1.414); if(x<N-1&&y>0) v=Math.min(v,d[(y-1)*N+x+1]+1.414); d[y*N+x]=v; }
    for(let y=N-1;y>=0;y--) for(let x=N-1;x>=0;x--){ let v=d[y*N+x]; if(x<N-1) v=Math.min(v,d[y*N+x+1]+1); if(y<N-1) v=Math.min(v,d[(y+1)*N+x]+1);
      if(x<N-1&&y<N-1) v=Math.min(v,d[(y+1)*N+x+1]+1.414); if(x>0&&y<N-1) v=Math.min(v,d[(y+1)*N+x-1]+1.414); d[y*N+x]=v; }
    return d; },
  // the same letter drawn in several styles, so different handwriting still matches one of them
  STYLES:["700 FS Eth","900 FS Eth","400 FS TplSans","400 FS TplSerif","700 FS TplSerif2","400 FS TplAby","400 FS TplMen"],
  N:48,
  tplCache:new Map(),
  fontsReady:null,
  loadFonts(){ return this.fontsReady||(this.fontsReady=Promise.all(this.STYLES.map(s=>document.fonts?document.fonts.load(s.replace("FS","60px"),"ሀለ"):null)).catch(()=>{})); },
  template(ch,spec){ const key=spec+ch; if(PX.tplCache.has(key)) return PX.tplCache.get(key); const N=PX.N;
    const W=160, c=document.createElement("canvas"); c.width=c.height=W; const x=c.getContext("2d");
    x.fillStyle="#fff"; x.fillRect(0,0,W,W); x.fillStyle="#000"; x.font=spec.replace("FS",(W*.7)+"px"); x.textAlign="center"; x.textBaseline="middle"; x.fillText(ch,W/2,W/2);
    const d=x.getImageData(0,0,W,W).data, m=new Uint8Array(W*W); for(let i=0;i<W*W;i++) m[i]=d[i*4]<128?1:0;
    const box=PX.letterBox(m,W,W)||{m,x0:0,y0:0,x1:W-1,y1:W-1};
    const t=PX.prepare(PX.normalize(box.m,W,W,box,N),N); PX.tplCache.set(key,t); return t; },
  prepare(b,N){ const sk=PX.thin(b,N), pts=[]; for(let i=0;i<N*N;i++) if(sk[i]) pts.push(i);
    let mx=0,my=0; pts.forEach(i=>{mx+=i%N;my+=(i/N)|0;}); const n=Math.max(1,pts.length);
    return {sk,pts,dt:PX.dist(sk,N),N,cx:mx/n/N,cy:my/n/N,ink:pts.length}; },
  // lower = more alike (average distance both ways between the two skeletons)
  compare(a,b){ const f=(p,q)=>{ if(!p.pts.length) return 99; let s=0; for(const i of p.pts){ const d=Math.min(q.dt[i],10); s+=d*d; } return Math.sqrt(s/p.pts.length); };
    return (f(a,b)+f(b,a))/2 + Math.abs(a.cx-b.cx)*3 + Math.abs(a.cy-b.cy)*3; },
  // which letters does the photo look most like?
  rank(sample,target){ const r=rowOf(target); const cands=new Set(FIDEL); if(r) formsOf(r.b).forEach(f=>cands.add(f));
    const list=[...cands].map(ch=>({ch,d:Math.min(...PX.STYLES.map(st=>PX.compare(sample,PX.template(ch,st))))})).sort((a,b)=>a.d-b.d);
    return {list,pos:list.findIndex(x=>x.ch===target),d:list.find(x=>x.ch===target).d}; },
  maskToCanvas(b,N,color="#7A2C9E"){ const c=document.createElement("canvas"); c.width=c.height=N; const x=c.getContext("2d"), im=x.createImageData(N,N);
    const [r,g,bb]=[parseInt(color.slice(1,3),16),parseInt(color.slice(3,5),16),parseInt(color.slice(5,7),16)];
    for(let i=0;i<N*N;i++){ im.data[i*4]=r; im.data[i*4+1]=g; im.data[i*4+2]=bb; im.data[i*4+3]=b[i]?255:0; } x.putImageData(im,0,0); return c; }
};

/* ---------- gallery (saved on this phone) ---------- */
const ART={db:null,
  open(){ return this.db?Promise.resolve(this.db):new Promise((res,rej)=>{ try{ const r=indexedDB.open(LANG.artDb,1);
    r.onupgradeneeded=()=>r.result.createObjectStore("art",{keyPath:"id"}); r.onsuccess=()=>{this.db=r.result;res(this.db);}; r.onerror=()=>rej(r.error);}catch(e){rej(e);} }); },
  tx(m,fn){ return this.open().then(db=>new Promise((res,rej)=>{ const t=db.transaction("art",m),r=fn(t.objectStore("art")); t.oncomplete=()=>res(r&&r.result); t.onerror=()=>rej(t.error); })); },
  add(o){ return this.tx("readwrite",s=>s.put(o)); }, all(){ return this.tx("readonly",s=>s.getAll()).then(a=>(a||[]).filter(x=>x.kind!=="fampic").sort((x,y)=>y.id-x.id)).catch(()=>[]); },
  get(id){ return this.tx("readonly",s=>s.get(id)); },
  del(id){ return this.tx("readwrite",s=>s.delete(id)); } };
async function shareBlob(blob,name){
  const file=new File([blob],name,{type:blob.type});
  try{ if(navigator.canShare && navigator.canShare({files:[file]})){ await navigator.share({files:[file],title:name}); return; } }catch(e){ if(e.name==="AbortError") return; }
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- printable practice sheet ---------- */
function endPrintingLater(){ const done=()=>document.body.classList.remove("printing");
  window.addEventListener("afterprint",done,{once:true});
  // backup: when the person comes back to the app after printing
  setTimeout(()=>document.addEventListener("pointerdown",done,{once:true}),1500); }
function sheetHtml(ch){
  const all=ANIMALS.concat(BODY,(typeof PLAN!=="undefined"&&PLAN.EXTRA)||[]), fb=(rowOf(ch)||{}).b;
  const it=all.find(x=>first(x.w)===ch)||all.find(x=>(rowOf(first(x.w))||{}).b===fb);
  return `<div class="ps-head"><div class="ps-big">${ch}</div><div><div class="ps-title">${LANG.sheetTitle}</div>
    <div class="ps-sub">${soundOf(ch)}${it?` · ${it.e} ${it.w}`:""}</div><div class="ps-name">${LANG.nameLine}: ______________________</div></div></div>
    ${[0,1,2].map(()=>`<div class="ps-row">${Array.from({length:5},()=>`<div class="ps-cell trace">${ch}</div>`).join("")}</div>`).join("")}
    ${[0,1].map(()=>`<div class="ps-row">${Array.from({length:5},()=>`<div class="ps-cell"></div>`).join("")}</div>`).join("")}
    <div class="ps-box"><span>${LANG.bigBox}</span></div>`; }
// older children: one sheet per letter family, a row for each of the 7 sounds + words to finish
function familySheetHtml(b){
  const all=ANIMALS.concat(BODY,(typeof PLAN!=="undefined"&&PLAN.EXTRA)||[]), fs=formsOf(b), fam=c=>(rowOf(c)||{}).b;
  const esc=t=>String(t).replace(/[<>&]/g,"");
  const rows=fs.map(f=>{ const w=all.find(x=>first(x.w)===f);
    return `<div class="fs-row"><div class="ps-cell fs-model">${f}</div>${[0,1].map(()=>`<div class="ps-cell trace">${f}</div>`).join("")}${[0,1].map(()=>`<div class="ps-cell"></div>`).join("")}
      <div class="fs-word">${w?`<span class="fs-e">${w.e}</span><span class="fs-w">${esc(w.w)}</span>`:`<span class="fs-snd">${soundOf(f)}</span>`}</div></div>`; }).join("");
  const pad=all.filter(x=>fam(first(x.w))===b&&[...x.w].length>1).slice(0,3).map(w=>{ const ch=[...w.w];
    return `<div class="fs-pad"><span class="fs-e">${w.e}</span><span class="fs-bl">${ch[0]}</span><span class="fs-rest">${esc(ch.slice(1).join(""))}</span></div>`; }).join("");
  return `<div class="ps-head"><div class="ps-big">${b}</div><div><div class="ps-title">${LANG.sheetTitle}</div>
    <div class="ps-sub">${fs.join(" ")}</div><div class="ps-name">${LANG.nameLine}: ______________________</div></div></div>
    ${rows}${pad?`<div class="fs-pads">${pad}</div>`:""}`; }
function printSheet(ch){
  let el=document.getElementById("printSheet"); if(!el){ el=document.createElement("div"); el.id="printSheet"; document.body.appendChild(el); }
  el.innerHTML=(typeof PLAN!=="undefined"&&!PLAN.easy()&&rowOf(ch)&&rowOf(ch).d===0)?familySheetHtml(ch):sheetHtml(ch);
  document.body.classList.add("printing"); endPrintingLater(); setTimeout(()=>{ try{ window.print(); }catch(e){} },150);
}

/* ---------- the 🎨 tab ---------- */
function renderPaint(){
  const v=store.get("paintView","write");
  view.innerHTML=seg("paintView",[{v:"write",html:`📷 <span class="eth">${LANG.tWrite}</span>`},{v:"color",html:`🎨 <span class="eth">${LANG.tColor}</span>`},
    {v:"scan",html:`🖍️ <span class="eth">${LANG.tScan}</span>`},{v:"cross",html:`🔠 <span class="eth">${LANG.crossTab}</span>`},{v:"gallery",html:`🖼️`}],v)+`<div id="sub"></div>`;
  bindSeg(renderPaint); const sub=document.getElementById("sub");
  if(v==="write") renderWriteCheck(sub); else if(v==="color") renderColor(sub,"letter"); else if(v==="scan") renderScan(sub); else if(v==="cross") renderCross(sub); else renderGallery(sub);
}

/* 1. write on paper → photo → check */
function renderWriteCheck(box){
  const fb=(typeof FOCUS!=="undefined"&&FOCUS)?FOCUS.bases:null;
  let base=fb?FIDEL.indexOf(fb[0]):store.get("wcBase",0)%FIDEL.length, form=LV().forms?store.get("wcForm",0):0;
  const stepB=d=>{ if(!fb) return (base+d+FIDEL.length)%FIDEL.length; const k=(fb.indexOf(FIDEL[base])+d+fb.length)%fb.length; return FIDEL.indexOf(fb[k]); };
  const cur=()=>formsOf(FIDEL[base])[form];
  box.innerHTML=`<section class="game">
    <div class="title-bar">${LANG.writeTitle}</div>
    <div class="hint" style="margin-top:4px">Write the letter big on paper with a dark pen, then take a photo of it</div>
    <div class="wc-pick"><button class="btn" id="wcPrev">◀</button><button class="wc-model" id="wcModel"></button><button class="btn alt" id="wcNext">▶</button></div>
    <div class="wc-forms" id="wcForms"></div>
    <div class="row" style="margin-top:6px">
      <label class="btn grn wc-cam">📷 ${LANG.takePhoto}<input type="file" accept="image/*" capture="environment" id="wcFile" hidden></label>
      <button class="btn" id="wcPrint">🖨️</button></div>
    <div id="wcResult"></div></section>`;
  const draw=()=>{ const ch=cur(); document.getElementById("wcModel").textContent=ch;
    document.getElementById("wcForms").hidden=!LV().forms;
    document.getElementById("wcForms").innerHTML=formsOf(FIDEL[base]).map((f,i)=>`<button data-i="${i}" class="${i===form?"on":""}">${f}</button>`).join("");
    document.querySelectorAll("#wcForms button").forEach(b=>b.onclick=()=>{ form=+b.dataset.i; store.set("wcForm",form); S.play("tab"); draw(); say(cur()); });
    if(!fb) store.set("wcBase",base); document.getElementById("wcResult").innerHTML=""; };
  document.getElementById("wcPrev").onclick=()=>{ base=stepB(-1); form=0; S.play("tab"); draw(); say(cur()); };
  document.getElementById("wcNext").onclick=()=>{ base=stepB(1); form=0; S.play("tab"); draw(); say(cur()); };
  document.getElementById("wcModel").onclick=()=>say(cur());
  document.getElementById("wcPrint").onclick=()=>printSheet(cur());
  PX.loadFonts();
  document.getElementById("wcFile").onchange=async e=>{ const f=e.target.files[0]; e.target.value=""; if(f) await checkPhoto(f,cur()); };
  draw();
}
async function checkPhoto(file,target){
  const out=document.getElementById("wcResult"); S.init();
  out.innerHTML=`<div class="hint">🔍 …</div>`;
  let img; try{ img=await PX.loadImage(file); }catch(e){ out.innerHTML=`<div class="hint">Could not open the photo</div>`; return; }
  const G=PX.toGray(img), m=PX.inkMask(G), box=PX.letterBox(m,G.w,G.h);
  if(!box){ out.innerHTML=`<div class="hint">I can't see a letter — write it bigger and darker, and take the photo from closer 📷</div>`; react(false); return; }
  await PX.loadFonts(); await wait(30);
  const N=PX.N, b=PX.normalize(box.m,G.w,G.h,box,N), sample=PX.prepare(b,N), r=PX.rank(sample,target);
  // kind marking: handwriting is messy, so "one of the closest" counts as well done
  const stars = (r.pos===0 || (r.pos<=2 && r.d<=r.list[0].d*1.1)) ? 3 : r.pos<=4 ? 2 : 1;
  const easy=!LV().forms, ten = r.pos===0 ? 10 : stars===3 ? 9 : r.pos<=3 ? (easy?9:7) : r.pos<=5 ? (easy?8:6) : (easy?5:3);   // out of 10
  const kid=PX.maskToCanvas(b,N); kid.className="wc-kid";
  out.innerHTML=`<div class="wc-res"><div><div class="wc-lbl">👧 ✍️</div><div id="wcKid"></div></div><div><div class="wc-lbl">✅</div><div class="wc-target">${target}</div></div></div>
    ${TEN.bar("wcTen")}<div class="wc-stars">${ten}/10</div>
    <div class="feedback" id="wcMsg">${stars===3?`<span class="eth">${PHR.good[0]}</span> 🎉`:stars===2?`👍 Almost! Look at the ✅ letter and try again`:`💪 Let's try again — look closely at the ✅ letter`}</div>
    <div class="hint" id="wcGem"></div>
    <div class="row" style="margin-top:8px"><button class="btn" id="wcSave">💾</button></div>`;
  document.getElementById("wcKid").appendChild(kid); TEN.showCount("wcTen",ten);
  if(ten>TEN.best("write")) store.set("best_write",ten);
  if(typeof PLAN!=="undefined"){ PLAN.record(target,ten>=8); PLAN.finished("write"); }
  if(stars===3){ S.play("star"); confetti(); react(true).then(()=>say(target)); } else if(stars===2){ react(true); } else { react(false).then(()=>wait(400)).then(()=>say(target)); }
  document.getElementById("wcSave").onclick=async()=>{ const c=document.createElement("canvas"); c.width=img.width; c.height=img.height; c.getContext("2d").drawImage(img,0,0);
    c.toBlob(async bl=>{ await ART.add({id:Date.now(),kind:"write",letter:target,stars:ten,blob:bl}); S.play("snap"); document.getElementById("wcSave").textContent="✓"; },"image/jpeg",.85); };
  geminiCheck(img,target);
}
// optional: let Gemini look at the photo too (only if a parent saved a key in Settings)
async function geminiCheck(img,target){
  const key=(store.get("gemKey","")||"").trim(), el=document.getElementById("wcGem"); if(!key||!el) return;
  el.textContent="✨ Gemini is looking…";
  try{ const s=Math.min(1,768/Math.max(img.width,img.height)), c=document.createElement("canvas"); c.width=img.width*s; c.height=img.height*s; c.getContext("2d").drawImage(img,0,0,c.width,c.height);
    const b64=c.toDataURL("image/jpeg",.8).split(",")[1];
    const prompt=`A young ${kidWord()} (age ${(playerInfo()||{age:5}).age}) tried to write the ${LANG.name} Ge'ez letter «${target}» on paper. Speak to the child as a ${kidWord()} (${kidWord()==="girl"?"feminine forms":kidWord()==="boy"?"masculine forms":"simple, friendly forms"} in ${LANG.name}). Look at the photo. Reply only with JSON: `+
      `{"correct": true/false, "stars": 1-10 (be generous for effort), "tip_da": "one short, kind tip in simple Danish (max 15 words)", "tip_local": "the same tip in simple ${LANG.name}, in Ge'ez script"}`;
    const res=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${store.get("gemModel","gemini-3.6-flash")}:generateContent`,{method:"POST",
      headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({contents:[{parts:[{inlineData:{mimeType:"image/jpeg",data:b64}},{text:prompt}]}],generationConfig:{responseMimeType:"application/json",temperature:0.2}})});
    const j=await res.json(); if(!res.ok) throw new Error((j.error&&j.error.message)||res.status);
    const r=JSON.parse(j.candidates[0].content.parts.map(p=>p.text||"").join(""));
    if(document.getElementById("wcGem")) document.getElementById("wcGem").innerHTML=`<div class="gem-box">✨ Gemini: ${Math.max(1,Math.min(10,r.stars|0))}/10 ⭐<br>🇩🇰 ${String(r.tip_da||"").replace(/[<>]/g,"")}<br><span class="eth">${String(r.tip_local||"").replace(/[<>]/g,"")}</span></div>`;
  }catch(e){ if(document.getElementById("wcGem")) document.getElementById("wcGem").textContent="✨ Gemini could not check this time"+(String(e.message).includes("quota")?" (daily limit)":""); }
}

/* outline drawing of an emoji (so the animal itself can be coloured, on screen or on paper) */
const outlineCache=new Map();
function emojiOutline(e,S=360){
  if(outlineCache.has(e)) return outlineCache.get(e);
  const c=document.createElement("canvas"); c.width=c.height=S; const x=c.getContext("2d",{willReadFrequently:true});
  x.font=`${S*.82}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; x.textAlign="center"; x.textBaseline="middle"; x.fillText(e,S/2,S/2+S*.04);
  const d=x.getImageData(0,0,S,S).data, A=new Uint8Array(S*S), Y=new Float32Array(S*S);
  for(let i=0;i<S*S;i++){ A[i]=d[i*4+3]>110?1:0; Y[i]=A[i]?(.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2]):255; }
  const line=new Uint8Array(S*S);
  for(let y=1;y<S-1;y++) for(let X=1;X<S-1;X++){ const i=y*S+X; if(!A[i]) continue;
    if(!A[i-1]||!A[i+1]||!A[i-S]||!A[i+S]){ line[i]=1; continue; }          // outside edge
    const gx=Y[i-S+1]+2*Y[i+1]+Y[i+S+1]-Y[i-S-1]-2*Y[i-1]-Y[i+S-1], gy=Y[i+S-1]+2*Y[i+S]+Y[i+S+1]-Y[i-S-1]-2*Y[i-S]-Y[i-S+1];
    if(Math.hypot(gx,gy)>170) line[i]=1; }                                    // strong inner colour change (eyes, mane …)
  const out=document.createElement("canvas"); out.width=out.height=S; const o=out.getContext("2d"), im=o.createImageData(S,S), R=Math.max(1,Math.round(S/150));
  for(let y=0;y<S;y++) for(let X=0;X<S;X++){ let on=false;
    for(let dy=-R;dy<=R&&!on;dy++) for(let dx=-R;dx<=R&&!on;dx++){ const yy=y+dy,xx=X+dx; if(yy>=0&&xx>=0&&yy<S&&xx<S&&line[yy*S+xx]) on=true; }
    if(on){ const k=(y*S+X)*4; im.data[k]=im.data[k+1]=im.data[k+2]=30; im.data[k+3]=255; } }
  o.putImageData(im,0,0); outlineCache.set(e,out); return out;
}
// one colouring page: big letter, the animal / body part to colour, the word
function drawLineArt(l,w,h,it){
  const ch=first(it.w);
  l.save(); l.lineJoin="round"; l.strokeStyle="#222"; l.lineWidth=w*.012; l.strokeRect(w*.03,h*.025,w*.94,h*.95);
  l.font=`900 ${w*.56}px Eth`; l.textAlign="center"; l.textBaseline="middle"; l.lineWidth=w*.013; l.strokeText(ch,w/2,h*.27);
  if(!it.pic && it.fig){ const ps=w*.42; drawFigure(l,w/2-ps/2,h*.44,ps,it.fig); }
  else { const pic=it.pic||emojiOutline(it.e), ps=w*(it.pic?.5:.44); l.drawImage(pic,w/2-ps/2,h*(it.pic?.44:.47),ps,ps); }
  if(it.sub){ l.font=`700 ${w*.12}px Eth`; l.lineWidth=w*.006; l.strokeText(it.w,w/2,h*.855); l.font=`700 ${w*.06}px Eth`; l.fillStyle="#555"; l.fillText(it.sub,w/2,h*.935); }
  else { l.font=`700 ${w*.14}px Eth`; l.lineWidth=w*.007; l.strokeText(it.w,w/2,h*.9); }
  l.lineWidth=w*.008; [[.12,.08],[.88,.08]].forEach(([x,y])=>{ l.beginPath();
    for(let s=0;s<10;s++){ const a=-Math.PI/2+s*Math.PI/5, r=s%2?w*.022:w*.055; l.lineTo(w*x+Math.cos(a)*r,h*y+Math.sin(a)*r); } l.closePath(); l.stroke(); });
  l.restore();
}
// print colouring pages on paper (one page per A4 sheet)
/* printed colouring page = the line art + a white margin with 4 black corner squares (so a photo of it can be rated) */
const CP={W:1240,H:1488,M:70,MK:46,MO:12};
CP.TW=CP.W+2*CP.M; CP.TH=CP.H+2*CP.M; CP.c=CP.MO+CP.MK/2;   // marker centre from the sheet edge
function makePrintCanvas(it,scale=1){ const k=scale, c=document.createElement("canvas"); c.width=Math.round(CP.TW*k); c.height=Math.round(CP.TH*k);
  const x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); x.save(); x.scale(k,k); x.translate(CP.M,CP.M); drawLineArt(x,CP.W,CP.H,it); x.restore();
  x.fillStyle="#000"; [[CP.MO,CP.MO],[CP.TW-CP.MO-CP.MK,CP.MO],[CP.MO,CP.TH-CP.MO-CP.MK],[CP.TW-CP.MO-CP.MK,CP.TH-CP.MO-CP.MK]].forEach(([a,b])=>x.fillRect(a*k,b*k,CP.MK*k,CP.MK*k));
  return c; }
function printColoring(items){
  let el=document.getElementById("printSheet"); if(!el){ el=document.createElement("div"); el.id="printSheet"; document.body.appendChild(el); }
  el.innerHTML=items.map(it=>`<img class="ps-color" src="${makePrintCanvas(it).toDataURL("image/png")}">`).join("");
  document.body.classList.add("printing"); endPrintingLater(); setTimeout(()=>{ try{ window.print(); }catch(e){} },300);
}

/* ⭐ rate a photo of a page coloured on paper */
function hsv(r,g,b){ const mx=Math.max(r,g,b), mn=Math.min(r,g,b), d=mx-mn; let h=0;
  if(d){ if(mx===r) h=((g-b)/d)%6; else if(mx===g) h=(b-r)/d+2; else h=(r-g)/d+4; h=(h*60+360)%360; } return [h, mx?d/mx:0, mx/255]; }
function colorStats(px,pick){ // px: function(i)->[r,g,b] or null; returns coloured share + how many colours
  let n=0,col=0; const bins=new Array(12).fill(0);
  pick((r,g,b)=>{ n++; const [h,s,v]=hsv(r,g,b); if((s>.25&&v>.2)||v<.35){ col++; if(s>.25&&v>.2) bins[Math.floor(h/30)%12]++; else bins[0]+=0; } });
  const tot=bins.reduce((a,b)=>a+b,0)||1; return {share:n?col/n:0, colors:bins.filter(b=>b/tot>.04).length}; }
async function rateColoring(file,it){
  const out=document.getElementById("rateResult"); out.innerHTML=`<div class="hint">🔍 …</div>`; S.init();
  let img; try{ img=await PX.loadImage(file); }catch(e){ out.innerHTML=`<div class="hint">Could not open the photo</div>`; return; }
  const sc=Math.min(1,1400/Math.max(img.width,img.height)), cw=Math.round(img.width*sc), ch=Math.round(img.height*sc);
  const cc=document.createElement("canvas"); cc.width=cw; cc.height=ch; const cx=cc.getContext("2d",{willReadFrequently:true}); cx.drawImage(img,0,0,cw,ch);
  const D=cx.getImageData(0,0,cw,ch).data, G={w:cw,h:ch,g:new Float32Array(cw*ch)}; for(let i=0;i<cw*ch;i++) G.g[i]=.299*D[i*4]+.587*D[i*4+1]+.114*D[i*4+2];
  const mk=findMarkers(G); let stars, parts={}, tips=[];
  if(mk){
    // compare with the page we printed: which parts were coloured?
    const H=homography([[0,0],[1,0],[0,1],[1,1]],mk.map(z=>[z.x,z.y])), k=.25, ref=makePrintCanvas(it,k), rw=ref.width, rh=ref.height;
    const rd=ref.getContext("2d").getImageData(0,0,rw,rh).data, line=new Uint8Array(rw*rh); for(let i=0;i<rw*rh;i++) line[i]=rd[i*4]<170?1:0;
    const near=new Uint8Array(rw*rh); for(let y=0;y<rh;y++) for(let x=0;x<rw;x++){ if(!line[y*rw+x]) continue; for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++){ const X=x+dx,Y=y+dy; if(X>=0&&Y>=0&&X<rw&&Y<rh) near[Y*rw+X]=1; } }
    const inner=(x,y)=>{ const X=x/k-CP.M, Y=y/k-CP.M; return X>CP.W*.05&&X<CP.W*.95&&Y>CP.H*.04&&Y<CP.H*.96; };
    const zone=(x,y)=>{ const Y=y/k-CP.M, X=x/k-CP.M; if(Y<CP.H*.46 && X>CP.W*.2 && X<CP.W*.8) return "letter"; if(Y>=CP.H*.44&&Y<CP.H*.8) return "pic"; if(Y>=CP.H*.8) return "word"; return "bg"; };
    // regions inside the shapes vs the background: flood the background from the frame corner
    const bg=new Uint8Array(rw*rh), st=[]; const sx0=Math.round((CP.M+CP.W*.06)*k), sy0=Math.round((CP.M+CP.H*.2)*k); st.push(sy0*rw+sx0);
    while(st.length){ const q=st.pop(); if(bg[q]||line[q]) continue; const x=q%rw,y=(q/rw)|0; if(!inner(x,y)) continue; bg[q]=1; if(x>0) st.push(q-1); if(x<rw-1) st.push(q+1); if(y>0) st.push(q-rw); if(y<rh-1) st.push(q+rw); }
    const acc={letter:[0,0],pic:[0,0],bg:[0,0]}; const bins=new Array(12).fill(0);
    for(let y=0;y<rh;y+=2) for(let x=0;x<rw;x+=2){ const q=y*rw+x; if(near[q]||!inner(x,y)) continue;
      const z=bg[q]?"bg":zone(x,y); if(z==="word") continue; const [u,v]=[(x/k-CP.c)/(CP.TW-2*CP.c),(y/k-CP.c)/(CP.TH-2*CP.c)]; let [X,Y]=H(u,v); X=Math.round(X); Y=Math.round(Y);
      if(X<0||Y<0||X>=cw||Y>=ch) continue; const i=(Y*cw+X)*4, [hh,ss,vv]=hsv(D[i],D[i+1],D[i+2]); const colored=(ss>.25&&vv>.2)||vv<.35;
      acc[z][0]++; if(colored){ acc[z][1]++; if(ss>.25&&vv>.2) bins[Math.floor(hh/30)%12]++; } }
    const cov=z=>acc[z][0]?acc[z][1]/acc[z][0]:0, tot=bins.reduce((a,b)=>a+b,0)||1, colors=bins.filter(b=>b/tot>.04).length;
    parts={letter:cov("letter"),pic:cov("pic"),bg:cov("bg"),colors};
    stars=3+3*Math.min(1,parts.letter/.55)+2*Math.min(1,parts.pic/.45)+1*Math.min(1,parts.bg/.3)+1*Math.min(1,Math.max(0,colors-1)/3);
    if(parts.letter<.3) tips.push(`Colour the big letter ${first(it.w)} too! 🖍️`);
    if(parts.pic<.25) tips.push(it.fig||it.pic?"Colour the person too 🙂":`Colour the ${it.e} too!`);
    if(colors<3) tips.push("Try more colours 🌈");
  } else {
    // older print without corner squares: look at the middle of the photo
    const st=colorStats(null,f=>{ for(let y=Math.round(ch*.1);y<ch*.9;y+=3) for(let x=Math.round(cw*.1);x<cw*.9;x+=3){ const i=(y*cw+x)*4; f(D[i],D[i+1],D[i+2]); } });
    parts={share:st.share,colors:st.colors}; stars=3+5*Math.min(1,st.share/.3)+2*Math.min(1,Math.max(0,st.colors-1)/3);
    if(st.share<.15) tips.push("Lots of white left — keep colouring! 🖍️"); if(st.colors<3) tips.push("Try more colours 🌈");
  }
  stars=Math.max(3,Math.min(10,Math.round(stars)));
  out.innerHTML=`${TEN.bar("rtTen")}<div class="wc-stars">${stars}/10</div>
    <div class="feedback">${stars>=8?`<span class="eth">${PHR.good[0]}</span> 🎉`:stars>=5?"👍 🎨":"🖍️ 💪"}</div>
    ${tips.length?`<div class="hint">${tips.join("<br>")}</div>`:""}
    ${mk?"":`<div class="hint" style="opacity:.7">Tip: pages printed from the app now have 4 black corner squares — photos of those get a fairer score</div>`}
    <div class="hint" id="rtGem"></div><div class="row" style="margin-top:8px"><button class="btn" id="rtSave">💾</button></div>`;
  TEN.showCount("rtTen",stars); if(stars>TEN.best("coloring")) store.set("best_coloring",stars);
  if(stars>=8){ S.play("star"); confetti(); } react(stars>=5);
  document.getElementById("rtSave").onclick=()=>{ cc.toBlob(async bl=>{ await ART.add({id:Date.now(),kind:"colorphoto",stars,blob:bl}); S.play("snap"); document.getElementById("rtSave").textContent="✓"; },"image/jpeg",.85); };
  geminiRate(cc,it);
  if(typeof PLAN!=="undefined"){ PLAN.finished("colorrate"); PLAN.finished("color"); }
  return {stars,parts,markers:!!mk};
}
async function geminiRate(canvas,it){
  const key=(store.get("gemKey","")||"").trim(), el=document.getElementById("rtGem"); if(!key||!el) return;
  el.textContent="✨ Gemini is looking…";
  try{ const s=Math.min(1,900/Math.max(canvas.width,canvas.height)), c=document.createElement("canvas"); c.width=canvas.width*s; c.height=canvas.height*s; c.getContext("2d").drawImage(canvas,0,0,c.width,c.height);
    const subject=it.fig||it.pic?`a person (${it.w})`:`a ${it.id} (${it.w})`;
    const prompt=`A young ${kidWord()} (age ${(playerInfo()||{age:5}).age}) coloured in a printed colouring page on paper. Speak to the child as a ${kidWord()} (${kidWord()==="girl"?"use feminine forms":kidWord()==="boy"?"use masculine forms":"use simple, friendly forms"} in ${LANG.name}). The page shows the big ${LANG.name} letter «${first(it.w)}», ${subject} and the word «${it.w}». `+
      `Be warm and encouraging, like a kind teacher. Reply only with JSON: {"stars": 1-10 (be generous for effort), `+
      `"feedback_da": "two short, specific, kind sentences in simple Danish to read aloud to the child (what is nice, one gentle idea)", `+
      `"feedback_local": "the same two sentences in simple ${LANG.name}, written in Ge'ez script"}`;
    const res=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${store.get("gemModel","gemini-3.6-flash")}:generateContent`,{method:"POST",
      headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({contents:[{parts:[{inlineData:{mimeType:"image/jpeg",data:c.toDataURL("image/jpeg",.8).split(",")[1]}},{text:prompt}]}],generationConfig:{responseMimeType:"application/json",temperature:.4}})});
    const j=await res.json(); if(!res.ok) throw new Error((j.error&&j.error.message)||res.status);
    const r=JSON.parse(j.candidates[0].content.parts.map(p=>p.text||"").join("")), clean=t=>String(t||"").replace(/[<>]/g,"");
    if(document.getElementById("rtGem")) document.getElementById("rtGem").innerHTML=`<div class="gem-box">✨ Gemini: ${Math.max(1,Math.min(10,r.stars|0))}/10 ⭐<br>🇩🇰 ${clean(r.feedback_da)}<br><span class="eth">${clean(r.feedback_local)}</span></div>`;
  }catch(e){ if(document.getElementById("rtGem")) document.getElementById("rtGem").textContent="✨ Gemini could not look this time"+(String(e.message).includes("quota")?" (daily limit)":""); }
}

/* 2 + 3. painting: colouring pages and scanned drawings */
const PALETTE=["#E8302A","#FF8A00","#F2BC45","#FFE14D","#2FA84F","#8BD34E","#3AB3F0","#1E5BD8","#7A2C9E","#E040E8","#FF9EC4","#8B5A2B","#000000","#FFFFFF"];
let paintState=null;
const kidWord=()=>{ const p=playerInfo(); return p&&p.sex==='boy'?'boy':p&&p.sex==='girl'?'girl':'child'; };
/* ---------- simple drawn people (line art, every part can be coloured) ---------- */
const FIGURES=["girl-braids","girl-pigtails","woman","grandma","man-hat","man-cap","man-kufi","grandpa-bald","man"];
const FIG_DEFAULT={};
function drawFigure(l,x0,y0,S,kind){
  const cx=x0+S/2, fy=y0+S*.43, rx=S*.21, ry=S*.25, E=(x,y,a,b,s=0,e=Math.PI*2)=>{ l.beginPath(); l.ellipse(x,y,a,b,0,s,e); l.stroke(); };
  l.save(); l.lineJoin=l.lineCap="round"; l.strokeStyle="#222"; l.lineWidth=Math.max(2,S*.018);
  const girl=kind.startsWith("girl"), woman=kind==="woman"||kind==="grandma", man=kind.startsWith("man")||kind==="grandpa-bald";
  // body / shirt with a collar
  l.beginPath(); l.moveTo(cx-S*.09,fy+ry*.92); l.lineTo(cx-S*.09,fy+ry+S*.06); l.bezierCurveTo(cx-S*.38,fy+ry+S*.08,cx-S*.44,y0+S*.9,cx-S*.45,y0+S); l.lineTo(cx+S*.45,y0+S);
  l.bezierCurveTo(cx+S*.44,y0+S*.9,cx+S*.38,fy+ry+S*.08,cx+S*.09,fy+ry+S*.06); l.lineTo(cx+S*.09,fy+ry*.92); l.stroke();
  l.beginPath(); l.moveTo(cx-S*.1,fy+ry+S*.06); l.lineTo(cx,fy+ry+S*.14); l.lineTo(cx+S*.1,fy+ry+S*.06); l.stroke();
  // long hair / scarf behind the face
  if(kind==="woman"){ l.beginPath(); l.moveTo(cx-rx*1.05,fy-ry*.2); l.bezierCurveTo(cx-rx*1.5,fy+ry*.6,cx-rx*1.45,fy+ry*1.4,cx-rx*1.25,fy+ry*1.55); l.lineTo(cx-rx*.6,fy+ry*1.3);
    l.moveTo(cx+rx*1.05,fy-ry*.2); l.bezierCurveTo(cx+rx*1.5,fy+ry*.6,cx+rx*1.45,fy+ry*1.4,cx+rx*1.25,fy+ry*1.55); l.lineTo(cx+rx*.6,fy+ry*1.3); l.stroke(); }
  if(kind==="grandma"){ l.beginPath(); l.moveTo(cx-rx*1.25,fy+ry*1.35); l.bezierCurveTo(cx-rx*1.55,fy-ry*.2,cx-rx*1.2,fy-ry*1.45,cx,fy-ry*1.42);
    l.bezierCurveTo(cx+rx*1.2,fy-ry*1.45,cx+rx*1.55,fy-ry*.2,cx+rx*1.25,fy+ry*1.35); l.bezierCurveTo(cx+rx*.6,fy+ry*1.6,cx-rx*.6,fy+ry*1.6,cx-rx*1.25,fy+ry*1.35); l.stroke();
    E(cx,fy+ry*1.38,S*.025,S*.02); }
  // face, ears
  if(kind!=="grandma"){ E(cx-rx*1.02,fy+ry*.05,S*.035,S*.06); E(cx+rx*1.02,fy+ry*.05,S*.035,S*.06); }
  l.fillStyle="#fff"; l.beginPath(); l.ellipse(cx,fy,rx,ry,0,0,Math.PI*2); l.fill(); l.stroke();
  // eyes, nose, smile, cheeks
  [-1,1].forEach(d=>{ E(cx+d*rx*.4,fy-ry*.05,S*.026,S*.03); l.beginPath(); l.arc(cx+d*rx*.4,fy-ry*.05,S*.008,0,Math.PI*2); l.fillStyle="#222"; l.fill(); });
  l.beginPath(); l.moveTo(cx,fy+ry*.08); l.quadraticCurveTo(cx-S*.02,fy+ry*.3,cx+S*.01,fy+ry*.32); l.stroke();
  l.beginPath(); l.arc(cx,fy+ry*.42,rx*.38,Math.PI*.15,Math.PI*.85); l.stroke();
  if(girl||woman){ [-1,1].forEach(d=>E(cx+d*rx*.62,fy+ry*.35,S*.03,S*.018)); }
  // hair and hats
  const top=fy-ry;
  if(girl||kind==="woman"){ l.beginPath(); l.moveTo(cx-rx*1.02,fy-ry*.05); l.bezierCurveTo(cx-rx*1.1,top-ry*.35,cx+rx*1.1,top-ry*.35,cx+rx*1.02,fy-ry*.05);
    l.bezierCurveTo(cx+rx*.6,top+ry*.15,cx+rx*.1,top+ry*.3,cx-rx*.05,top+ry*.1); l.bezierCurveTo(cx-rx*.4,top+ry*.35,cx-rx*.8,top+ry*.3,cx-rx*1.02,fy-ry*.05); l.stroke(); }
  if(kind==="girl-braids"){ [-1,1].forEach(d=>{ for(let k=0;k<4;k++) E(cx+d*rx*1.12,fy+ry*(.15+k*.32),S*.05,S*.045); E(cx+d*rx*1.12,fy+ry*1.42,S*.035,S*.025); }); }
  if(kind==="girl-pigtails"){ [-1,1].forEach(d=>{ E(cx+d*rx*1.45,top+ry*.35,S*.1,S*.11); l.beginPath(); const bx=cx+d*rx*1.12, by=top+ry*.3;
      l.moveTo(bx,by); l.lineTo(bx+d*S*.02-S*.05,by-S*.05); l.lineTo(bx+d*S*.02-S*.05,by+S*.05); l.closePath(); l.moveTo(bx,by); l.lineTo(bx+d*S*.02+S*.05,by-S*.05); l.lineTo(bx+d*S*.02+S*.05,by+S*.05); l.closePath(); l.stroke(); }); }
  if(kind==="man"||kind==="man-hat"||kind==="man-cap"||kind==="man-kufi"){ l.beginPath(); l.moveTo(cx-rx*1.0,fy-ry*.1); l.bezierCurveTo(cx-rx*1.05,top-ry*.18,cx+rx*1.05,top-ry*.18,cx+rx*1.0,fy-ry*.1);
    l.bezierCurveTo(cx+rx*.7,top+ry*.25,cx-rx*.7,top+ry*.25,cx-rx*1.0,fy-ry*.1); l.stroke(); }
  if(kind==="man-hat"){ l.fillStyle="#fff"; l.beginPath(); l.ellipse(cx,top+ry*.12,rx*1.55,ry*.2,0,0,Math.PI*2); l.fill(); l.stroke();       // brim
    l.beginPath(); l.moveTo(cx-rx*.85,top+ry*.08); l.bezierCurveTo(cx-rx*.95,top-ry*.75,cx+rx*.95,top-ry*.75,cx+rx*.85,top+ry*.08); l.closePath(); l.fill(); l.stroke();   // crown
    l.beginPath(); l.moveTo(cx-rx*.88,top-ry*.08); l.quadraticCurveTo(cx,top+ry*.02,cx+rx*.88,top-ry*.08); l.stroke(); }                                          // band
  if(kind==="man-cap"){ l.fillStyle="#fff"; l.beginPath(); l.moveTo(cx-rx*1.02,top+ry*.3); l.bezierCurveTo(cx-rx*1.05,top-ry*.55,cx+rx*1.05,top-ry*.55,cx+rx*1.02,top+ry*.3); l.closePath(); l.fill(); l.stroke();
    l.beginPath(); l.moveTo(cx+rx*.2,top+ry*.3); l.quadraticCurveTo(cx+rx*1.4,top+ry*.18,cx+rx*1.75,top+ry*.42); l.quadraticCurveTo(cx+rx*1.2,top+ry*.5,cx+rx*.2,top+ry*.3); l.stroke(); E(cx,top-ry*.28,S*.02,S*.012); }
  if(kind==="man-kufi"){ l.fillStyle="#fff"; l.beginPath(); l.moveTo(cx-rx*.98,top+ry*.28); l.bezierCurveTo(cx-rx*1.0,top-ry*.45,cx+rx*1.0,top-ry*.45,cx+rx*.98,top+ry*.28); l.closePath(); l.fill(); l.stroke();
    for(let k=-2;k<=2;k++){ E(cx+k*rx*.35,top+ry*.02,S*.018,S*.018); } }
  if(kind==="grandpa-bald"){ [-1,1].forEach(d=>{ l.beginPath(); l.moveTo(cx+d*rx*.98,fy-ry*.05); l.bezierCurveTo(cx+d*rx*1.25,fy-ry*.25,cx+d*rx*1.2,fy-ry*.6,cx+d*rx*.85,fy-ry*.62); l.stroke(); });
    l.beginPath(); l.arc(cx-rx*.35,top+ry*.35,rx*.25,Math.PI*1.15,Math.PI*1.55); l.stroke();                                                          // shine on the head
    l.beginPath(); l.moveTo(cx-rx*.62,fy+ry*.32); l.quadraticCurveTo(cx,fy+ry*.18,cx+rx*.62,fy+ry*.32); l.quadraticCurveTo(cx,fy+ry*.5,cx-rx*.62,fy+ry*.32); l.stroke();   // moustache
    l.beginPath(); l.moveTo(cx-rx*.95,fy+ry*.2); l.bezierCurveTo(cx-rx*.9,fy+ry*1.35,cx+rx*.9,fy+ry*1.35,cx+rx*.95,fy+ry*.2); l.bezierCurveTo(cx+rx*.6,fy+ry*.75,cx-rx*.6,fy+ry*.75,cx-rx*.95,fy+ry*.2); l.stroke(); // beard
    [-1,1].forEach(d=>E(cx+d*rx*.4,fy-ry*.05,S*.055,S*.05)); l.beginPath(); l.moveTo(cx-rx*.18,fy-ry*.05); l.lineTo(cx+rx*.18,fy-ry*.05); l.stroke(); }                // glasses
  if(kind==="grandma"){ [-1,1].forEach(d=>E(cx+d*rx*.4,fy-ry*.05,S*.055,S*.05)); l.beginPath(); l.moveTo(cx-rx*.18,fy-ry*.05); l.lineTo(cx+rx*.18,fy-ry*.05); l.stroke(); }
  l.restore();
}

/* ---------- family pages: a photo becomes a drawing to colour ---------- */
const famPics=new Map();
function familyData(){ return store.get("family",[])||[]; }
function familyList(){ return familyData().map(x=>({id:x.id,name:x.w,role:x.role||"",w:x.role||x.w,sub:x.role?x.w:"",e:"🧒",fig:x.fig||"man",pic:famPics.get(x.id)||null})); }
async function loadFamilyPics(){ for(const f of familyData()){ if(famPics.has(f.id)) continue;
  try{ const r=await ART.get("fam_"+f.id); if(r&&r.blob){ const im=await PX.loadImage(r.blob); const c=document.createElement("canvas"); c.width=im.width; c.height=im.height; c.getContext("2d").drawImage(im,0,0); famPics.set(f.id,c); } }catch(e){} } }
function blurF(a,w,h,sig){ const r=Math.ceil(sig*3), k=[]; let sum=0; for(let i=-r;i<=r;i++){ const v=Math.exp(-i*i/(2*sig*sig)); k.push(v); sum+=v; } k.forEach((v,i)=>k[i]=v/sum);
  const t=new Float32Array(w*h), o=new Float32Array(w*h);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ let s=0; for(let i=-r;i<=r;i++){ const xx=Math.min(w-1,Math.max(0,x+i)); s+=a[y*w+xx]*k[i+r]; } t[y*w+x]=s; }
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ let s=0; for(let i=-r;i<=r;i++){ const yy=Math.min(h-1,Math.max(0,y+i)); s+=t[yy*w+x]*k[i+r]; } o[y*w+x]=s; }
  return o; }
// cartoon-style outline of a photo ("difference of Gaussians"); level 0 = few lines … 4 = many lines
function photoToLines(img,level=2){
  const S=600, c=document.createElement("canvas"); c.width=c.height=S; const x=c.getContext("2d");
  const side=Math.min(img.width,img.height), sx=(img.width-side)/2, sy=Math.max(0,(img.height-side)*.3);  // keep the face (upper part)
  x.fillStyle="#fff"; x.fillRect(0,0,S,S); x.drawImage(img,sx,sy,side,side,0,0,S,S);
  const d=x.getImageData(0,0,S,S).data, g=new Float32Array(S*S); for(let i=0;i<S*S;i++) g[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];
  // stretch the contrast so dim or bright photos both work
  const srt=Float32Array.from(g).sort(), lo=srt[Math.floor(S*S*.02)], hi=srt[Math.floor(S*S*.98)], k=255/Math.max(20,hi-lo);
  for(let i=0;i<S*S;i++) g[i]=Math.max(0,Math.min(255,(g[i]-lo)*k));
  const base=blurF(g,S,S,1.2), g1=blurF(base,S,S,1.4), g2=blurF(base,S,S,1.4*1.6), D=new Float32Array(S*S);
  for(let i=0;i<S*S;i++) D[i]=g1[i]-.985*g2[i];
  // choose the threshold so a set share of the picture becomes lines (more with ➕, fewer with ➖)
  const ds=Float32Array.from(D).sort(), eps=Math.min(-1.2, ds[Math.floor(S*S*[.03,.045,.06,.08,.105][level])]);
  const m=new Uint8Array(S*S); for(let i=0;i<S*S;i++) m[i]=D[i]<eps?1:0;
  const {lab,comps}=PX.components(m,S,S), keep=new Set(comps.filter(c=>c.n>S*S*.00012).map(c=>c.id));
  const out=document.createElement("canvas"); out.width=out.height=S; const o=out.getContext("2d"), im=o.createImageData(S,S);
  for(let y=0;y<S;y++) for(let X=0;X<S;X++){ let on=false; for(let dy=-1;dy<=1&&!on;dy++) for(let dx=-1;dx<=1&&!on;dx++){ const yy=y+dy,xx=X+dx;
      if(yy>=0&&xx>=0&&yy<S&&xx<S){ const q=yy*S+xx; if(m[q]&&keep.has(lab[q])) on=true; } }
    if(on){ const k=(y*S+X)*4; im.data[k]=im.data[k+1]=im.data[k+2]=30; im.data[k+3]=255; } }
  o.putImageData(im,0,0); return out; }
function photoEditor(person,onDone){
  const ov=document.createElement("div"); ov.className="overlay open"; let img=null, level=2, out=null;
  ov.innerHTML=`<div class="card"><button class="close">×</button><h3 class="eth" style="margin:0 0 6px">📷 ${person.w}</h3>
    <div class="hint" style="margin:0 0 8px">Take or choose a photo — it becomes a drawing to colour. It stays on this phone.</div>
    <label class="btn grn wc-cam">📷 ${LANG.takePhoto}<input type="file" accept="image/*" hidden></label>
    <div id="peWrap" style="margin:10px auto;width:240px;height:240px;border:3px solid var(--mustard);border-radius:16px;overflow:hidden;background:#fff"></div>
    <div class="row" id="peBtns" hidden><button class="btn" data-l="-1">➖ lines</button><button class="btn" data-l="1">➕ lines</button></div>
    <div class="row" style="margin-top:8px"><button class="btn alt" id="peOk" disabled>✓</button>${famPics.has(person.id)?`<button class="btn" id="peDel" style="background:#eee;box-shadow:0 4px 0 #ccc">🗑️</button>`:""}</div></div>`;
  document.body.appendChild(ov); cleanupFns.push(()=>ov.remove());
  const show=()=>{ out=photoToLines(img,level); out.style.width=out.style.height="100%"; const w=ov.querySelector("#peWrap"); w.innerHTML=""; w.appendChild(out); };
  ov.querySelector("input").onchange=async e=>{ const f=e.target.files[0]; e.target.value=""; if(!f) return;
    try{ img=await PX.loadImage(f); }catch(err){ return; } show(); ov.querySelector("#peBtns").hidden=false; ov.querySelector("#peOk").disabled=false; };
  ov.querySelectorAll("#peBtns button").forEach(b=>b.onclick=()=>{ level=Math.max(0,Math.min(4,level+(+b.dataset.l))); S.play("tab"); show(); });
  ov.querySelector(".close").onclick=()=>ov.remove();
  ov.querySelector("#peOk").onclick=()=>{ out.toBlob(async bl=>{ await ART.add({id:"fam_"+person.id,kind:"fampic",blob:bl}); famPics.set(person.id,out); S.play("star"); ov.remove(); onDone(); },"image/png"); };
  const del=ov.querySelector("#peDel"); if(del) del.onclick=async()=>{ await ART.del("fam_"+person.id); famPics.delete(person.id); ov.remove(); onDone(); };
}
function nameEditor(person,onDone){
  const isNew=!person; person=person||{id:"p"+Date.now(),name:"",role:"",fig:"woman"};
  const ov=document.createElement("div"); ov.className="overlay open"; const inp='style="width:100%;font-family:Eth;font-size:26px;padding:8px;border-radius:12px;border:2px solid #ddd;-webkit-user-select:text;user-select:text;margin-bottom:8px"';
  ov.innerHTML=`<div class="card"><button class="close">×</button><h3 style="margin:0 0 8px">${isNew?"➕":"✏️"} 👨‍👩‍👧</h3>
    <div class="hint" style="text-align:left">Name (in Ge'ez letters)</div><input type="text" id="neName" value="${person.name}" ${inp}>
    <div class="hint" style="text-align:left">What the children call them (optional, e.g. ባባ, ማማ)</div><input type="text" id="neRole" value="${person.role}" ${inp}>
    <div class="hint" style="text-align:left;margin-top:4px">Picture (when there is no photo)</div><div class="fig-pick" id="neFig"></div>
    <div class="row" style="margin-top:10px"><button class="btn alt" id="neOk">✓</button>${isNew?"":`<button class="btn" id="neDel" style="background:#eee;box-shadow:0 4px 0 #ccc">🗑️</button>`}</div>
    <div class="note">Saved only on this device.</div></div>`;
  document.body.appendChild(ov); cleanupFns.push(()=>ov.remove());
  let fig=person.fig; const fp=ov.querySelector("#neFig");
  FIGURES.forEach(k=>{ const c=document.createElement("canvas"); c.width=c.height=120; const x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,120,120); drawFigure(x,4,0,112,k);
    c.dataset.k=k; c.className=k===fig?"on":""; c.onclick=()=>{ fig=k; S.play("tap"); fp.querySelectorAll("canvas").forEach(z=>z.className=z.dataset.k===fig?"on":""); }; fp.appendChild(c); });
  ov.querySelector(".close").onclick=()=>ov.remove();
  ov.querySelector("#neOk").onclick=()=>{ const v=ov.querySelector("#neName").value.trim(), r=ov.querySelector("#neRole").value.trim(); if(!v){ ov.querySelector("#neName").focus(); return; }
    const list=familyData(), rec={id:person.id,w:v,role:r,fig};
    store.set("family",isNew?list.concat([rec]):list.map(x=>x.id===person.id?rec:x)); ov.remove(); onDone(isNew?list.length:null); };
  const del=ov.querySelector("#neDel"); if(del) del.onclick=async()=>{ store.set("family",familyData().filter(x=>x.id!==person.id)); try{ await ART.del("fam_"+person.id); }catch(e){} famPics.delete(person.id); ov.remove(); onDone(0); };
}

function renderColor(box,mode,lineCanvas){
  const fam=mode==="letter" && store.get("colorSet","animals")==="family";
  let pages=fam?familyList():ANIMALS.concat(BODY); let pi=fam?Math.min(store.get("famPage",0),pages.length-1):0;
  if(!fam&&typeof FOCUS!=="undefined"&&FOCUS){ const k=pages.findIndex(x=>inFocus(first(x.w))); if(k>=0) pi=k; }  // animals always start with the lion (ኣንበሳ / አንበሳ)
  box.innerHTML=`<section class="game">
    ${mode==="letter"?`<div class="modes" id="setSw"><button data-s="animals" aria-pressed="${!fam}">🦁 <span class="eth">${LANG.animalsLbl}</span></button><button data-s="family" aria-pressed="${fam}">👨‍👩‍👧 <span class="eth">${LANG.familyLbl}</span></button></div>`:""}
    ${mode==="letter"?`<div class="wc-pick"><button class="btn" id="pgPrev">◀</button><div class="title-bar" id="pgTitle"></div><button class="btn alt" id="pgNext">▶</button></div>
      <div class="row" style="margin-bottom:4px">${fam?`<button class="btn grn" id="famPhoto" ${pages.length?"":"hidden"}>📷 Photo</button><button class="btn" id="famName" ${pages.length?"":"hidden"}>✏️</button><button class="btn" id="famAdd">➕</button>`:""}
        <label class="btn alt wc-cam" title="Rate a page coloured on paper">📷⭐<input type="file" accept="image/*" capture="environment" id="rateFile" hidden></label></div>
      <div id="rateResult"></div>`:`<div class="title-bar">${LANG.tScan}</div>`}
    <div class="pt-wrap" id="ptWrap"><canvas id="ptPaint"></canvas><canvas id="ptLines"></canvas></div>
    <div class="pt-tools" id="ptTools">
      <button data-t="fill" class="on" title="Fill">🪣</button><button data-t="brush" title="Brush">🖌️</button><button data-t="rainbow" title="Rainbow">🌈</button>
      <button data-t="eraser" title="Eraser">🧽</button><button data-t="stamp" title="Stickers">⭐</button>
      <button id="ptSize" title="Brush size">●</button><button id="ptUndo" title="Undo">↩️</button><button id="ptClear" title="Start again">🗑️</button><button id="ptSave" title="Save">💾</button>${mode==="letter"?`<button id="ptPrint" title="Print">🖨️</button>`:""}</div>
    ${mode==="letter"?`<div class="pt-print" id="ptPrintMenu" hidden><button class="btn" id="ptPrintOne">🖨️ <span class="eth">${LANG.printPage}</span></button><button class="btn alt" id="ptPrintAll">📚 <span class="eth">${LANG.printBook}</span></button></div>`:""}
    <div class="pt-pal" id="ptPal">${PALETTE.map((c,i)=>`<button data-c="${c}" style="background:${c}" class="${i===0?"on":""}"></button>`).join("")}</div>
    <div class="pt-stamps" id="ptStamps" hidden>${["⭐","❤️","🌸","☀️","🌈","🎈","🦋","🐞","🍎","⚽"].concat(pages.slice(0,8).map(p=>p.e)).map(e=>`<button>${e}</button>`).join("")}</div>
  </section>`;
  const wrap=document.getElementById("ptWrap"), W=Math.min(box.clientWidth-8,440), H=Math.round(W*1.2), dpr=Math.min(2,window.devicePixelRatio||1);
  wrap.style.width=W+"px"; wrap.style.height=H+"px";
  const P=document.getElementById("ptPaint"), L=document.getElementById("ptLines"); [P,L].forEach(c=>{ c.width=Math.round(W*dpr); c.height=Math.round(H*dpr); });
  const p=P.getContext("2d",{willReadFrequently:true}), l=L.getContext("2d",{willReadFrequently:true});
  const st=paintState={tool:"fill",color:PALETTE[0],size:1,stamp:"⭐",undo:[],hue:0};
  function drawPage(){
    p.setTransform(1,0,0,1,0,0); p.fillStyle="#fff"; p.fillRect(0,0,P.width,P.height); l.setTransform(1,0,0,1,0,0); l.clearRect(0,0,L.width,L.height);
    if(mode==="letter" && !pages.length){ document.getElementById("pgTitle").innerHTML="👨‍👩‍👧 ➕";
      l.save(); l.fillStyle="#999"; l.font=`700 ${P.width*.05}px Fredoka, sans-serif`; l.textAlign="center"; l.fillText("Tap ➕ to add your family",P.width/2,P.height/2); l.restore(); st.undo=[]; return; }
    if(mode==="letter"){ const it=pages[pi], ch=first(it.w);
      document.getElementById("pgTitle").innerHTML=`${fam?"":it.e+" "}${wordHtml(it.w)}${it.sub?` <small style="font-size:.55em;opacity:.85">${it.sub}</small>`:""}`; if(fam) store.set("famPage",pi);
      drawLineArt(l,P.width,P.height,it);
      store.set("colorPage",pi); if(S.auto) setTimeout(()=>sayAll([ch,it.w]),250);
    } else if(lineCanvas){ const s=Math.min(L.width/lineCanvas.width,L.height/lineCanvas.height), dw=lineCanvas.width*s, dh=lineCanvas.height*s;
      l.drawImage(lineCanvas,(L.width-dw)/2,(L.height-dh)/2,dw,dh); }
    st.undo=[]; }
  if(mode==="letter"){
    document.getElementById("rateFile").onchange=async e=>{ const f=e.target.files[0]; e.target.value=""; if(f) await rateColoring(f,pages[pi]); };
    document.querySelectorAll("#setSw button").forEach(b=>b.onclick=()=>{ S.play("tab"); store.set("colorSet",b.dataset.s); renderColor(box,mode); });
    if(fam){ document.getElementById("famPhoto").onclick=()=>photoEditor(pages[pi],()=>{ pages=familyList(); drawPage(); });
      document.getElementById("famName").onclick=()=>nameEditor({...pages[pi]},(at)=>{ if(at!==null&&at!==undefined) store.set("famPage",0); renderColor(box,mode); });
      document.getElementById("famAdd").onclick=()=>nameEditor(null,(at)=>{ store.set("famPage",at||0); renderColor(box,mode); }); }
  }
  if(mode==="letter"){ document.getElementById("pgPrev").onclick=()=>{ pi=(pi-1+pages.length)%pages.length; S.play("tab"); drawPage(); };
    document.getElementById("pgNext").onclick=()=>{ pi=(pi+1)%pages.length; S.play("tab"); drawPage(); }; }
  const pushUndo=()=>{ st.undo.push(p.getImageData(0,0,P.width,P.height)); if(st.undo.length>12) st.undo.shift(); };
  const pos=e=>{ const r=L.getBoundingClientRect(); return [(e.clientX-r.left)*P.width/r.width,(e.clientY-r.top)*P.height/r.height]; };
  function fill(x,y){ x=Math.floor(x); y=Math.floor(y); const w=P.width,h=P.height;
    const pd=p.getImageData(0,0,w,h), ld=l.getImageData(0,0,w,h).data, d=pd.data, i0=(y*w+x)*4; if(ld[i0+3]>90) return false;
    const sr=d[i0],sg=d[i0+1],sb=d[i0+2], c=st.color, nr=parseInt(c.slice(1,3),16), ng=parseInt(c.slice(3,5),16), nb=parseInt(c.slice(5,7),16);
    if(Math.abs(sr-nr)+Math.abs(sg-ng)+Math.abs(sb-nb)<6) return false;
    const same=i=>ld[i+3]<=90 && Math.abs(d[i]-sr)+Math.abs(d[i+1]-sg)+Math.abs(d[i+2]-sb)<60;
    const seen=new Uint8Array(w*h), stack=[x,y];
    while(stack.length){ const yy=stack.pop(), xx=stack.pop(); let xl=xx; while(xl>0 && !seen[yy*w+xl-1] && same((yy*w+xl-1)*4)) xl--;
      let up=false,dn=false;
      for(let X=xl; X<w && !seen[yy*w+X] && same((yy*w+X)*4); X++){ const k=yy*w+X; seen[k]=1; d[k*4]=nr; d[k*4+1]=ng; d[k*4+2]=nb; d[k*4+3]=255;
        if(yy>0){ const u=k-w; if(!seen[u]&&same(u*4)){ if(!up){ stack.push(X,yy-1); up=true; } } else up=false; }
        if(yy<h-1){ const dd=k+w; if(!seen[dd]&&same(dd*4)){ if(!dn){ stack.push(X,yy+1); dn=true; } } else dn=false; } } }
    // paint the anti-aliased edge pixels under the lines too, so no white halo
    for(let k=0;k<w*h;k++){ if(seen[k]) continue; const a=ld[k*4+3]; if(a<=90||a>=250) continue;
      const nx=k%w, ny=(k/w)|0; if((nx>0&&seen[k-1])||(nx<w-1&&seen[k+1])||(ny>0&&seen[k-w])||(ny<h-1&&seen[k+w])){ d[k*4]=nr; d[k*4+1]=ng; d[k*4+2]=nb; } }
    p.putImageData(pd,0,0); return true; }
  let last=null;
  L.onpointerdown=e=>{ L.setPointerCapture(e.pointerId); S.init(); const [x,y]=pos(e);
    if(st.tool==="fill"){ pushUndo(); if(fill(x,y)) S.play("snap"); else st.undo.pop(); return; }
    if(st.tool==="stamp"){ pushUndo(); p.font=`${P.width*.12}px serif`; p.textAlign="center"; p.textBaseline="middle"; p.fillText(st.stamp,x,y); S.play("snap"); return; }
    pushUndo(); last=[x,y]; stroke(x,y,x+.1,y+.1); };
  L.onpointermove=e=>{ if(!last) return; const [x,y]=pos(e); stroke(last[0],last[1],x,y); last=[x,y]; };
  L.onpointerup=L.onpointercancel=()=>{ last=null; };
  function stroke(x0,y0,x1,y1){ const sz=[.018,.035,.06][st.size]*P.width;
    p.lineCap=p.lineJoin="round"; p.lineWidth=st.tool==="eraser"?sz*1.4:sz;
    if(st.tool==="rainbow"){ st.hue=(st.hue+6)%360; p.strokeStyle=`hsl(${st.hue},90%,55%)`; } else p.strokeStyle=st.tool==="eraser"?"#ffffff":st.color;
    p.beginPath(); p.moveTo(x0,y0); p.lineTo(x1,y1); p.stroke(); }
  document.querySelectorAll("#ptTools [data-t]").forEach(b=>b.onclick=()=>{ st.tool=b.dataset.t; S.play("tab");
    document.querySelectorAll("#ptTools [data-t]").forEach(x=>x.classList.toggle("on",x===b)); document.getElementById("ptStamps").hidden=st.tool!=="stamp"; });
  document.getElementById("ptSize").onclick=e=>{ st.size=(st.size+1)%3; e.target.style.fontSize=[12,18,26][st.size]+"px"; S.play("tab"); };
  if(mode==="letter"){
    document.getElementById("ptPrint").onclick=()=>{ S.play("tab"); const m=document.getElementById("ptPrintMenu"); m.hidden=!m.hidden; };
    document.getElementById("ptPrintOne").onclick=()=>{ document.getElementById("ptPrintMenu").hidden=true; printColoring([pages[pi]]); };
    document.getElementById("ptPrintAll").onclick=()=>{ document.getElementById("ptPrintMenu").hidden=true; printColoring(pages); };  // starts with ኣንበሳ / አንበሳ
  }
  document.getElementById("ptUndo").onclick=()=>{ const u=st.undo.pop(); if(u){ p.putImageData(u,0,0); S.play("reset"); } };
  document.getElementById("ptClear").onclick=()=>{ pushUndo(); p.fillStyle="#fff"; p.fillRect(0,0,P.width,P.height); S.play("reset"); };
  document.querySelectorAll("#ptPal button").forEach(b=>b.onclick=()=>{ st.color=b.dataset.c; if(st.tool==="eraser"||st.tool==="stamp"||st.tool==="rainbow"){ st.tool="fill"; document.querySelectorAll("#ptTools [data-t]").forEach(x=>x.classList.toggle("on",x.dataset.t==="fill")); document.getElementById("ptStamps").hidden=true; }
    document.querySelectorAll("#ptPal button").forEach(x=>x.classList.toggle("on",x===b)); S.play("tap"); });
  document.querySelectorAll("#ptStamps button").forEach(b=>b.onclick=()=>{ st.stamp=b.textContent; document.querySelectorAll("#ptStamps button").forEach(x=>x.classList.toggle("on",x===b)); S.play("tap"); });
  document.getElementById("ptSave").onclick=()=>{ const c=document.createElement("canvas"); c.width=P.width; c.height=P.height; const x=c.getContext("2d"); x.drawImage(P,0,0); x.drawImage(L,0,0);
    c.toBlob(async bl=>{ await ART.add({id:Date.now(),kind:mode,blob:bl}); S.play("star"); confetti(); react(true); if(typeof PLAN!=="undefined") PLAN.finished("color"); const b=document.getElementById("ptSave"); if(b){ b.textContent="✓"; setTimeout(()=>{ if(document.getElementById("ptSave")) b.textContent="💾"; },1500); } },"image/png"); };
  const fontReady=document.fonts?document.fonts.load(`900 100px Eth`,FIDEL.join("")):Promise.resolve();
  (fam?fontReady.then(loadFamilyPics).then(()=>{ pages=familyList(); }):fontReady).then(drawPage,drawPage);
}

/* 3. scan a drawing on paper → turn the lines into a colouring page */
function renderScan(box){
  box.innerHTML=`<section class="game"><div class="title-bar">${LANG.tScan}</div>
    <div class="hint" style="margin-top:4px">Draw on paper with a dark pen or crayon, take a photo, then colour it in here</div>
    <div class="scan-hero">🖍️📄➡️📷➡️🎨</div>
    <label class="btn grn wc-cam">📷 ${LANG.takePhoto}<input type="file" accept="image/*" capture="environment" id="scFile" hidden></label>
    <div class="hint" id="scMsg"></div></section>`;
  document.getElementById("scFile").onchange=async e=>{ const f=e.target.files[0]; e.target.value=""; if(!f) return;
    document.getElementById("scMsg").textContent="🔍 …";
    let img; try{ img=await PX.loadImage(f); }catch(err){ document.getElementById("scMsg").textContent="Could not open the photo"; return; }
    const G=PX.toGray(img,1000), m=PX.inkMask(G,0,18), {w,h}=G;
    // remove specks and shadows at the photo edge, thicken the lines a little so colours stay inside
    const {lab,comps}=PX.components(m,w,h); const keep=new Set(comps.filter(c=>c.n>w*h*.00008 && !(c.border && c.n<w*h*.02)).map(c=>c.id));
    const c=document.createElement("canvas"); c.width=w; c.height=h; const x=c.getContext("2d"), im=x.createImageData(w,h);
    for(let y=0;y<h;y++) for(let X=0;X<w;X++){ let on=false; for(let dy=-1;dy<=1&&!on;dy++) for(let dx=-1;dx<=1&&!on;dx++){ const yy=y+dy,xx=X+dx;
        if(yy>=0&&xx>=0&&yy<h&&xx<w){ const q=yy*w+xx; if(m[q]&&keep.has(lab[q])) on=true; } }
      if(on){ const k=(y*w+X)*4; im.data[k]=34; im.data[k+1]=34; im.data[k+2]=34; im.data[k+3]=255; } }
    x.putImageData(im,0,0); renderColor(box,"scan",c); };
}

/* 4. gallery */
async function renderGallery(box){
  const items=await ART.all();
  box.innerHTML=`<section class="game"><div class="title-bar">🖼️</div>
    ${items.length?`<div class="gal">${items.map(a=>`<button class="gal-it" data-id="${a.id}"><img alt=""><span>${a.kind==="write"?`${a.letter} ⭐${a.stars||0}`:a.kind==="cross"?`✏️ ⭐${a.stars||0}`:a.kind==="colorphoto"?`🖍️ ⭐${a.stars||0}`:"🎨"}</span></button>`).join("")}</div>`
      :`<div class="hint" style="margin-top:20px">Nothing saved yet — tap 💾 after painting or checking a letter</div>`}
    <div class="overlay" id="galOv"><div class="card"><button class="close" id="galClose">×</button><img id="galBig" style="max-width:100%;max-height:60vh;border-radius:12px">
      <div class="row" style="margin-top:10px"><button class="btn grn" id="galShare">⤴️ Share</button><button class="btn" id="galDel" style="background:#eee;box-shadow:0 4px 0 #ccc">🗑️</button></div></div></div></section>`;
  const urls=[]; cleanupFns.push(()=>urls.forEach(u=>URL.revokeObjectURL(u)));
  box.querySelectorAll(".gal-it").forEach(b=>{ const a=items.find(x=>x.id==b.dataset.id), u=URL.createObjectURL(a.blob); urls.push(u); b.querySelector("img").src=u;
    b.onclick=()=>{ S.play("open"); const ov=document.getElementById("galOv"); document.getElementById("galBig").src=u; ov.classList.add("open");
      document.getElementById("galShare").onclick=()=>shareBlob(a.blob,`${LANG.short}-${a.id}.${a.blob.type.includes("png")?"png":"jpg"}`);
      document.getElementById("galDel").onclick=async()=>{ await ART.del(a.id); ov.classList.remove("open"); renderGallery(box); }; }; });
  const ov=document.getElementById("galOv"); document.getElementById("galClose").onclick=()=>ov.classList.remove("open"); ov.onclick=e=>{ if(e.target===ov) ov.classList.remove("open"); };
}

/* ---------- ⭐ up to 10 stars in every game ---------- */
const TEN={
  bar(id){ return `<div class="ten" id="${id}">${"<i></i>".repeat(10)}</div>`; },
  // results: array of true (⭐) / false (missed); empty slots for what's left
  show(id,results){ const el=document.getElementById(id); if(!el) return;
    const prevN=+(el.dataset.n||0); el.dataset.n=results.length;
    el.querySelectorAll("i").forEach((s,k)=>{ const r=results[k]; s.className=r===undefined?"":r?"g":"x"; s.textContent=r===undefined?"":r?"⭐":"·"; });
    const last=el.querySelectorAll("i")[results.length-1]; if(!last) return;
    if(results.length>prevN && results[results.length-1]===true && TEN.beeDrop(last)) return;
    last.classList.add("pop"); },
  // Nib the bee flies in and drops the new star
  beeDrop(target){
    try{ if(matchMedia("(prefers-reduced-motion: reduce)").matches) return false; }catch(e){}
    const r=target.getBoundingClientRect(); if(r.top<0||r.bottom>innerHeight||!document.body.animate) return false;
    const b=document.createElement("img"); b.src="bee.png"; b.alt=""; b.className="beefly"; document.body.appendChild(b);
    const tx=r.left+r.width/2-30, ty=Math.max(4,r.top-58), sx=innerWidth+30;
    target.classList.add("wait");
    const an=b.animate([
      {transform:`translate(${sx}px,${ty-90}px) scaleX(-1) rotate(8deg)`},
      {transform:`translate(${tx}px,${ty}px) scaleX(-1) rotate(-4deg)`,offset:.5},
      {transform:`translate(${tx+4}px,${ty-6}px) scaleX(-1) rotate(4deg)`,offset:.62},
      {transform:`translate(-90px,${ty-150}px) scaleX(-1) rotate(-12deg)`}],{duration:1400,easing:"ease-in-out"});
    an.onfinish=()=>b.remove(); setTimeout(()=>b.remove(),2000);
    setTimeout(()=>{ target.classList.remove("wait"); target.classList.add("pop"); },720);
    return true; },
  showCount(id,n){ TEN.show(id,Array.from({length:10},(_,k)=>k<n?true:k<10?false:undefined)); },
  best(game){ return store.get("best_"+game,0); },
  // end-of-round card
  finish(game,stars,onAgain){ if(typeof PLAN!=="undefined") PLAN.finished(game);
    stars=Math.max(0,Math.min(10,Math.round(stars))); const prev=TEN.best(game), isBest=stars>prev; if(isBest) store.set("best_"+game,stars);
    const ov=document.createElement("div"); ov.className="overlay open ten-ov";
    ov.innerHTML=`<div class="card"><div class="ten-big">${stars}<small>/10</small></div>
      <div class="ten-row">${Array.from({length:10},(_,k)=>`<span class="${k<stars?"g":""}" style="animation-delay:${k*.08}s">${k<stars?"⭐":"☆"}</span>`).join("")}</div>
      <div class="feedback"><span class="eth">${stars>=7?PHR.good[0]:stars>=4?PHR.good[PHR.good.length-1]:"💪"}</span> ${stars>=10?"🏆":stars>=7?"🎉":stars>=4?"👍":"Try again!"}</div>
      <div class="hint">${isBest?"🏆 New best!":`🏆 Best: ${Math.max(prev,stars)}/10`}</div>
      <button class="btn grn" style="margin-top:10px">↺ ${LANG.again||"Again"}</button></div>`;
    document.body.appendChild(ov);
    if(stars>=7){ S.play("star"); confetti(); } else S.play("right");
    if(stars>=4) setTimeout(()=>react(true),500);
    const close=()=>{ ov.remove(); if(onAgain) onAgain(); };
    ov.querySelector("button").onclick=()=>{ S.play("reset"); close(); };
    cleanupFns.push(()=>ov.remove());
  }
};

/* picture crossword: crossing words from the animal / body lists */
function makeCrossword(items,want=5,tries=80,rnd=Math.random){
  const pool=items.filter(x=>{ const n=[...x.w].length; return n>=2&&n<=6; });
  let best=null;
  for(let t=0;t<tries;t++){
    const ws=pool.slice().sort(()=>rnd()-.5); const grid=new Map(), placed=[];
    const key=(r,c)=>r+","+c;
    const can=(ch,r,c,dr,dc)=>{ const n=ch.length; if(grid.has(key(r-dr,c-dc))||grid.has(key(r+dr*n,c+dc*n))) return false; let cross=0;
      for(let i=0;i<n;i++){ const R=r+dr*i,C=c+dc*i, g=grid.get(key(R,C));
        if(g){ if(g.ch!==ch[i]||g.dir===(dr?"v":"h")||g.dir==="x") return false; cross++; }
        else { if(grid.has(key(R+dc,C+dr))||grid.has(key(R-dc,C-dr))) return false; } }
      return placed.length===0 || cross>0; };
    const put=(it,ch,r,c,dr,dc)=>{ for(let i=0;i<ch.length;i++){ const k=key(r+dr*i,c+dc*i), g=grid.get(k); grid.set(k,g?{ch:ch[i],dir:"x"}:{ch:ch[i],dir:dr?"v":"h"}); } placed.push({it,ch,r,c,dir:dr?"v":"h"}); };
    const w0=ws.shift(); put(w0,[...w0.w],0,0,0,1);
    for(const it of ws){ if(placed.length>=want) break; const ch=[...it.w], opts=[];
      for(const [k,g] of grid){ if(g.dir==="x") continue; const [R,C]=k.split(",").map(Number);
        ch.forEach((x,j)=>{ if(x!==g.ch) return; const dr=g.dir==="h"?1:0, dc=1-dr; const r=R-dr*j, c=C-dc*j; if(can(ch,r,c,dr,dc)) opts.push([r,c,dr,dc]); }); }
      if(opts.length){ const o=opts[Math.floor(rnd()*opts.length)]; put(it,ch,...o); } }
    let r0=1e9,c0=1e9,r1=-1e9,c1=-1e9; for(const k of grid.keys()){ const [r,c]=k.split(",").map(Number); r0=Math.min(r0,r); c0=Math.min(c0,c); r1=Math.max(r1,r); c1=Math.max(c1,c); }
    const R=r1-r0+1, C=c1-c0+1; if(R>8||C>8) continue;
    const score=placed.length*100-R*C;
    if(!best||score>best.score) best={score,R,C,words:placed.map(p=>({...p,r:p.r-r0,c:p.c-c0})),cells:[...grid].map(([k,g])=>{ const [r,c]=k.split(",").map(Number); return {r:r-r0,c:c-c0,ch:g.ch,x:g.dir==="x"}; })};
  }
  return best;
}

/* layout of the printed sheet (mm): a 170 mm board with 4 black corner squares; the grid sits inside */
const CW={BOARD:170,MK:12,GRID0:22,GRID:126};
CW.cell=p=>Math.min(26,CW.GRID/Math.max(p.R,p.C));
CW.origin=p=>{ const cs=CW.cell(p); return [CW.GRID0+(CW.GRID-cs*p.C)/2, CW.GRID0+(CW.GRID-cs*p.R)/2]; };
CW.toUnit=(x,y)=>{ const a=CW.MK/2, b=CW.BOARD-CW.MK/2; return [(x-a)/(b-a),(y-a)/(b-a)]; };
function cwNumbers(p){ const nums=new Map(); let n=0; p.words.slice().sort((a,b)=>a.r-b.r||a.c-b.c).forEach(w=>{ const k=w.r+","+w.c; if(!nums.has(k)) nums.set(k,++n); w.n=nums.get(k); }); return nums; }
function cwPuzzle(fresh){ let p=store.get("cross",null);
  if(!p||fresh){ const lv=LV(), all=ANIMALS.concat(BODY).filter(x=>[...x.w].length<=lv.cwMaxLen);
    let pool=all; if(typeof FOCUS!=="undefined"&&FOCUS){ const mine=all.filter(x=>[...x.w].some(c=>inFocus(c))); pool=mine.concat(shuffle(all.filter(x=>!mine.includes(x))).slice(0,Math.max(4,lv.cwWords+2-mine.length))); }
    p=makeCrossword(pool,lv.cwWords,120);
    p.words=p.words.map(w=>({w:w.it.w,e:w.it.e,r:w.r,c:w.c,dir:w.dir,len:w.ch.length}));
    // give away some letters for younger players (never all letters of a word)
    p.cells.forEach(c=>{ if(!c.x && Math.random()<lv.cwPrefill) c.pre=true; });
    p.words.forEach(w=>{ const cs=p.cells.filter(c=>w.dir==="h"?(c.r===w.r&&c.c>=w.c&&c.c<w.c+w.len):(c.c===w.c&&c.r>=w.r&&c.r<w.r+w.len));
      if(cs.every(c=>c.x||c.pre)){ const f=cs.find(c=>c.pre); if(f) f.pre=false; } });
    p.id=Date.now()%100000; store.set("cross",p); }
  cwNumbers(p); return p; }
function cwGridHtml(p,cls,fill){ const cs=100/Math.max(p.R,p.C), nums=cwNumbers(p);
  return `<div class="${cls}" style="aspect-ratio:${p.C}/${p.R}">${p.cells.map(c=>`<div class="cw-c ${c.x||c.pre?"pre":""}" style="left:${c.c*100/p.C}%;top:${c.r*100/p.R}%;width:${100/p.C}%;height:${100/p.R}%">
    ${nums.has(c.r+","+c.c)?`<b>${nums.get(c.r+","+c.c)}</b>`:""}<span>${fill?fill(c):(c.x||c.pre?c.ch:"")}</span></div>`).join("")}</div>`; }
function cwClues(p){ return p.words.slice().sort((a,b)=>a.n-b.n).map(w=>`<div class="cw-clue" data-w="${w.w}"><b>${w.n}</b> ${w.dir==="h"?"➡️":"⬇️"} <span class="em">${w.e}</span> <i>${"□".repeat(w.len)}</i></div>`).join(""); }

function renderCross(box){
  const p=cwPuzzle(false);
  box.innerHTML=`<section class="game"><div class="title-bar">${LANG.crossTitle}</div>
    <div class="hint" style="margin-top:4px">Print it, write the words, then take a photo of the whole sheet to get your stars</div>
    ${cwGridHtml(p,"cw-grid")}
    <div class="cw-clues">${cwClues(p)}</div>
    <div class="row" style="margin-top:10px"><button class="btn" id="cwPrint">🖨️</button>
      <label class="btn grn wc-cam">📷 ${LANG.takePhoto}<input type="file" accept="image/*" capture="environment" id="cwFile" hidden></label>
      <button class="btn alt" id="cwNew">🎲</button></div>
    <div id="cwResult"></div></section>`;
  box.querySelectorAll(".cw-clue").forEach(c=>c.onclick=()=>say(c.dataset.w));
  document.getElementById("cwNew").onclick=()=>{ S.play("reset"); cwPuzzle(true); renderCross(box); };
  document.getElementById("cwPrint").onclick=()=>printCross(p);
  document.getElementById("cwFile").onchange=async e=>{ const f=e.target.files[0]; e.target.value=""; if(f) await scoreCross(f,p); };
}
function crossHtml(p){
  const cs=CW.cell(p), [ox,oy]=CW.origin(p), nums=cwNumbers(p), B=CW.BOARD, M=CW.MK;
  return `<div class="cw-sheet"><div class="cw-head"><span class="cw-t">${LANG.crossTitle}</span><span>${LANG.nameLine}: ________________ &nbsp; #${p.id}</span></div>
    <div class="cw-board" style="width:${B}mm;height:${B}mm">
      ${[[0,0],[B-M,0],[0,B-M],[B-M,B-M]].map(([x,y])=>`<div class="cw-mk" style="left:${x}mm;top:${y}mm;width:${M}mm;height:${M}mm"></div>`).join("")}
      ${p.cells.map(c=>`<div class="cw-pc" style="left:${ox+c.c*cs}mm;top:${oy+c.r*cs}mm;width:${cs}mm;height:${cs}mm;font-size:${cs*.62}mm">
        ${nums.has(c.r+","+c.c)?`<b style="font-size:${Math.max(3,cs*.16)}mm">${nums.get(c.r+","+c.c)}</b>`:""}${c.x||c.pre?c.ch:""}</div>`).join("")}
    </div>
    <div class="cw-pclues">${p.words.slice().sort((a,b)=>a.n-b.n).map(w=>`<div><b>${w.n}</b> ${w.dir==="h"?"➡":"⬇"} <span>${w.e}</span></div>`).join("")}</div></div>`; }
function printCross(p){
  let el=document.getElementById("printSheet"); if(!el){ el=document.createElement("div"); el.id="printSheet"; document.body.appendChild(el); }
  el.innerHTML=crossHtml(p);
  document.body.classList.add("printing"); endPrintingLater(); setTimeout(()=>{ try{ window.print(); }catch(e){} },300);
}
/* --- reading the photo of a filled-in sheet --- */
function solve8(A,b){ const n=8; for(let i=0;i<n;i++){ let m=i; for(let r=i+1;r<n;r++) if(Math.abs(A[r][i])>Math.abs(A[m][i])) m=r; [A[i],A[m]]=[A[m],A[i]]; [b[i],b[m]]=[b[m],b[i]];
    for(let r=i+1;r<n;r++){ const f=A[r][i]/A[i][i]; for(let c=i;c<n;c++) A[r][c]-=f*A[i][c]; b[r]-=f*b[i]; } }
  const x=Array(n).fill(0); for(let i=n-1;i>=0;i--){ let s=b[i]; for(let c=i+1;c<n;c++) s-=A[i][c]*x[c]; x[i]=s/A[i][i]; } return x; }
function homography(src,dst){ const A=[],b=[]; for(let i=0;i<4;i++){ const [u,v]=src[i],[x,y]=dst[i];
    A.push([u,v,1,0,0,0,-u*x,-v*x]); b.push(x); A.push([0,0,0,u,v,1,-u*y,-v*y]); b.push(y); }
  const h=solve8(A,b); return (u,v)=>{ const w=h[6]*u+h[7]*v+1; return [(h[0]*u+h[1]*v+h[2])/w,(h[3]*u+h[4]*v+h[5])/w]; }; }
function findMarkers(G){ const {w,h}=G, m=PX.inkMask(G,0,30), {comps}=PX.components(m,w,h), minS=Math.min(w,h)*.025;
  const cand=comps.filter(c=>{ const bw=c.x1-c.x0+1, bh=c.y1-c.y0+1; return bw>minS&&bh>minS&&bw/bh>.55&&bw/bh<1.8&&c.n/(bw*bh)>.72; })
    .sort((a,b)=>b.n-a.n).slice(0,14).map(c=>({x:(c.x0+c.x1)/2,y:(c.y0+c.y1)/2,n:c.n,fill:c.n/((c.x1-c.x0+1)*(c.y1-c.y0+1))}));
  if(cand.length<4) return null; let best=null;
  for(let a=0;a<cand.length;a++) for(let b=a+1;b<cand.length;b++) for(let c=b+1;c<cand.length;c++) for(let d=c+1;d<cand.length;d++){
    const q=[cand[a],cand[b],cand[c],cand[d]], ns=q.map(z=>z.n), sizeVar=Math.max(...ns)/Math.min(...ns);
    const tl=q.reduce((p,z)=>z.x+z.y<p.x+p.y?z:p), br=q.reduce((p,z)=>z.x+z.y>p.x+p.y?z:p), tr=q.reduce((p,z)=>z.x-z.y>p.x-p.y?z:p), bl=q.reduce((p,z)=>z.y-z.x>p.y-p.x?z:p);
    if(new Set([tl,tr,bl,br]).size<4) continue;
    const dd=(p,r)=>Math.hypot(p.x-r.x,p.y-r.y), sides=[dd(tl,tr),dd(tr,br),dd(br,bl),dd(bl,tl)], ratio=Math.max(...sides)/Math.min(...sides);
    if(ratio>2.2) continue; const area=dd(tl,br)*dd(tr,bl);
    // the 4 squares must look like a rectangle seen at an angle: the two diagonals meet near their middles
    const mid=Math.hypot((tl.x+br.x)/2-(tr.x+bl.x)/2,(tl.y+br.y)/2-(tr.y+bl.y)/2)/Math.sqrt(area); if(mid>.12) continue;
    const solid=q.reduce((s,z)=>s+z.fill,0)/4;
    const score=area*solid**4/(sizeVar*sizeVar*ratio*(1+mid*20)); if(!best||score>best.score) best={score,pts:[tl,tr,bl,br]}; }
  return best&&best.pts; }
function sampleCell(G,H,x0,y0,cs,P=96,mg=.17){ const c=new Float32Array(P*P);
  for(let j=0;j<P;j++) for(let i=0;i<P;i++){ const [u,v]=CW.toUnit(x0+cs*(mg+(1-2*mg)*(i+.5)/P), y0+cs*(mg+(1-2*mg)*(j+.5)/P)); let [x,y]=H(u,v);
    x=Math.max(0,Math.min(G.w-1.001,x)); y=Math.max(0,Math.min(G.h-1.001,y)); const X=x|0,Y=y|0,fx=x-X,fy=y-Y,g=G.g;
    c[j*P+i]=g[Y*G.w+X]*(1-fx)*(1-fy)+g[Y*G.w+X+1]*fx*(1-fy)+g[(Y+1)*G.w+X]*(1-fx)*fy+g[(Y+1)*G.w+X+1]*fx*fy; }
  return c; }
function readCell(c,P,target){
  const sorted=Array.from(c).sort((a,b)=>a-b), paper=sorted[Math.floor(P*P*.8)], m=new Uint8Array(P*P);
  for(let i=0;i<P*P;i++) m[i]= c[i]<paper*.7 && c[i]<paper-35 ? 1:0;
  const {lab,comps}=PX.components(m,P,P);
  const keep=comps.filter(k=>{ const bw=k.x1-k.x0+1, bh=k.y1-k.y0+1; if(k.n<P*P*.004) return false; if((bw>P*.85&&bh<P*.14)||(bh>P*.85&&bw<P*.14)) return false; return true; });
  const inkN=keep.reduce((s,k)=>s+k.n,0); if(inkN<P*P*.012) return {empty:true,ok:false};
  const ids=new Set(keep.map(k=>k.id)), mm=new Uint8Array(P*P); let x0=P,y0=P,x1=0,y1=0;
  for(let i=0;i<P*P;i++) if(ids.has(lab[i])){ mm[i]=1; const x=i%P,y=(i/P)|0; if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
  const N=PX.N, b=PX.normalize(mm,P,P,{x0,y0,x1,y1},N), r=PX.rank(PX.prepare(b,N),target);
  const b0=r.list[0], sameRow=rowOf(b0.ch)&&rowOf(target)&&rowOf(b0.ch).b===rowOf(target).b;
  // kind marking: also accept a very close shape from the same letter family (e.g. ሳ / ሰ)
  return {ok: r.pos===0 || (r.pos<=2 && r.d<=b0.d*1.15) || (sameRow && r.d<=b0.d*1.25), mask:b, best:b0.ch}; }
async function scoreCross(file,p){
  const out=document.getElementById("cwResult"); out.innerHTML=`<div class="hint">🔍 …</div>`; S.init();
  let img; try{ img=await PX.loadImage(file); }catch(e){ out.innerHTML=`<div class="hint">Could not open the photo</div>`; return; }
  await PX.loadFonts();
  const G=PX.toGray(img,1600), mk=findMarkers(G);
  if(!mk){ out.innerHTML=`<div class="hint">I can't find the 4 black corner squares ⬛ — take the photo from above with the whole sheet in view</div>`; react(false); return; }
  const a=CW.MK/2, H=homography([[0,0],[1,0],[0,1],[1,1]],mk.map(z=>[z.x,z.y])), cs=CW.cell(p), [ox,oy]=CW.origin(p);
  const blanks=p.cells.filter(c=>!c.x&&!c.pre), res=new Map(); let good=0;
  for(const c of blanks){ const P=96, patch=sampleCell(G,H,ox+c.c*cs,oy+c.r*cs,cs,P), r=readCell(patch,P,c.ch); res.set(c.r+","+c.c,r); if(r.ok) good++; if(typeof PLAN!=="undefined") PLAN.record(c.ch,r.ok); }
  const stars=Math.round(10*good/blanks.length);
  out.innerHTML=`${TEN.bar("cwTen")}<div class="wc-stars">${stars}/10</div>
    ${cwGridHtml(p,"cw-grid cw-res",c=>c.x||c.pre?c.ch:`<em class="${res.get(c.r+","+c.c).ok?"ok":"no"}">${c.ch}</em>`)}
    <div class="hint">✅ ${good} / ${blanks.length}</div>
    <div class="row" style="margin-top:8px"><button class="btn" id="cwSave">💾</button></div>`;
  TEN.showCount("cwTen",stars);
  document.getElementById("cwSave").onclick=()=>{ const c=document.createElement("canvas"); c.width=img.width; c.height=img.height; c.getContext("2d").drawImage(img,0,0);
    c.toBlob(async bl=>{ await ART.add({id:Date.now(),kind:"cross",stars,blob:bl}); S.play("snap"); document.getElementById("cwSave").textContent="✓"; },"image/jpeg",.85); };
  TEN.finish("cross",stars,null);
}
