const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const rupee = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
const toast = $('#toast');
let toastTimer;
function notify(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3600);
}
let templates = [];
let activeCategory = 'All';
let activeTier = 'All';
const grid = $('#templateGrid');

function normalise(t) {
  return {
    ...t,
    id: t.id || t.templateId,
    free: t.free ?? t.isFree ?? false,
    price: Number(t.price ?? t.priceINR ?? 0),
    image: t.image || t.imagePath,
    description: t.description || '',
    category: t.category || 'Celebration'
  };
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}
function imageUrl(value) {
  return '/gala/' + String(value || '').replace(/^\\/+/, '').replace(/^gala\\//, '');
}
async function loadTemplates() {
  try {
    const response = await fetch('/gala/data/templates.json', { headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error('catalogue offline');
    const data = await response.json();
    if (!data.success || !Array.isArray(data.templates) || !data.templates.length) throw new Error('no template rows');
    templates = data.templates.map(normalise);
  } catch {
    try {
      const response = await fetch('/gala/data/templates.json');
      templates = (await response.json()).map(normalise);
    } catch {
      templates = [];
    }
  }
  renderTemplates();
}
function renderTemplates() {
  const query = ($('#templateSearch')?.value || '').trim().toLowerCase();
  const items = templates.filter(template =>
    (activeCategory === 'All' || template.category === activeCategory) &&
    (activeTier === 'All' || (activeTier === 'Free' ? template.free : !template.free)) &&
    (!query || (template.name + ' ' + template.category + ' ' + template.description).toLowerCase().includes(query))
  );
  $('#templateCount').textContent = items.length + ' templates · ' +
    items.filter(item => item.free).length + ' free · ' +
    items.filter(item => !item.free).length + ' paid';

  if (!items.length) {
    grid.innerHTML = '<div class="template-empty">No designs match this search. Try a different occasion or name.</div>';
    return;
  }

  grid.innerHTML = items.map(template => {
    const image = escapeHtml(imageUrl(template.image));
    const price = template.free ? '₹0' : rupee(template.price);
    const action = template.free
      ? '<button type="button" data-coming="' + escapeHtml(template.id) + '">Use free design</button>'
      : '<button type="button" data-buy="' + escapeHtml(template.id) + '">Buy · ' + price + '</button>';
    return '<article class="template-card">' +
      '<div class="template-photo"><img src="' + image + '" alt="' + escapeHtml(template.name) + ' celebration template photograph" loading="lazy">' +
      '<span class="template-badge ' + (template.free ? '' : 'paid') + '">' + (template.free ? 'FREE' : 'PREMIUM') + '</span>' +
      '<span class="template-price">' + price + '</span></div>' +
      '<div class="template-info"><div class="template-category">' + escapeHtml(template.category) + '</div>' +
      '<h3>' + escapeHtml(template.name) + '</h3><p>' + escapeHtml(template.description) + '</p>' +
      '<div class="template-actions"><button type="button" data-preview="' + escapeHtml(template.id) + '">Preview design</button>' +
      action + '</div></div></article>';
  }).join('');
}
function openPreview(template) {
  $('#previewContent').innerHTML =
    '<div class="preview-content"><img src="' + escapeHtml(imageUrl(template.image)) + '" alt="' + escapeHtml(template.name) + ' template preview">' +
    '<div><div class="eyebrow"><span></span> ' + escapeHtml(template.category) + ' template</div>' +
    '<h2 id="previewTitle">' + escapeHtml(template.name) + '</h2><p>' + escapeHtml(template.description) + '</p>' +
    '<div class="preview-meta">' + (template.free ? 'Free design' : 'One-time design price ' + rupee(template.price)) + '</div>' +
    '<p class="preview-note">Campaign pages are coming soon. Secure checkout will open once the purchase and delivery process is ready. No payment is taken now.</p>' +
    '<button class="btn btn-primary" type="button" id="previewComingSoon">Campaign pages coming soon</button></div></div>';
  $('#previewBackdrop').hidden = false;
  document.body.style.overflow = 'hidden';
  $('#previewComingSoon').addEventListener('click', () => {
    closePreview();
    window.location.href = '/gala/campaigns/';
  });
}
function closePreview() {
  $('#previewBackdrop').hidden = true;
  document.body.style.overflow = '';
}
function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Unable to load secure checkout.'));
    document.head.appendChild(script);
  });
}
async function startTemplateCheckout(templateId) {
  const template = templates.find(item => item.id === templateId);
  if (!template || template.free) return;
  try {
    const response = await fetch('/api/payments/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ templateId: template.id })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) {
      notify(result.message || 'Razorpay checkout is being prepared. No payment has been taken.');
      return;
    }

    await loadRazorpayCheckout();
    const checkout = new window.Razorpay({
      key: result.keyId,
      order_id: result.order.id,
      amount: result.order.amount,
      currency: result.order.currency,
      name: 'GalaHub',
      description: template.name + ' celebration design',
      theme: { color: '#002858' },
      handler: async payment => {
        try {
          const verification = await fetch('/api/payments/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', accept: 'application/json' },
            body: JSON.stringify(payment)
          });
          const verified = await verification.json().catch(() => ({}));
          if (verification.ok && verified.success && verified.paymentStatus === 'captured') {
            notify('Payment verified. Your design order is recorded; delivery is being processed.');
          } else {
            notify(verified.message || 'Payment verification is pending. Please contact support before retrying.');
          }
        } catch {
          notify('Payment status could not be confirmed. Please contact support before retrying.');
        }
      },
      modal: { ondismiss: () => notify('Checkout closed. No payment confirmation was received.') }
    });
    checkout.open();
  } catch (error) {
    notify(error.message || 'Secure checkout is not available yet. No payment has been taken.');
  }
}

$('#templateGrid').addEventListener('click', event => {
  const preview = event.target.closest('[data-preview]');
  const buy = event.target.closest('[data-buy]');
  const freeUse = event.target.closest('[data-coming]');
  if (preview) {
    const template = templates.find(item => item.id === preview.dataset.preview);
    if (template) openPreview(template);
  }
  if (buy) startTemplateCheckout(buy.dataset.buy);
  if (freeUse) {
    notify('Free templates will be usable when campaign pages launch.');
    window.location.href = '/gala/campaigns/';
  }
});
$('#previewClose').addEventListener('click', closePreview);
$('#previewBackdrop').addEventListener('click', event => {
  if (event.target === $('#previewBackdrop')) closePreview();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closePreview();
});
$('#templateSearch').addEventListener('input', renderTemplates);
$('#categoryFilters').addEventListener('click', event => {
  const button = event.target.closest('[data-category]');
  if (!button) return;
  activeCategory = button.dataset.category;
  $$('.filter-chip').forEach(item => item.classList.toggle('active', item === button));
  renderTemplates();
});
$('#tierFilters').addEventListener('click', event => {
  const button = event.target.closest('[data-tier]');
  if (!button) return;
  activeTier = button.dataset.tier;
  $$('.tier-button').forEach(item => item.classList.toggle('active', item === button));
  renderTemplates();
});
$('#menuToggle').addEventListener('click', () => {
  const open = $('#mainNav').classList.toggle('open');
  $('#menuToggle').setAttribute('aria-expanded', String(open));
});
$$('.main-nav a').forEach(anchor => anchor.addEventListener('click', () => $('#mainNav').classList.remove('open')));

async function loadBlogPreview() {
  const mount = $('#blogPreviewGrid');
  try {
    let rows = [];
    const response = await fetch('/gala/data/articles.json');
    if (response.ok) {
      const data = await response.json();
      rows = data.articles || [];
    }
    if (!rows.length) {
      const response = await fetch('/gala/data/articles.json');
      rows = (await response.json()).slice(0, 6);
    }
    mount.innerHTML = rows.slice(0, 6).map(article =>
      '<a class="blog-preview-card" href="/gala/blog/' + encodeURIComponent(article.slug) + '/">' +
      '<img src="' + escapeHtml(article.image) + '" alt="' + escapeHtml(article.imageAlt || article.title) + '" loading="lazy">' +
      '<div><small>' + escapeHtml(article.category) + '</small><h3>' + escapeHtml(article.title) +
      '</h3><p>' + escapeHtml(article.excerpt) + '</p></div></a>'
    ).join('');
  } catch {
    mount.innerHTML = '<p>Explore the GalaHub blog for celebration ideas and practical guides.</p>';
  }
}
$('#year').textContent = new Date().getFullYear();
loadTemplates();
loadBlogPreview();
