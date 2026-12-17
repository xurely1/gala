const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const rupee = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
const toast = $('#toast'); let toastTimer;
function notify(message){ if(!toast) return; toast.textContent=message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>toast.classList.remove('show'),3200); }
const FALLBACK=[]; let templates=[]; let activeCategory='All'; let activeTier='All';
const grid=$('#templateGrid');
function normalise(t){return {...t,id:t.id||t.templateId,free: t.free ?? t.isFree ?? false,price:Number(t.price ?? t.priceINR ?? 0),image:t.image||t.imagePath,description:t.description||'',category:t.category||'Celebration'};}
async function loadTemplates(){
  try{const r=await fetch('/api/templates',{headers:{accept:'application/json'}});if(!r.ok) throw new Error('catalogue offline');const d=await r.json();if(d.success && Array.isArray(d.templates) && d.templates.length) templates=d.templates.map(normalise);else throw new Error('no template rows');}
  catch{try{const r=await fetch('/data/templates.json');const d=await r.json();templates=d.map(normalise);}catch{templates=[];}}
  renderTemplates();
}
function renderTemplates(){
  const q=($('#templateSearch')?.value||'').trim().toLowerCase();
  const items=templates.filter(t=>(activeCategory==='All'||t.category===activeCategory)&&(activeTier==='All'||(activeTier==='Free'?t.free:!t.free))&&(!q||`${t.name} ${t.category} ${t.description}`.toLowerCase().includes(q)));
  $('#templateCount').textContent=`${items.length} templates · ${items.filter(x=>x.free).length} free · ${items.filter(x=>!x.free).length} paid`;
  if(!items.length){grid.innerHTML='<div class="template-empty">No designs match this search. Try a different occasion or name.</div>';return;}
  grid.innerHTML=items.map(t=>`<article class="template-card"><div class="template-photo"><img src="/${String(t.image).replace(/^\\//,'')}" alt="${escapeHtml(t.name)} celebration template photograph" loading="lazy"><span class="template-badge ${t.free?'':'paid'}">${t.free?'FREE':'PREMIUM'}</span><span class="template-price">${t.free?'₹0':rupee(t.price)}</span></div><div class="template-info"><div class="template-category">${escapeHtml(t.category)}</div><h3>${escapeHtml(t.name)}</h3><p>${escapeHtml(t.description)}</p><div class="template-actions"><button type="button" data-preview="${escapeHtml(t.id)}">Preview design</button><button type="button" data-coming="${escapeHtml(t.id)}">${t.free?'Use free design':'Checkout coming soon · '+rupee(t.price)}</button></div></div></article>`).join('');
}
function escapeHtml(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function openPreview(t){$('#previewContent').innerHTML=`<div class="preview-content"><img src="/${String(t.image).replace(/^\\//,'')}" alt="${escapeHtml(t.name)} template preview"><div><div class="eyebrow"><span></span> ${escapeHtml(t.category)} template</div><h2 id="previewTitle">${escapeHtml(t.name)}</h2><p>${escapeHtml(t.description)}</p><div class="preview-meta">${t.free?'Free':`One-time design price ${rupee(t.price)}`}</div><p class="preview-note">Template checkout is being prepared. Campaign pages are coming soon. No payment is taken at this stage.</p><button class="btn btn-primary" type="button" id="previewComingSoon">Campaign pages coming soon</button></div></div>` ;$('#previewBackdrop').hidden=false;document.body.style.overflow='hidden';$('#previewComingSoon').addEventListener('click',()=>{closePreview();window.location.href='/campaigns/';});}
function closePreview(){ $('#previewBackdrop').hidden=true;document.body.style.overflow=''; }
$('#templateGrid').addEventListener('click',e=>{const p=e.target.closest('[data-preview]');const c=e.target.closest('[data-coming]');if(p){const t=templates.find(x=>x.id===p.dataset.preview);if(t)openPreview(t);}if(c){const t=templates.find(x=>x.id===c.dataset.coming);notify(t?.free?'Free templates will be available when campaign pages launch.':'Razorpay checkout is being prepared. No payment has been taken.');}});
$('#previewClose').addEventListener('click',closePreview);$('#previewBackdrop').addEventListener('click',e=>{if(e.target===$('#previewBackdrop'))closePreview();});document.addEventListener('keydown',e=>{if(e.key==='Escape')closePreview();});
$('#templateSearch').addEventListener('input',renderTemplates);
$('#categoryFilters').addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(!b)return;activeCategory=b.dataset.category;$$('.filter-chip').forEach(x=>x.classList.toggle('active',x===b));renderTemplates();});
$('#tierFilters').addEventListener('click',e=>{const b=e.target.closest('[data-tier]');if(!b)return;activeTier=b.dataset.tier;$$('.tier-button').forEach(x=>x.classList.toggle('active',x===b));renderTemplates();});
$('#menuToggle').addEventListener('click',()=>{const open=$('#mainNav').classList.toggle('open');$('#menuToggle').setAttribute('aria-expanded',String(open));});
$$('.main-nav a').forEach(a=>a.addEventListener('click',()=>$('#mainNav').classList.remove('open')));
async function loadBlogPreview(){
  const mount=$('#blogPreviewGrid');try{let rows=[];const r=await fetch('/api/articles?limit=6');if(r.ok){const d=await r.json();rows=d.articles||[];}if(!rows.length){const r=await fetch('/data/articles.json');rows=(await r.json()).slice(0,6);}mount.innerHTML=rows.slice(0,6).map(a=>`<a class="blog-preview-card" href="/blog/${encodeURIComponent(a.slug)}/"><img src="${escapeHtml(a.image)}" alt="${escapeHtml(a.imageAlt||a.title)}" loading="lazy"><div><small>${escapeHtml(a.category)}</small><h3>${escapeHtml(a.title)}</h3><p>${escapeHtml(a.excerpt)}</p></div></a>`).join('');}catch{mount.innerHTML='<p>Explore the GalaHub blog for celebration ideas and practical guides.</p>';}}
$('#year').textContent=new Date().getFullYear();
loadTemplates();loadBlogPreview();
