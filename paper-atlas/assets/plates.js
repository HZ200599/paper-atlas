/* Trusted templates create the markup. User-supplied strings never become HTML. */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function html(f) {
    if (!f || !/^data:image\/(?:png|jpeg|webp);base64,/.test(f.src)) return '';
    const ratio = f.w && f.h ? ` width="${Number(f.w)}" height="${Number(f.h)}"` : '';
    return `<figure class="plate">
      <figcaption><span class="plate-ref">${esc(f.fig)}</span><strong>${esc(f.title)}</strong></figcaption>
      <button type="button" class="plate-trigger" aria-label="放大查看${esc(f.fig)} ${esc(f.title)}" aria-haspopup="dialog">
        <img${ratio} alt="${esc(f.title)}" loading="lazy" decoding="async" src="${f.src}"><span>放大查看</span>
      </button>
      <p class="plate-read">${esc(f.read)}</p><small class="plate-credit">${esc(f.source)}</small>
    </figure>`;
  }
  let popup, view, photo, trigger, scale, anchor;
  function zoom(to, x, y) {
    const prev = photo.getBoundingClientRect();
    const box = view.getBoundingClientRect();
    const cx = x ?? box.left + box.width / 2, cy = y ?? box.top + box.height / 2;
    const u = (cx-prev.left)/(prev.width||1), v = (cy-prev.top)/(prev.height||1);
    scale = Math.max(1,Math.min(8,to));
    const w = photo.width || Number(photo.getAttribute("width")) || 1;
    const h = photo.height || Number(photo.getAttribute("height")) || 1;
    const fit = Math.min(view.clientWidth/(photo.naturalWidth||w),view.clientHeight/(photo.naturalHeight||h));
    photo.style.width = `${Math.floor((photo.naturalWidth||w)*fit*scale)}px`;
    const after = photo.getBoundingClientRect();
    view.scrollLeft += after.left + u*after.width - cx;
    view.scrollTop += after.top + v*after.height - cy;
    view.classList.toggle('can-pan',scale>1);
    popup.querySelector('[data-zoom="in"]').disabled=scale>=8;
    popup.querySelector('[data-zoom="out"]').disabled=scale<=1;
    popup.querySelector('[data-zoom="fit"]').textContent=scale===1?'适合窗口':`${Math.round(scale*100)}%`;
  }
  function mount(){
    popup=document.createElement('dialog');
    popup.className='plate-viewer';
    popup.setAttribute('aria-label','图版放大查看');
    popup.innerHTML=`<div class="plate-bar"><div></div><button type="button" data-zoom="out" aria-label="缩小">−</button><button type="button" data-zoom="fit" title="适合窗口">适合窗口</button><button type="button" data-zoom="in" aria-label="放大">＋</button><button type="button" data-zoom="close" autofocus>关闭</button></div><div class="plate-scroll" tabindex="0"><img draggable="false" alt=""></div>`;
    document.body.append(popup);
    view=popup.querySelector('.plate-scroll');
    photo=view.querySelector('img');
    popup.addEventListener('close',()=>{
      photo.removeAttribute('src');
      anchor=null;
      if(trigger?.isConnected)trigger.focus({preventScroll:true});
    });
    popup.addEventListener('click',e=>{
      const step=e.target.closest('button')?.dataset.zoom;
      if(step==='close'||e.target===popup)popup.close();
      else if(step)zoom(step==='in'?scale*1.5:step==='out'?scale/1.5:1);
    });
    popup.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='+'||e.key==='=')zoom(scale*1.5);
      if(e.key==='-')zoom(scale/1.5);
      if(e.key==='0')zoom(1);
    });
    view.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey)return;
      e.preventDefault();zoom(scale*(e.deltaY<0?1.2:1/1.2),e.clientX,e.clientY);
    },{passive:false});
    view.addEventListener('dblclick',e=>zoom(scale>1?1:2.5,e.clientX,e.clientY));
    view.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='mouse'||scale<=1||e.button!==0)return;
      anchor=[e.clientX+view.scrollLeft,e.clientY+view.scrollTop];
      view.setPointerCapture(e.pointerId);
    });
    view.addEventListener('pointermove',e=>{
      if(anchor&&view.hasPointerCapture(e.pointerId)){
        view.scrollLeft=anchor[0]-e.clientX;
        view.scrollTop=anchor[1]-e.clientY;
      }
    });
    view.addEventListener('lostpointercapture',()=>{anchor=null});
    window.addEventListener('resize',()=>{if(popup.open)zoom(1)});
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('.plate-trigger');
    if(!b)return;
    if(!popup)mount();
    trigger=b;
    const thumb=b.querySelector('img');
    popup.querySelector('.plate-bar div').textContent=b.closest('figure').querySelector('.plate-ref').textContent+'　'+thumb.alt;
    photo.alt=thumb.alt;
    photo.style.width='1px'; photo.onload=()=>{if(popup.open)zoom(1)};
    photo.src=thumb.src;
    popup.showModal();
    if(photo.complete&&photo.naturalWidth)zoom(1);
  });
  window.Plates={html};
})();
