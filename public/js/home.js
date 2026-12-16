/* Trang chủ: kho mẫu (lấy danh sách từ server, dự phòng js/data.js), xem trước trực tiếp, lọc phong cách + màu */
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let list=TEMPLATES.slice(),fStyle='Tất cả',fColor='Tất cả';
const file=t=>`/mau/${t.id}/v${t.ver||1}.html`;
const demo=t=>`/thiep/${SITE.demoPrefix}${t.id}`;
const preview=t=>`<iframe class="pv" src="${file(t)}?thumb=1" loading="lazy" tabindex="-1" title="Xem trước ${esc(t.name)}"></iframe>`;
const ro=new ResizeObserver(es=>es.forEach(e=>{const f=e.target.querySelector('iframe.pv');if(f)f.style.transform=`scale(${e.contentRect.width/600})`}));
const fit=()=>document.querySelectorAll('.thumb,.feat').forEach(b=>ro.observe(b));
function uniq(k){const s=new Set();list.forEach(t=>[].concat(t[k]).forEach(x=>x&&s.add(x)));return['Tất cả',...s]}
function renderFilters(){document.getElementById('filters').innerHTML=
  `<span class="fl-l">Phong cách</span>`+uniq('tags').map(x=>`<button class="chip ${x===fStyle?'active':''}" data-fs="${esc(x)}">${esc(x)}</button>`).join('')+
  `<span class="fl-l">Màu</span>`+uniq('color').map(x=>`<button class="chip ${x===fColor?'active':''}" data-fc="${esc(x)}">${esc(x)}</button>`).join('')}
function renderCards(){const v=list.filter(t=>(fStyle==='Tất cả'||t.tags.includes(fStyle))&&(fColor==='Tất cả'||t.color===fColor));
  document.getElementById('cards').innerHTML=v.length?v.map(t=>`
   <div class="card" data-mau="${esc(t.id)}">${t.badge?`<span class="badge">${esc(t.badge)}</span>`:''}
     <div class="thumb">${preview(t)}</div>
     <div class="cb"><h3>${esc(t.name)}</h3><div class="tg">${t.tags.map(esc).join(' · ')} · ${esc(t.color)}</div><p class="ds">${esc(t.desc||'')}</p>
       <div class="act"><a class="btn" href="${demo(t)}" target="_blank" rel="noopener">Xem thiệp mẫu</a><a class="btn solid" href="${esc(SITE.contact.url)}" target="_blank" rel="noopener">Đặt mẫu này</a></div></div>
   </div>`).join(''):'<p class="empty">Không có mẫu phù hợp bộ lọc.</p>';fit()}
function renderAll(){document.getElementById('count').textContent=list.length;const f=list[0];
  document.getElementById('feat').innerHTML=f?preview(f)+`<a class="feat-go" href="${demo(f)}" target="_blank" rel="noopener">Xem thiệp mẫu ${esc(f.name)} →</a>`:'';
  renderFilters();renderCards();requestAnimationFrame(()=>document.getElementById('feat').classList.add('enter'))}
document.addEventListener('click',e=>{const b=e.target.closest('[data-fs],[data-fc]');if(!b)return;if(b.dataset.fs)fStyle=b.dataset.fs;if(b.dataset.fc)fColor=b.dataset.fc;renderFilters();renderCards()});
document.querySelectorAll('[data-contact]').forEach(a=>{a.href=SITE.contact.url;if(a.dataset.contact==='label')a.textContent=SITE.contact.label});
renderAll();
fetch(SITE.api,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'templates'})}).then(r=>r.json()).then(j=>{
  if(j.ok&&Array.isArray(j.data)&&j.data.length){const meta={};TEMPLATES.forEach(t=>meta[t.id]=t);list=j.data.map(t=>({...meta[t.id],...t,badge:(meta[t.id]||{}).badge}));renderAll()}}).catch(()=>{});
