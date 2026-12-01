'use strict';

const businessPhone = '0958700543';
const whatsapp = 'https://wa.me/593' + businessPhone.slice(1);
const pageSize = 12;
const seriesByFilter = { camisetas: 'C', tazas: 'T', jarros: 'T' };
const products = [
  { id: 'camiseta', name: 'Camiseta con DTF', group: 'camisetas', price: 10 },
  { id: 'taza-blanca', name: 'Taza blanca de 11 oz', group: 'tazas', price: 1.25 },
  { id: 'taza-magica', name: 'Taza mágica', group: 'tazas', price: 2.5 },
  { id: 'taza-infantil', name: 'Taza infantil para pintar', group: 'tazas', price: 4 },
  { id: 'jarro', name: 'Jarro cervecero', group: 'jarros', price: 5 }
];

const featured = ['C05', 'T01', 'C13', 'T03', 'C10', 'T20', 'C01', 'T07', 'C11', 'T33', 'C48', 'T28'];
const catalogById = new Map(window.catalogo.map(item => [item.id, item]));
const catalog = [...featured.map(id => catalogById.get(id)), ...window.catalogo.filter(item => !featured.includes(item.id))];
const dollar = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' });
const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const find = selector => document.querySelector(selector);
const grid = find('#designs');
const search = find('#search');
const more = find('#more');
const details = find('#design-dialog');
const order = find('#order-dialog');
const form = find('#order-form');
const select = find('#product');
const quantity = find('#quantity');
const sendLink = find('#whatsapp-link');
const asset = (item, thumb = false) => `assets/disenos/${item.id}${thumb ? '-mini' : ''}.webp`;

let filter = 'todos';
let shown = pageSize;
let viewedItem = null;
let orderedItem = null;
let designTrigger = null;
let orderTrigger = null;

function card(item) {
  const button = document.createElement('button');
  const picture = document.createElement('img');
  const caption = document.createElement('span');
  const label = document.createElement('span');
  const code = document.createElement('span');

  button.className = 'card';
  button.type = 'button';
  button.dataset.design = item.id;
  button.setAttribute('aria-label', `Ver diseño ${item.name}, ${item.id}`);

  picture.src = asset(item, true);
  picture.alt = '';
  picture.loading = 'lazy';
  picture.decoding = 'async';
  picture.width = 510;
  picture.height = 398;

  caption.className = 'card-info';
  label.className = 'card-title';
  label.textContent = item.name;
  code.className = 'card-code';
  code.textContent = item.id;

  caption.append(label, code);
  button.append(picture, caption);
  return button;
}

function render(appendFrom = 0) {
  const words = normalize(search.value).split(/\s+/).filter(Boolean);
  const matched = catalog.filter(item =>
    (filter === 'todos' || item.series === seriesByFilter[filter]) &&
    words.every(word => normalize(`${item.name} ${item.id}`).includes(word))
  );
  const visible = matched.slice(appendFrom, shown).map(card);
  if (appendFrom) {
    grid.append(...visible);
    visible[0]?.focus();
  } else {
    grid.replaceChildren(...visible);
  }
  const count = matched.length;
  find('#count').textContent = count === 1 ? '1 colección' : `${count} colecciones`;
  find('#empty').hidden = Boolean(count);
  more.hidden = count <= shown;

  for (const control of document.querySelectorAll('.tabs [data-filter]')) {
    control.setAttribute('aria-pressed', String(control.dataset.filter === filter));
  }
}

function updateEstimate() {
  const product = products.find(item => item.id === select.value);
  const amount = quantity.valueAsNumber;
  find('#estimate').textContent = product && Number.isInteger(amount) && quantity.validity.valid
    ? dollar.format(product.price * amount)
    : '…';
  sendLink.hidden = true;
}

function showOrder(item, trigger) {
  orderedItem = item;
  orderTrigger = trigger;
  const options = products.filter(product => !item || seriesByFilter[product.group] === item.series);
  const previous = select.value;
  select.replaceChildren(...options.map(product =>
    new Option(`${product.name} · ${dollar.format(product.price)}`, product.id)
  ));
  const preferred = options.find(product => product.group === filter) || options.find(product => product.id === previous);
  if (preferred) select.value = preferred.id;
  find('#selected-design').textContent = item ? `${item.name} · ${item.id}` : 'Diseño por elegir';
  updateEstimate();
  order.showModal();
  select.focus();
}

for (const trigger of document.querySelectorAll('[data-filter]')) {
  trigger.addEventListener('click', () => {
    filter = trigger.dataset.filter;
    shown = pageSize;
    search.value = '';
    render();
  });
}

search.addEventListener('input', () => {
  shown = pageSize;
  render();
});

more.addEventListener('click', () => {
  const previous = shown;
  shown += pageSize;
  render(previous);
});

grid.addEventListener('click', event => {
  const trigger = event.target.closest('[data-design]');
  if (!trigger) return;
  designTrigger = trigger;
  viewedItem = catalogById.get(trigger.dataset.design);
  find('#design-code').textContent = viewedItem.id + (viewedItem.series === 'C' ? ' · CAMISETAS' : ' · TAZAS Y JARROS');
  find('#design-name').textContent = viewedItem.name;
  const picture = find('#design-art');
  picture.src = asset(viewedItem);
  picture.alt = `Lámina completa de la colección ${viewedItem.name}, código ${viewedItem.id}`;
  details.showModal();
  find('.design-zoom').scrollTop = 0;
});

details.addEventListener('close', () => {
  if (!order.open) designTrigger?.focus({ preventScroll: true });
});

find('#choose-design').addEventListener('click', () => {
  details.close();
  showOrder(viewedItem, designTrigger);
});

for (const button of document.querySelectorAll('[data-order]')) {
  button.addEventListener('click', () => showOrder(null, button));
}
for (const dialog of [details, order]) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
}

order.addEventListener('close', () => orderTrigger?.focus({ preventScroll: true }));
form.addEventListener('input', updateEstimate);
form.addEventListener('submit', event => {
  event.preventDefault();
  const product = products.find(item => item.id === select.value);
  const notes = find('#notes').value.trim();
  const design = orderedItem ? `${orderedItem.name} (${orderedItem.id})` : 'Por elegir';
  const lines = [
    'Hola, JataxLab. Quiero cotizar un pedido navideño.',
    `Producto: ${product.name}`,
    `Diseño: ${design}`,
    `Cantidad: ${quantity.valueAsNumber}`
  ];
  if (notes) lines.push(`Detalles: ${notes}`);
  sendLink.href = `${whatsapp}?text=${encodeURIComponent(lines.join('\n'))}`;
  sendLink.hidden = false;
  sendLink.click();
});

find('#footer-whatsapp').href = whatsapp;
find('#footer-whatsapp').textContent = `WhatsApp · ${businessPhone.slice(0, 3)} ${businessPhone.slice(3, 6)} ${businessPhone.slice(6)}`;
render();
