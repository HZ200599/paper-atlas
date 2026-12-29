(() => {
'use strict';

const el = id => document.getElementById(id);
const data = JSON.parse(el('atlas-data').textContent);
const book = data.title || '论文阅读地图';
const papers = (data.papers || []).map((p,i) => ({...p, id:String(p.id), no:i+1}));
const paperIndex = new Map(papers.map(p => [p.id,p]));
const chapters = (data.chapters || []).filter(c => c.lessons?.length).map(c => ({...c}));
const referenced = new Set(chapters.flatMap(c => c.lessons.flatMap(l => (l.papers || []).map(String))));
const unlinked = papers.filter(p => !referenced.has(p.id));
if (unlinked.length) {
  const label = chapters.length ? '补充阅读' : '论文导读';
  const taken = new Set(chapters.flatMap(c => c.lessons.map(l => String(l.id))));
  let uid = 'atlas-unlinked';
  while (taken.has(uid)) uid += '-';
  chapters.push({title:label,lessons:[{id:uid,title:label,sections:[],papers:unlinked.map(p => p.id)}]});
}
const lessons = [];
chapters.forEach((c,i) => {
  c.no = i+1;
  c.lessons = c.lessons.map(l => {
    const refs = [...new Set((l.papers || []).map(String))].map(id => paperIndex.get(id)).filter(Boolean);
    const lesson = {...l,id:String(l.id),no:lessons.length+1,chapter:c,refs};
    lessons.push(lesson);
    return lesson;
  });
});
const lessonIndex = new Map(lessons.map(l => [l.id,l]));
const esc = x => String(x ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const num = n => String(n).padStart(2,'0');
const icons = {
  left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',fit:'M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5',
  out:'M5 19 19 5M7 5h12v12',map:'m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16'
};
const icon = k => `<svg class="atlas-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
document.querySelectorAll('#map [data-icon],#readerNav [data-icon]').forEach(e => e.innerHTML=icon(e.dataset.icon));
el('title').textContent = document.title = book;
el('subtitle').textContent = data.subtitle || '';
el('edition').textContent = `阅读地图　${chapters.length} 章　${lessons.length} 讲　${papers.length} 篇论文`;
const field = el('field'), plane = el('plane'), mini = el('miniSvg'), article = el('article');
const mapPage = {kind:'map',id:''};
let current = mapPage, lastLesson = lessons[0], currentNode = null;
const cap = (x,a,b) => Math.min(b,Math.max(a,x));
let cells = [], width = 1, height = 1, camera = {x:0,y:0,k:1}, fitScale = 1;
function drawMap() {
  const mobile = field.clientWidth < 720;
  const doublePage = !mobile && field.clientWidth >= 1120 && chapters.length >= 4;
  const split = Math.ceil(chapters.length/2);
  const span = 868;
  const lessonHeight = l => Math.max(73,l.refs.length*52+5);
  const chapterHeight = c => Math.max(108,c.lessons.reduce((s,l) => s+lessonHeight(l),0)+18);
  const groups = doublePage ? [chapters.slice(0,split),chapters.slice(split)] : [chapters];
  const heights = groups.map(group => group.reduce((n,c) => n+chapterHeight(c),0));
  cells = [];
  width = mobile ? 362 : span*groups.length;
  height = mobile ? 20 : Math.max(...heights,100)+22;
  const links = [];
  const add = (type,item,lesson,x,y,w,h,parent,side=1) => {
    const node={type,item,lesson,x,y,w,h,parent,side,idx:cells.length};
    cells.push(node);
    if (parent) links.push([parent,node]);
    return node;
  };
  if (mobile) {
    for (const c of chapters) {
      const branch=add('chapter',c,c.lessons[0],181,height+44,334,86,null);
      height+=95;
      for (const l of c.lessons) {
        const leaf=add('lesson',l,l,193,height+30,310,60,branch);
        height+=66;
        for (const p of l.refs) {
          add('paper',p,l,205,height+25,286,50,leaf);
          height+=53;
        }
        height+=12;
      }
      height+=12;
    }
  } else {
    groups.forEach((group,col) => {
      const side = doublePage && col===0 ? -1 : 1;
      const base = doublePage ? span : 0;
      let y=(height-heights[col])/2;
      const spine={x:base,y:height/2,w:0,h:0};
      for (const c of group) {
        const h=chapterHeight(c);
        const branch=add('chapter',c,c.lessons[0],base+side*146,y+h/2,200,88,spine,side);
        let top=y+(h-c.lessons.reduce((s,l)=>s+lessonHeight(l),0))/2;
        for (const l of c.lessons) {
          const lh=lessonHeight(l);
          const leaf=add('lesson',l,l,base+side*418,top+lh/2,266,61,branch,side);
          l.refs.forEach((p,j) => add('paper',p,l,base+side*717,leaf.y+(j-(l.refs.length-1)/2)*52,265,50,leaf,side));
          top+=lh;
        }
        y+=h;
      }
    });
  }
  const bend = ([p,n],tiny) => {
    const sx = tiny ? 220/width : 1, sy = tiny ? 94/height : 1;
    const mx = x => x*sx+(tiny ? 10 : 0), my = y => y*sy+(tiny ? 7 : 0);
    let d;
    if (mobile) {
      const x = mx(p.x-p.w/2+9), y = my(p.y+p.h/2), end = mx(n.x-n.w/2), bottom = my(n.y);
      d=`M${x} ${y}V${bottom}H${end}`;
    } else {
      const x = mx(p.x+n.side*p.w/2), end = mx(n.x-n.side*n.w/2), mid=(x+end)/2;
      d=`M${x} ${my(p.y)}C${mid} ${my(p.y)} ${mid} ${my(n.y)} ${end} ${my(n.y)}`;
    }
    return `<path d="${d}"/>`;
  };
  el('edges').setAttribute('width',width);
  el('edges').setAttribute('height',height);
  el('edges').innerHTML = `<g fill="none" stroke="#86ac94" stroke-width="1.6">${links.map(a=>bend(a,false)).join('')}</g>`+
    (doublePage?`<g transform="translate(${span} ${height/2})" stroke="#30694f" stroke-width="2.5" stroke-linejoin="round" fill="#f9fbf7">
      <circle r="33" stroke="none"/>
      <path d="M0-13Q-11-20-24-16V15Q-11 12 0 20Q11 12 24 15V-16Q11-20 0-13V20"/>
      <path d="M-18-9Q-12-10-6-7M-18-2Q-12-3-6 0M-18 5Q-12 4-6 7M6-7Q12-10 18-9M6 0Q12-3 18-2" stroke-width="1.6"/>
    </g>`:'');
  el('nodes').innerHTML = cells.map(n => {
    const label=n.type==='chapter'?`第 ${n.item.no} 章`:n.type==='lesson'?num(n.item.no):'文 '+num(n.item.no);
    const target=n.type==='paper'?`data-paper="${esc(n.item.id)}"`:`data-lesson="${esc(n.lesson.id)}"`;
    return `<button type="button" class="node ${n.type}${n.side<0?' west':''}" data-node="${n.idx}" ${target} title="${esc(n.item.title)}" style="left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px"><span class="num">${label}</span><span class="label">${esc(n.item.title)}</span></button>`;
  }).join('');
  mini.innerHTML=`<g stroke="#9ab6a3" stroke-width=".9" fill="none">${links.map(a=>bend(a,true)).join('')}</g>`+
    cells.map(n=>`<rect x="${10+(n.x-n.w/2)*220/width}" y="${7+(n.y-n.h/2)*94/height}" width="${n.w*220/width}" height="${n.h*94/height}" rx="2.5" fill="${n.type==='chapter'?'#7ba58b':n.type==='lesson'?'#a7c2b0':'#c6d7c9'}"/>`).join('')+
    '<rect id="viewbox" rx="3" stroke="#276146" fill="#286448" fill-opacity=".09" stroke-width="1.5"/><circle id="spot" r="6.8" fill="#a9451c" stroke="white" stroke-width="2" visibility="hidden"/>';
  fitScale = Math.max(.001,Math.min((field.clientWidth-8)/width,(field.clientHeight-12)/height,1.2));
  const k = mobile ? Math.min(1.15,field.clientWidth/width) :
    fitScale>=.56 ? fitScale : Math.min(.82,(field.clientWidth-8)/width);
  paint({x:width/2,y:Math.min(height/2,field.clientHeight/(2*k)),k});
  markPosition();
}
function paint({x,y,k}) {
  k=cap(k,fitScale,3);
  const dx=field.clientWidth/(2*k), dy=field.clientHeight/(2*k);
  x=cap(x,0,width);y=cap(y,0,height);
  camera={x,y,k};
  plane.style.transform=`translate(${(dx-x)*k}px,${(dy-y)*k}px) scale(${k})`;
  el('scale').textContent = k<.01 ? '<1%' : Math.round(k*100)+'%';
  el('minus').disabled=k<=fitScale+.0001;
  el('plus').disabled=k>=3;
  const box=el('viewbox');
  const x0=Math.max(0,x-dx),y0=Math.max(0,y-dy);
  const view={x:10+x0*220/width,y:7+y0*94/height,width:(Math.min(x+dx,width)-x0)*220/width,height:(Math.min(y+dy,height)-y0)*94/height};
  for (const [key,v] of Object.entries(view)) box.setAttribute(key,v);
}
function fit() {paint({x:width/2,y:height/2,k:fitScale})}
function zoom(k,x=0,y=0) {
  k=cap(k,fitScale,3);
  const delta=1/camera.k-1/k;
  paint({x:camera.x+x*delta,y:camera.y+y*delta,k});
}
el('minus').onclick=()=>zoom(camera.k/1.3);
el('plus').onclick=()=>zoom(camera.k*1.3);
el('fit').onclick=fit;
el('scale').onclick=()=>zoom(1);
field.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey)return;
  e.preventDefault();
  const b=field.getBoundingClientRect();
  zoom(camera.k*Math.exp(-cap(e.deltaY*(e.deltaMode?16:1),-160,160)*.00175),e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2);
},{passive:false});
const fingers=new Map();
let base=null, dragging=false;
function gesture() {
  const [a,b]=fingers.values(), r=field.getBoundingClientRect();
  return {x:(b?(a.x+b.x)/2:a.x)-r.left-r.width/2,y:(b?(a.y+b.y)/2:a.y)-r.top-r.height/2,
    size:b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):1};
}
field.onpointerdown=e=>{
  if(e.button!==0)return;
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  dragging=fingers.size>1;
  base={...gesture(),o:camera};
};
field.onpointermove=e=>{
  if(!fingers.has(e.pointerId))return;
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const now=gesture();
  if(!dragging&&Math.hypot(now.x-base.x,now.y-base.y)<5)return;
  dragging=true;field.setPointerCapture(e.pointerId);field.classList.add('panning');
  const k=cap(base.o.k*now.size/base.size,fitScale,3);
  paint({x:base.o.x+base.x/base.o.k-now.x/k,y:base.o.y+base.y/base.o.k-now.y/k,k});
};
function endPan(e) {
  if(!fingers.delete(e.pointerId))return;
  if(fingers.size)base={...gesture(),o:camera};
  else field.classList.remove('panning');
}
window.addEventListener('pointerup',endPan);
window.addEventListener('pointercancel',endPan);
field.onfocusin=e=>{
  if(!e.target.matches('.node:focus-visible'))return;
  const n=cells[+e.target.dataset.node], b=e.target.getBoundingClientRect(), f=field.getBoundingClientRect();
  if(b.left<0||b.right>f.right||b.top<f.top||b.bottom>f.bottom||camera.k<.55)paint({x:n.x,y:n.y,k:Math.max(.85,camera.k)});
};

const para = (value,cls='para') => value ? `<p class="${cls}">${esc(value)}</p>`:'';
const head = text => text ? `<h2 class="section-title">${esc(text)}</h2>`:'';
const step = (action,pre,title,arrow='right') => `<button class="primary continue" ${action}><span class="kind">${esc(pre)}</span><strong>${esc(title)}</strong>${icon(arrow)}</button>`;
function source(url) {
  try {
    const safe=new URL(url);
    if (['https:','http:'].includes(safe.protocol)) return `<a href="${esc(safe.href)}" target="_blank" rel="noopener noreferrer">原文${icon('out')}</a>`;
  } catch {}
  return '';
}
function figures(ids=[]) {
  return ids.map(id => {
    if (!data.figures || !Object.hasOwn(data.figures,id)) return '';
    return window.Plates.html(data.figures[id]);
  }).join('');
}
function changes(p) {
  return p.changes?.length ? `<dl class="changes">${p.changes.map(([x,y])=>
    `<div class="change"><dt>${esc(x)}</dt><dd>${icon('right')}${esc(y)}</dd></div>`).join('')}</dl>` : '';
}
function measures(p) {
  if(!p.details?.length)return '';
  const labels=['比较对象','参数与结果','测量条件与说明'];
  return `<details class="quant"><summary>查看具体参数和测量值</summary><table><thead><tr>${labels.map(l=>`<th scope="col">${l}</th>`).join('')}</tr></thead><tbody>`+
    p.details.map(row=>`<tr>${labels.map((l,i)=>`<td data-label="${l}">${esc(row[i])}</td>`).join('')}</tr>`).join('')+
    '</tbody></table></details>';
}
function explanation(p) {
  return '<section class="explanation">'+head(p.why_title || '怎样解释这些结果？')+para(p.why)+'</section>';
}
function paperCard(p) {
  return `<section class="paper-card"><h3 class="paper-title"><span>论文 ${num(p.no)}</span>${esc(p.title)}</h3>`+
    para(p.lead,'paper-brief')+changes(p)+
    `<button class="paper-link" data-paper="${esc(p.id)}" aria-label="查看论文 ${num(p.no)} 的完整解读">${p.figures?.length?'看原图与解读':'查看完整解读'}${icon('right')}</button></section>`;
}
function renderLesson(l) {
  const next=lessons[l.no];
  const content=para(`第 ${l.chapter.no} 章　·　${l.chapter.title}　/　第 ${l.no} 讲`,'eyebrow')+
    `<h1 class="page-title">${esc(l.title)}</h1>`+para(l.lead,'intro')+
    (l.sections||[]).map(s=>head(s.title)+para(s.text)+figures(s.figures)).join('');
  const related=l.refs.length ? '<section class="read-more">'+head('这一讲用到的论文')+l.refs.map(paperCard).join('')+'</section>' : '';
  return content+related+(next?step(`data-lesson="${esc(next.id)}"`,`下一讲　${num(next.no)}`,next.title):
    step('data-home','主线读完了','回到阅读地图','map'));
}
function renderPaper(p,l) {
  const back=previous()?.kind==='lesson' && previous().id===l.id;
  const origin=[esc(p.citation),source(p.url)].filter(Boolean).join('　');
  return para(`第 ${l.no} 讲　/　论文 ${num(p.no)}`,'eyebrow')+`<h1 class="page-title">${esc(p.title)}</h1>`+
    para(p.lead,'paper-conclusion')+explanation(p)+
    (origin?`<p class="citation">${origin}</p>`:'')+
    (p.changes?.length?head('改了什么，结果怎样？')+changes(p):'')+measures(p)+figures(p.figures)+
    para(p.source,'archive-note')+step(back?'data-back':`data-lesson="${esc(l.id)}"`,`回到第 ${l.no} 讲`,l.title,'left');
}
function markPosition() {
  const ref=current.kind==='map'?current.from:current;
  currentNode = ref && cells.find(n=>n.type===ref.kind && n.item.id===ref.id && n.lesson.id===ref.lesson);
  el('nodes').querySelector('.selected')?.classList.remove('selected');
  const dot=el('spot');
  dot.setAttribute('visibility',currentNode?'visible':'hidden');
  el('viewbox').setAttribute('visibility',current.kind==='map'?'visible':'hidden');
  if(!currentNode)return;
  el('nodes').children[currentNode.idx].classList.add('selected');
  dot.setAttribute('cx',10+currentNode.x*220/width);
  dot.setAttribute('cy',7+currentNode.y*94/height);
  const l=currentNode.lesson;
  el('chapterName').textContent=`第 ${l.chapter.no} 章 · ${l.chapter.title}`;
  el('place').textContent=`第 ${l.no} 讲`+(ref.kind==='paper'?` · 论文 ${num(currentNode.item.no)}`:` / ${lessons.length}`);
}
const stack=[];
let cursor=0, nativeHistory=true;
const token=Date.now();
const previous=()=>stack[cursor-1]?.route;
function snapshot() {
  stack[cursor]={route:current,camera,scroll:article.scrollTop,
    folded:[...article.querySelectorAll('details')].map(d=>d.open)};
}
function render(route,stored) {
  current=route;
  const map=route.kind==='map';
  document.body.dataset.page=route.kind;
  document.body.dataset.id=route.id;
  el('panel').hidden=map;
  el('map').inert=!map;
  if(map) {
    article.replaceChildren();
    document.title=book;
    el('start').querySelector('span').textContent=lastLesson?.no>1?`继续第 ${lastLesson.no} 讲`:'开始阅读';
    if(stored) paint(stored.camera);
  }else{
    const l=lessonIndex.get(route.lesson);
    lastLesson=l;
    const p=route.kind==='paper'?paperIndex.get(route.id):null;
    document.title=`${(p||l).title} · ${book}`;
    article.innerHTML=`<div class="sheet">${p?renderPaper(p,l):renderLesson(l)}</div>`;
    article.querySelectorAll('details').forEach((d,i)=>d.open=!!stored?.folded[i]);
    article.focus({preventScroll:true});
    article.scrollTop=stored?.scroll||0;
  }
  markPosition();
  el('readBack').disabled=cursor===0;
  el('readNext').disabled=cursor===stack.length-1;
}
function visit(route) {
  snapshot();cursor++;stack.length=cursor;
  if(nativeHistory)try{history.pushState({token,cursor},'')}catch{nativeHistory=false}
  render(route);
  snapshot();
}
function restore(i) {
  if(!stack[i])return;
  snapshot();cursor=i;
  render(stack[i].route,stack[i]);
}
function move(i) {
  if(!stack[cursor+i])return;
  if(nativeHistory)history.go(i);
  else restore(cursor+i);
}
function lesson(l) {if(l)visit({kind:'lesson',lesson:l.id,id:l.id})}
function home() {
  if(current.kind!=='map')visit({...mapPage,from:current});
}
function activate(e) {
  const b=e.target.closest('button');
  if(!b || (e.currentTarget===field && dragging && e.detail!==0))return;
  if(b.hasAttribute('data-lesson'))lesson(lessonIndex.get(b.dataset.lesson));
  else if(b.hasAttribute('data-paper'))visit({kind:'paper',id:b.dataset.paper,lesson:cells[+b.dataset.node]?.lesson.id??current.lesson});
  else if(b.hasAttribute('data-back'))move(-1);
  else if(b.hasAttribute('data-home')){home();fit()}
}
field.onclick=article.onclick=activate;
el('start').disabled=!lastLesson;
el('start').onclick=()=>lesson(lastLesson);
el('readBack').onclick=()=>move(-1);
el('readNext').onclick=()=>move(1);
el('close').onclick=home;
window.addEventListener('popstate',e=>{
  if(e.state?.token===token&&nativeHistory)restore(e.state.cursor);
});
function locate(p=currentNode) {
  home();
  if (p) paint({x:p.x,y:p.y,k:Math.max(.93,camera.k)});
  else fit();
}
function miniature(e) {
  const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(mini.getScreenCTM().inverse());
  return {x:cap((point.x-10)/220,0,1)*width,y:cap((point.y-7)/94,0,1)*height};
}
let origin=null;
mini.onpointerdown=e=>{
  if(e.button!==0)return;
  origin={x:e.clientX,y:e.clientY};
  mini.setPointerCapture(e.pointerId);
};
mini.onpointermove=e=>{
  if(!origin || !mini.hasPointerCapture(e.pointerId) || Math.hypot(e.clientX-origin.x,e.clientY-origin.y)<3)return;
  origin.moved=true;mini.classList.add('panning');
  const p=miniature(e);
  if(current.kind==='map')locate(p);
  else {
    const dot=el('spot');
    dot.setAttribute('cx',10+p.x*220/width);
    dot.setAttribute('cy',7+p.y*94/height);
  }
};
mini.onpointerup=mini.onpointercancel=e=>{
  if(!origin)return;
  if(e.type==='pointerup')locate(origin.moved||current.kind==='map'?miniature(e):currentNode);
  else markPosition();
  origin=null;mini.classList.remove('panning');
};
el('locate').onclick=e=>{if(!e.detail)locate()};
window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape' && current.kind!=='map'){e.preventDefault();home();return}
  if(current.kind!=='map'||e.altKey)return;
  const delta=72/camera.k;
  const operations={Home:fit,'+':()=>zoom(camera.k*1.3),'=':()=>zoom(camera.k*1.3),'-':()=>zoom(camera.k/1.3),
    ArrowLeft:()=>paint({...camera,x:camera.x-delta}),ArrowRight:()=>paint({...camera,x:camera.x+delta}),
    ArrowUp:()=>paint({...camera,y:camera.y-delta}),ArrowDown:()=>paint({...camera,y:camera.y+delta})};
  if(Object.hasOwn(operations,e.key)){e.preventDefault();operations[e.key]()}
});
try {
  history.replaceState({token,cursor},'');
  history.scrollRestoration='manual';
} catch {nativeHistory=false}
window.addEventListener('resize',drawMap);
drawMap();
snapshot();

})();
