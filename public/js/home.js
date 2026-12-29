/* Trang chủ: kho mẫu. Dữ liệu do Apps Script chèn: window.__DATA__={mau,url,lienHe:{nhan,url},demo:[mã thiệp demo đang mở]} */
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DL=window.__DATA__&&typeof window.__DATA__==='object'?window.__DATA__:{};
const meta={};TEMPLATES.forEach(t=>meta[t.id]=t);
const list=Array.isArray(DL.mau)&&DL.mau.length?DL.mau.map(t=>({...meta[t.id],...t,badge:(meta[t.id]||{}).badge})):TEMPLATES.slice();
const LH=DL.lienHe&&DL.lienHe.url?DL.lienHe:null;
let fStyle='Tất cả',fColor='Tất cả';
const demo=t=>DL.url&&(DL.demo||[]).includes('demo-'+t.id)?DL.url+'?t=demo-'+encodeURIComponent(t.id):'';
const preview=t=>(window.ANH_MAU||{})[t.id]?`<img class="pv" src="${ANH_MAU[t.id]}" alt="Mẫu ${esc(t.name)}">`:'';
function uniq(k){const s=new Set();list.forEach(t=>[].concat(t[k]).forEach(x=>x&&s.add(x)));return['Tất cả',...s]}
function renderFilters(){document.getElementById('filters').innerHTML=
  `<span class="fl-l">Phong cách</span>`+uniq('tags').map(x=>`<button class="chip ${x===fStyle?'active':''}" data-fs="${esc(x)}">${esc(x)}</button>`).join('')+
  `<span class="fl-l">Màu</span>`+uniq('color').map(x=>`<button class="chip ${x===fColor?'active':''}" data-fc="${esc(x)}">${esc(x)}</button>`).join('')}
function renderCards(){const v=list.filter(t=>(fStyle==='Tất cả'||t.tags.includes(fStyle))&&(fColor==='Tất cả'||t.color===fColor));
  document.getElementById('cards').innerHTML=v.length?v.map(t=>`
   <div class="card" data-mau="${esc(t.id)}">${t.badge?`<span class="badge">${esc(t.badge)}</span>`:''}
     <div class="thumb">${preview(t)}</div>
     <div class="cb"><h3>${esc(t.name)}</h3><div class="tg">${t.tags.map(esc).join(' · ')} · ${esc(t.color)}</div><p class="ds">${esc(t.desc||'')}</p>
       <div class="act">${demo(t)?`<a class="btn" href="${esc(demo(t))}" target="_blank" rel="noopener">Xem thiệp mẫu</a>`:''}${LH?`<a class="btn solid" href="${esc(LH.url)}" target="_blank" rel="noopener">Đặt mẫu này</a>`:''}</div></div>
   </div>`).join(''):'<p class="empty">Không có mẫu phù hợp bộ lọc.</p>'}
document.addEventListener('click',e=>{const h=e.target.closest('[data-home]');if(h){e.preventDefault();scrollTo({top:0,behavior:'smooth'});return}
  const b=e.target.closest('[data-fs],[data-fc]');if(!b)return;if(b.dataset.fs)fStyle=b.dataset.fs;if(b.dataset.fc)fColor=b.dataset.fc;renderFilters();renderCards()});
document.querySelectorAll('[data-contact]').forEach(a=>{if(!LH){a.remove();return}a.href=LH.url;if(a.dataset.contact==='label')a.textContent=LH.nhan});
document.querySelectorAll('[data-rieng-tu]').forEach(a=>{if(DL.url)a.href=DL.url+'?p=rieng-tu';else a.remove()});
document.getElementById('count').textContent=list.length;
{const f=list[0];document.getElementById('feat').innerHTML=f?preview(f)+(demo(f)?`<a class="feat-go" href="${esc(demo(f))}" target="_blank" rel="noopener">Xem thiệp mẫu ${esc(f.name)} →</a>`:''):''}
renderFilters();renderCards();requestAnimationFrame(()=>document.getElementById('feat').classList.add('enter'));
