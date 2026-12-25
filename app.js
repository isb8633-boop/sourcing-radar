
(function(){
  "use strict";
  var COLL={tw:"days",kr:"days_kr"};
  var region="tw", data={tw:[],kr:[]}, idxBy={tw:0,kr:0};
  var KR_LABEL={none:"한국 판매 못 찾음",exists:"한국에 이미 있음",unknown:"한국 판매 미확인"};
  var EV_LABEL={direct:"SNS 직접 근거 있음",indirect:"간접 근거만 있음",none:"SNS 근거 확인 못 함"};
  var LS_KEY="sourcing-radar-picks-v1";

  var days=[], picks={}, today=null, idx=0;
  var $=function(id){return document.getElementById(id)};
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=String(text);return e}
  function safeUrl(u){return typeof u==="string"&&u.indexOf("https://")===0?u:null}
  function host(u){try{return new URL(u).hostname.replace(/^www\./,"")}catch(e){return""}}
  function kstDate(){
    var p=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
    return p;
  }
  function loadLocal(){try{return JSON.parse(localStorage.getItem(LS_KEY)||"{}")||{}}catch(e){return{}}}
  function saveLocal(){try{localStorage.setItem(LS_KEY,JSON.stringify(picks))}catch(e){}}

  /* ---------- 데이터 ---------- */
  function pickDay(list){
    var t=kstDate();
    var sorted=list.slice().sort(function(a,b){return a.date<b.date?1:-1});
    for(var i=0;i<sorted.length;i++){if(sorted[i].date<=t)return sorted[i]}
    return sorted[0]||null;
  }
  function firstUndecided(){
    if(!today)return 0;
    for(var i=0;i<today.items.length;i++){if(!picks[today.items[i].id])return i}
    return today.items.length;
  }
  async function load(name){
    var r=await fetch("data/"+name+".json",{cache:"no-store"});
    if(!r.ok)throw new Error("load");
    var a=await r.json();
    return (Array.isArray(a)?a:[]).filter(function(d){return d&&d.date&&Array.isArray(d.items)});
  }
  async function boot(){
    picks=loadLocal();
    try{
      var res=await Promise.all([load("tw"),load("kr")]);
      data.tw=res[0];data.kr=res[1];loaded=true;
      setRegion(region);renderSaved();
    }catch(e){
      showStatus("카드를 불러오지 못했습니다. 잠시 뒤 페이지를 다시 열어 주세요.");
    }
  }
  var loaded=false;
  function setRegion(r){
    region=r;days=data[r];today=pickDay(days);review=false;
    $("date-label").textContent=today?today.date:"";
    if(!loaded)return;
    if(!today){setMode("list");renderList();return}
    idx=firstUndecided();setMode("list");renderList();
  }
  function savePick(item,decision,reason){
    picks[item.id]={itemId:item.id,region:region,date:today.date,name:item.name_ko||"",decision:decision,at:new Date().toISOString()};
    saveLocal();
  }

  /* ---------- 릴스와 영상 임베드 (공식 임베드만 사용) ---------- */
  var IG=/^https:\/\/www\.instagram\.com\/(reel|p)\/([A-Za-z0-9_-]{5,20})\/?$/;
  var YT=/^https:\/\/(?:www\.youtube\.com\/(?:shorts\/|watch\?v=)|youtu\.be\/)([A-Za-z0-9_-]{11})$/;
  var igLoading=false;
  function igProcess(){
    if(window.instgrm&&window.instgrm.Embeds){window.instgrm.Embeds.process();return}
    if(igLoading)return;igLoading=true;
    var s=document.createElement("script");s.async=true;s.src="https://www.instagram.com/embed.js";
    s.onload=function(){if(window.instgrm)window.instgrm.Embeds.process()};
    document.body.appendChild(s);
  }
  function buildEmbed(u){
    var m;
    if(typeof u!=="string")return null;
    if((m=IG.exec(u))){
      var link="https://www.instagram.com/"+m[1]+"/"+m[2]+"/";
      var box=el("div","embed");
      var bq=el("blockquote","instagram-media");
      bq.setAttribute("data-instgrm-permalink",link);bq.setAttribute("data-instgrm-version","14");
      var a=el("a",null,"인스타그램에서 릴스 보기 ↗");a.href=link;a.target="_blank";a.rel="noopener noreferrer";
      bq.appendChild(a);box.appendChild(bq);box.dataset.ig="1";
      return box;
    }
    if((m=YT.exec(u))){
      var b=el("div","embed");var f=document.createElement("iframe");
      f.className=u.indexOf("/shorts/")>0?"yt tall":"yt";
      f.src="https://www.youtube-nocookie.com/embed/"+m[1]+"?playsinline=1&rel=0";f.loading="lazy";f.title="영상";
      f.referrerPolicy="strict-origin-when-cross-origin";
      f.setAttribute("allow","encrypted-media; picture-in-picture; fullscreen");f.setAttribute("allowfullscreen","");
      b.appendChild(f);return b;
    }
    return null;
  }

  /* ---------- 오늘 화면 ---------- */
  var catFilter="";
  function setMode(m){$("list-mode").hidden=m!=="list";$("deck-mode").hidden=m!=="deck"}
  function renderList(){
    var rank=$("rank"),pills=$("pills");rank.textContent="";pills.textContent="";
    if(!today){$("summary").textContent="아직 올라온 카드가 없습니다. 내일 아침에 다시 확인해 주세요.";$("btn-start").hidden=true;return}
    $("btn-start").hidden=false;
    var d=0,n=0;today.items.forEach(function(it){if(it.evidence_level==="direct")d++;else n++});
    var s=$("summary");s.textContent="";
    s.appendChild(el("b",null,"오늘 새로 뜨는 것 "+today.items.length+"개"));
    s.appendChild(document.createTextNode(" · SNS 직접 근거 "+d+"개, 간접 근거 "+n+"개"));
    if(today.note){var nt=el("li","lnote",today.note);rank.appendChild(nt)}
    var cats=[];today.items.forEach(function(it){if(it.category&&cats.indexOf(it.category)<0)cats.push(it.category)});
    if(cats.indexOf(catFilter)<0)catFilter="";
    if(cats.length>1){[""].concat(cats).forEach(function(c){
      var b=el("button",null,c||"전체");b.type="button";b.setAttribute("aria-pressed",c===catFilter?"true":"false");
      b.addEventListener("click",function(){catFilter=c;renderList()});pills.appendChild(b);
    })}
    today.items.forEach(function(it,i){
      if(catFilter&&it.category!==catFilter)return;
      var li=el("li","feed");
      var lv=EV_LABEL[it.evidence_level]?it.evidence_level:"none";
      var emb=buildEmbed(it.embed_url);
      function openDetail(){idx=i;review=true;setMode("deck");renderToday()}
      var head=el("div","fb");
      var top=el("div","ft");
      top.appendChild(el("span","n",pad(i+1)));
      if(it.category)top.appendChild(el("span","cat",it.category));
      top.appendChild(el("span","badge "+lv,it.metric||(lv==="direct"?"직접 근거":lv==="indirect"?"간접 근거":"근거 없음")));
      var liked=picks[it.id]&&picks[it.id].decision==="like";
      var heart=el("button","heart",liked?"♥":"♡");heart.type="button";
      heart.setAttribute("aria-pressed",liked?"true":"false");heart.setAttribute("aria-label",liked?"관심 해제":"관심에 담기");
      heart.addEventListener("click",function(){
        var on=!(picks[it.id]&&picks[it.id].decision==="like");
        picks[it.id]={itemId:it.id,region:region,date:today.date,name:it.name_ko||"",decision:on?"like":"pass",at:new Date().toISOString()};
        saveLocal();
        heart.textContent=on?"♥":"♡";heart.setAttribute("aria-pressed",on?"true":"false");heart.setAttribute("aria-label",on?"관심 해제":"관심에 담기");
        renderSaved();
      });
      top.appendChild(heart);
      head.appendChild(top);
      var open=el("button","open",it.name_ko||"");open.type="button";open.addEventListener("click",openDetail);
      head.appendChild(open);
      var row=el("div","fs");
      var links=[];
      (it.sources||[]).forEach(function(x){var u=safeUrl(x&&x.url);if(u)links.push({t:"출처 열기",u:u})});
      var eu=safeUrl(it.embed_url);if(emb&&eu)links.push({t:"영상 원본",u:eu});
      links.slice(0,3).forEach(function(l){
        var a=el("a","src");a.href=l.u;a.target="_blank";a.rel="noopener noreferrer";
        a.appendChild(el("span",null,l.t+" ↗"));a.appendChild(el("small",null,host(l.u)));row.appendChild(a);
      });
      if(!links.length)row.appendChild(el("p","nosrc","열 수 있는 출처 링크가 없습니다."));
      head.appendChild(row);
      li.appendChild(head);
      if(emb){li.appendChild(emb)}
      else{
        var po=el("div","poster "+lv);
        po.appendChild(el("span","pn",pad(i+1)));
        po.appendChild(el("span","pm",it.metric||EV_LABEL[lv]));
        po.appendChild(el("span","ps","올릴 수 있는 영상을 찾지 못했습니다. 위 출처에서 확인하세요."));
        li.appendChild(po);
      }
      var foot=el("div","fb");
      if(it.why)foot.appendChild(el("p","fw",it.why));
      if(emb&&it.embed_note)foot.appendChild(el("p","fnote",it.embed_note));
      var more=el("button","more","근거와 자세한 내용 보기");more.type="button";more.addEventListener("click",openDetail);
      foot.appendChild(more);
      li.appendChild(foot);
      rank.appendChild(li);
    });
    if(rank.querySelector("[data-ig]"))igProcess();
  }
  function showStatus(msg){
    var deck=$("deck");deck.textContent="";
    var p=el("div","panel");p.appendChild(el("p",null,msg));deck.appendChild(p);
    $("actions").hidden=true;$("hint").hidden=true;
  }
  function renderProgress(){
    var bar=$("progress");bar.textContent="";
    if(!today)return;
    today.items.forEach(function(it,i){
      var s=el("i");var p=picks[it.id];
      if(p)s.className=p.decision==="like"?"like":"pass";else if(i===idx)s.className="now";
      bar.appendChild(s);
    });
  }
  function pad(n){return n<10?"0"+n:""+n}
  function buildCard(it,n,total){
    var c=el("article","card");c.setAttribute("aria-label",it.name_ko||"카드");
    c.appendChild(el("span","stamp","관심"));
    var meta=el("div","meta");
    meta.appendChild(el("span","num",pad(n)+" / "+pad(total)));
    if(it.category)meta.appendChild(el("span","cat",it.category));
    c.appendChild(meta);
    c.appendChild(el("h2",null,it.name_ko||""));
    if(it.name_orig)c.appendChild(el("p","orig",it.name_orig));
    var emb=buildEmbed(it.embed_url);if(emb)c.appendChild(emb);
    if(emb&&it.embed_note)c.appendChild(el("p","fnote",it.embed_note));
    var src=el("div","sources");var count=0;
    var eu2=safeUrl(it.embed_url);
    (it.sources||[]).concat(emb&&eu2?[{label:"영상 원본",url:eu2}]:[]).forEach(function(s){
      var u=safeUrl(s&&s.url);if(!u)return;
      var a=el("a","src");a.href=u;a.target="_blank";a.rel="noopener noreferrer";
      a.appendChild(el("span",null,(s.label||"원본 보기")+" ↗"));
      a.appendChild(el("small",null,host(u)));
      src.appendChild(a);count++;
    });
    if(!count)src.appendChild(el("p","nosrc","열 수 있는 출처 링크가 없습니다."));
    c.appendChild(src);
    if(it.why)c.appendChild(el("p","why",it.why));
    var lv=EV_LABEL[it.evidence_level]?it.evidence_level:"none";
    var ev=el("div","ev "+lv);
    ev.appendChild(el("span","lab",EV_LABEL[lv]));
    if(it.evidence)ev.appendChild(el("p",null,it.evidence));
    if(it.evidence_date)ev.appendChild(el("span","when","근거 날짜 "+it.evidence_date));
    c.appendChild(ev);
    var dl=el("dl","facts");
    function add(k,v,cls){if(!v)return;var d=el("div",cls||null);d.appendChild(el("dt",null,k));d.appendChild(el("dd",null,v));dl.appendChild(d)}
    add("가격",it.price);
    if(region==="tw")add("한국 판매",it.kr_note||KR_LABEL[it.kr_status]||KR_LABEL.unknown);
    add("콘텐츠",it.content_idea);
    add("규제 확인",it.regulation,"warn");
    if(dl.children.length)c.appendChild(dl);
    return c;
  }
  function renderToday(){
    $("date-label").textContent=today?today.date:"";
    renderProgress();
    var deck=$("deck");deck.textContent="";
    if(!today)return;
    var total=today.items.length;
    if(idx>=total){renderDone();return}
    if(idx+1<total){var back=buildCard(today.items[idx+1],idx+2,total);back.classList.add("back");back.setAttribute("aria-hidden","true");deck.appendChild(back)}
    var card=buildCard(today.items[idx],idx+1,total);
    deck.appendChild(card);attachDrag(card);
    if(card.querySelector("[data-ig]"))igProcess();
    $("actions").hidden=false;$("hint").hidden=false;
  }
  function renderDone(){
    var deck=$("deck");
    var likes=today.items.filter(function(it){return picks[it.id]&&picks[it.id].decision==="like"}).length;
    var p=el("div","panel");
    p.appendChild(el("h2",null,"오늘 "+today.items.length+"개를 모두 봤습니다"));
    p.appendChild(el("p",null,"관심 "+likes+"개를 골랐습니다. 내일 아침에 새 카드가 올라옵니다."));
    if(today.note)p.appendChild(el("p","small",today.note));
    var b=el("button","btn","관심 목록 보기");b.type="button";b.addEventListener("click",function(){show("saved")});p.appendChild(b);
    var r=el("button","btn","처음부터 다시 보기");r.type="button";
    r.addEventListener("click",function(){idx=0;review=true;renderToday()});p.appendChild(r);
    deck.appendChild(p);
    $("actions").hidden=true;$("hint").hidden=true;
  }
  var review=false;
  function decide(decision){
    if(!today||idx>=today.items.length)return;
    var it=today.items[idx];
    commit(it,decision,"");
  }
  var busy=false;
  function commit(it,decision,reason,vx){
    if(busy)return;
    var deck=$("deck");
    var card=deck.querySelector(".card:not(.back)"),back=deck.querySelector(".card.back");
    savePick(it,decision,reason);
    function next(){busy=false;idx=review?idx+1:firstUndecided();renderToday();renderSaved()}
    var reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
    if(!card||reduce){next();return}
    busy=true;
    var dir=decision==="like"?1:-1;
    card.classList.remove("drag");card.classList.add("settle","out");
    card.style.transform="translateX("+(dir*(deck.clientWidth+80))+"px) rotate("+(dir*10)+"deg)";
    card.style.opacity="0";
    if(back){back.classList.add("settle");back.style.transform="none";back.style.opacity="1"}
    setTimeout(next,400);
  }
  function attachDrag(card){
    var sx=0,sy=0,dx=0,active=false,locked=null,vx=0,lastX=0,lastT=0;
    card.addEventListener("pointerdown",function(e){
      if(e.target.closest("a"))return;
      if(busy)return;
      sx=e.clientX;sy=e.clientY;dx=0;active=true;locked=null;vx=0;lastX=0;lastT=performance.now();
    });
    card.addEventListener("pointermove",function(e){
      if(!active)return;
      var mx=e.clientX-sx,my=e.clientY-sy;
      if(locked===null&&(Math.abs(mx)>8||Math.abs(my)>8)){
        locked=Math.abs(mx)>Math.abs(my)?"x":"y";
        if(locked==="x"){card.classList.add("drag");card.classList.remove("settle");try{card.setPointerCapture(e.pointerId)}catch(err){}}
      }
      if(locked!=="x")return;
      dx=mx;
      var now=performance.now();vx=(mx-lastX)/Math.max(1,now-lastT);lastX=mx;lastT=now;
      card.style.transform="translateX("+dx+"px) translateY("+(Math.abs(dx)/30)+"px) rotate("+(dx/28)+"deg)";
      card.querySelector(".stamp").style.opacity=dx>0?Math.min(1,dx/80):0;
      var back=card.parentNode.querySelector(".card.back");
      if(back){var k=Math.min(1,Math.abs(dx)/160);back.classList.remove("settle");back.style.transform="translateY("+(14*(1-k))+"px) scale("+(.94+.06*k)+")";back.style.opacity=String(.55+.45*k)}
    });
    function end(){
      if(!active)return;active=false;
      if(locked!=="x")return;
      card.classList.remove("drag");card.classList.add("settle");
      if(dx>90||(dx>30&&vx>.5))decide("like");
      else if(dx<-90||(dx<-30&&vx<-.5))decide("pass");
      else resetCard(card);
    }
    card.addEventListener("pointerup",end);
    card.addEventListener("pointercancel",end);
  }
  function resetCard(card){
    card.style.transform="";
    card.querySelector(".stamp").style.opacity=0;
    var back=card.parentNode&&card.parentNode.querySelector(".card.back");
    if(back){back.classList.add("settle");back.style.transform="";back.style.opacity=""}
  }

  /* ---------- 관심 목록 ---------- */
  function renderSaved(){
    var list=$("saved-list");list.textContent="";
    var rows=[],seen={};
    ["tw","kr"].forEach(function(rg){data[rg].forEach(function(d){
      d.items.forEach(function(it){var p=picks[it.id];if(seen[it.id])return;seen[it.id]=1;if(p&&p.decision==="like")rows.push({d:d.date,it:it,rg:rg==="tw"?"대만":"한국"})});
    })});
    rows.sort(function(a,b){return a.d<b.d?1:-1});
    if(!rows.length){
      var p=el("div","panel");
      p.appendChild(el("h2",null,"아직 고른 제품이 없습니다"));
      p.appendChild(el("p",null,"대만과 한국 카드에서 오른쪽으로 넘긴 것이 여기에 모입니다."));
      list.appendChild(p);return;
    }
    rows.forEach(function(r){
      var row=el("div","row");
      row.appendChild(el("div","t",r.it.name_ko||""));
      row.appendChild(el("div","s",[r.rg,r.d,r.it.category,r.it.price].filter(Boolean).join(" · ")));
      var s=(r.it.sources||[]).map(function(x){return safeUrl(x&&x.url)}).filter(Boolean)[0];
      if(s){var a=el("a",null,"원본 페이지 열기 ↗");a.href=s;a.target="_blank";a.rel="noopener noreferrer";row.appendChild(a)}
      list.appendChild(row);
    });
  }
  $("copy-saved").addEventListener("click",function(){
    var lines=[],seen={};
    ["tw","kr"].forEach(function(rg){data[rg].forEach(function(d){d.items.forEach(function(it){
      var p=picks[it.id];if(seen[it.id])return;seen[it.id]=1;if(!p||p.decision!=="like")return;
      var s=(it.sources||[]).map(function(x){return safeUrl(x&&x.url)}).filter(Boolean)[0]||"";
      lines.push((rg==="tw"?"[대만] ":"[한국] ")+d.date+" "+(it.name_ko||"")+" "+s);
    })})});
    var btn=$("copy-saved");
    if(!lines.length){btn.textContent="아직 고른 것이 없습니다";return}
    navigator.clipboard.writeText(lines.join("\n")).then(function(){btn.textContent="복사했습니다. 메신저에 붙여 넣으세요"},function(){btn.textContent="복사하지 못했습니다"});
  });

  /* ---------- 탭 ---------- */
  var VIEWS=["tw","kr","saved"];
  function show(v){
    if(VIEWS.indexOf(v)<0)v="tw";
    VIEWS.forEach(function(n){$("tab-"+n).setAttribute("aria-selected",n===v?"true":"false")});
    $("view-saved").hidden=v!=="saved";$("view-today").hidden=v==="saved";
    if(v!=="saved"&&(v!==region||!today))setRegion(v);
    if(v==="saved")$("date-label").textContent="";else $("date-label").textContent=today?today.date:"";
    var cur=location.hash.replace("#","");
    if(cur!==v&&!(v==="tw"&&!cur)){try{location.hash=v}catch(e){}}
  }
  VIEWS.forEach(function(n){$("tab-"+n).addEventListener("click",function(){show(n)})});
  addEventListener("hashchange",function(){show(location.hash.replace("#","")||"tw")});
  $("btn-start").addEventListener("click",function(){idx=firstUndecided();if(idx>=today.items.length){idx=0;review=true}setMode("deck");renderToday()});
  $("btn-list").addEventListener("click",function(){setMode("list");renderList()});
  $("btn-like").addEventListener("click",function(){decide("like")});
  $("btn-pass").addEventListener("click",function(){decide("pass")});
  addEventListener("keydown",function(e){
    if($("view-today").hidden||$("deck-mode").hidden)return;
    if(e.key==="ArrowRight")decide("like");else if(e.key==="ArrowLeft")decide("pass");
  });

  show(location.hash.replace("#","")||"tw");
  boot();
})();
