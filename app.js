'use strict';

const businessPhone = '0958700543';
const whatsapp = 'https://wa.me/593' + businessPhone.slice(1);
const pageSize = 12;
const seriesByFilter = { camisetas: 'C', tazas: 'T', jarros: 'T' };
const products = [
  { id: 'camiseta-ninos', name: 'Camiseta para niños con DTF', group: 'camisetas', price: 8, startingAt: true },
  { id: 'camiseta-adultos', name: 'Camiseta para adultos con DTF', group: 'camisetas', price: 10, startingAt: true },
  { id: 'taza-blanca', name: 'Taza blanca de 11 oz', group: 'tazas', price: 8 },
  { id: 'taza-magica', name: 'Taza mágica', group: 'tazas', price: 12 },
  { id: 'taza-infantil', name: 'Taza infantil para pintar', group: 'tazas', price: 8 },
  { id: 'jarro', name: 'Jarro cervecero', group: 'jarros', price: 10 }
];

const shirtColors = [
  { id: 'blanca', label: 'Blanca', hex: '#ffffff' },
  { id: 'negra', label: 'Negra', hex: '#272931' },
  { id: 'roja', label: 'Roja', hex: '#b72639' },
  { id: 'verde', label: 'Verde', hex: '#227445' },
  { id: 'azul', label: 'Azul', hex: '#2155a4' }
];
const defaultShirtColor = shirtColors[0].id;

const featured = ['C05', 'T01', 'C13', 'T03', 'C10', 'T20', 'C01', 'T07', 'C11', 'T33', 'C48', 'T28'];
const catalogById = new Map(window.catalogo.map(item => [item.id, item]));
const catalog = [...featured.map(id => catalogById.get(id)), ...window.catalogo.filter(item => !featured.includes(item.id))];
const dollar = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' });
const formatPrice = (product, amount = 1) => (product.startingAt ? 'Desde ' : '') + dollar.format(product.price * amount);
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
const orderColorField = find('#order-shirt-color');
const orderColor = find('#shirt-color');
const sendLink = find('#whatsapp-link');
const orderItems = find('#order-items');
const orderNotes = find('#notes');
const orderStatus = find('#order-status');
const pickOrderDesign = find('#order-pick-design');
const cart = [];
const asset = (item, thumb = false) => `assets/disenos/${item.id}${thumb ? '-mini' : ''}.webp`;

let filter = 'todos';
let shown = pageSize;
let viewedItem = null;
let draftDesign = null;
let designTrigger = null;
let orderTrigger = null;

const previewProducts = [
  { id: 'camiseta', label: 'Camiseta', series: 'C', example: 'C05', position: [.43, .12] },
  { id: 'taza-blanca', label: 'Taza blanca', series: 'T', example: 'T01', position: [.49, .17] },
  { id: 'jarro', label: 'Jarro cervecero', series: 'T', example: 'T03', position: [.32, .16] },
  { id: 'taza-magica', label: 'Taza mágica', series: 'T', example: 'T20', position: [.17, .18] }
];
const sheetView = find('.design-zoom');
const mockupPanel = find('#mockup-panel');
const previewProduct = find('#preview-product');
const previewStage = find('#preview-stage');
const previewPhoto = find('#preview-photo');
const previewCanvas = find('#preview-art');
const previewTemperature = find('#preview-temperature');
const previewShirtColors = find('#preview-shirt-colors');
const coldMode = find('[name="temperatura"][value="cold"]');
const hotMode = find('[name="temperatura"][value="hot"]');
const picker = find('#preview-picker');
const previewSheet = find('#preview-sheet');
const cropOutline = find('#preview-crop');
const cropSize = find('#preview-size');
const previewStatus = find('#preview-status');
const pickerScroll = find('.picker-scroll');
let selectedCrop = null;
let draftCrop = null;
let cropCustomized = false;
let artwork = null;
let displayedMotif = null;
let motifImage = null;

const previewAsset = id => `assets/mockups/arte/${id}.webp`;
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

function segmentArtwork(pixels, width, height, threshold = 88) {
  const labels = new Uint32Array(width * height);
  const queue = new Uint32Array(labels.length);
  const motifs = [null];
  for (let start = 0; start < labels.length; start++) {
    if (labels[start] || pixels[start * 4 + 3] < threshold) continue;
    const id = motifs.length;
    let left = width;
    let top = height;
    let right = 0;
    let bottom = 0;
    let length = 1;
    queue[0] = start;
    labels[start] = id;
    for (let head = 0; head < length; head++) {
      const index = queue[head];
      const x = index % width;
      const y = Math.floor(index / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
          const neighbor = ny * width + nx;
          if (labels[neighbor] || pixels[neighbor * 4 + 3] < threshold) continue;
          labels[neighbor] = id;
          queue[length++] = neighbor;
        }
      }
    }
    motifs.push({ id, left, top, right, bottom, area: length });
  }
  return { pixels, width, height, labels, motifs };
}

function readArtwork(image) {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return segmentArtwork(data, canvas.width, canvas.height);
}

function nearestMotif(artwork, position, preferMain = false) {
  const { width, height, labels, motifs } = artwork;
  const x = Math.round(position[0] * (width - 1));
  const y = Math.round(position[1] * (height - 1));
  const selected = motifs[labels[y * width + x]];
  const minimum = preferMain ? Math.max(20, Math.floor(width * height * .002)) : 12;
  if (selected && selected.area >= minimum) return selected;

  let closest = null;
  let distance = Infinity;
  for (let i = 1; i < motifs.length; i++) {
    const motif = motifs[i];
    if (motif.area < minimum) continue;
    const dx = x - clamp(x, motif.left, motif.right);
    const dy = y - clamp(y, motif.top, motif.bottom);
    const next = dx * dx + dy * dy;
    if (next < distance || (next === distance && motif.area > closest.area)) {
      closest = motif;
      distance = next;
    }
  }
  return closest || selected;
}

function motifPixels(artwork, motif) {
  const { pixels, labels, width, height } = artwork;
  const left = Math.max(0, motif.left - 1);
  const top = Math.max(0, motif.top - 1);
  const right = Math.min(width - 1, motif.right + 1);
  const bottom = Math.min(height - 1, motif.bottom + 1);
  const outputWidth = right - left + 1;
  const outputHeight = bottom - top + 1;
  const output = new Uint8ClampedArray(outputWidth * outputHeight * 4);
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const index = y * width + x;
      const source = index * 4;
      if (!pixels[source + 3]) continue;
      const edge = !labels[index] && (
        (x > 0 && labels[index - 1] === motif.id) ||
        (x + 1 < width && labels[index + 1] === motif.id) ||
        (y > 0 && labels[index - width] === motif.id) ||
        (y + 1 < height && labels[index + width] === motif.id)
      );
      if (labels[index] !== motif.id && !edge) continue;
      const target = ((y - top) * outputWidth + x - left) * 4;
      output[target] = pixels[source];
      output[target + 1] = pixels[source + 1];
      output[target + 2] = pixels[source + 2];
      output[target + 3] = pixels[source + 3];
    }
  }
  return { output, width: outputWidth, height: outputHeight };
}

function makeMotifImage(artwork, motif) {
  const data = motifPixels(artwork, motif);
  const canvas = document.createElement('canvas');
  canvas.width = data.width;
  canvas.height = data.height;
  canvas.getContext('2d').putImageData(new ImageData(data.output, data.width, data.height), 0, 0);
  return canvas;
}

function paintMotif(canvas, motifImage, scale = 1) {
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  if (!motifImage) return;
  const factor = Math.min(canvas.width / motifImage.width, canvas.height / motifImage.height) * scale;
  const width = motifImage.width * factor;
  const height = motifImage.height * factor;
  context.drawImage(motifImage, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
}

function updateMotif(keepVisible = false, preferMain = false) {
  if (mockupPanel.hidden || picker.disabled || !previewSheet.naturalWidth) return;
  artwork ??= readArtwork(previewSheet);
  const motif = nearestMotif(artwork, selectedCrop, preferMain);
  if (!motif) return;
  if (motif !== displayedMotif) {
    displayedMotif = motif;
    motifImage = makeMotifImage(artwork, motif);
    const { width, height } = artwork;
    cropOutline.style.left = `${motif.left / width * 100}%`;
    cropOutline.style.top = `${motif.top / height * 100}%`;
    cropOutline.style.width = `${(motif.right - motif.left + 1) / width * 100}%`;
    cropOutline.style.height = `${(motif.bottom - motif.top + 1) / height * 100}%`;
    cropOutline.hidden = false;
  }
  paintMotif(previewCanvas, motifImage, Number(cropSize.value) / 100);
  if (keepVisible) {
    const middle = (motif.top + motif.bottom) / 2 / artwork.height * picker.offsetHeight;
    const top = pickerScroll.scrollTop;
    if (middle < top || middle > top + pickerScroll.clientHeight) {
      pickerScroll.scrollTop = middle - pickerScroll.clientHeight / 2;
    }
  }
}

function renderShirtColors() {
  const options = find('#shirt-color-options');
  for (const color of shirtColors) {
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'preview-shirt-color';
    input.value = color.id;
    input.checked = color.id === defaultShirtColor;

    const swatch = document.createElement('span');
    swatch.className = 'shirt-swatch';
    swatch.style.setProperty('--swatch-color', color.hex);
    swatch.setAttribute('aria-hidden', 'true');

    const label = document.createElement('label');
    label.className = 'shirt-color-choice';
    label.append(input, swatch, document.createTextNode(color.label));
    options.append(label);
    orderColor.add(new Option(color.label, color.id));
  }
}

function selectedPreviewColor() {
  return previewShirtColors.querySelector('input:checked').value;
}

function updatePreviewProduct() {
  const product = previewProducts.find(option => option.id === previewProduct.value);
  const magic = product.id === 'taza-magica';
  const cold = magic && coldMode.checked;
  const shirt = product.id === 'camiseta';
  const color = shirt ? shirtColors.find(option => option.id === selectedPreviewColor()) : null;
  previewTemperature.hidden = !magic;
  previewShirtColors.hidden = !shirt;
  const surface = magic && !cold ? 'taza-blanca' : product.id;
  previewStage.dataset.surface = surface;
  const photo = `assets/mockups/${surface}.webp`;
  if (previewPhoto.getAttribute('src') !== photo) previewPhoto.src = photo;
  const productLabel = color ? `${product.label} ${color.label.toLowerCase()}` : product.label;
  previewPhoto.alt = `${productLabel} · ${cold ? 'vista en frío' : 'vista del estampado'}`;
  previewStage.classList.toggle('shirt-tinted', Boolean(color && color.id !== defaultShirtColor));
  previewStage.style.setProperty('--shirt-color', color?.hex ?? 'transparent');
  previewCanvas.hidden = cold;
}

function setView(mode) {
  mockupPanel.hidden = mode !== 'mockup';
  sheetView.hidden = mode !== 'sheet';
  for (const button of details.querySelectorAll('[data-design-mode]')) {
    button.setAttribute('aria-pressed', String(button.dataset.designMode === mode));
  }
  if (!mockupPanel.hidden) updateMotif(true, !cropCustomized);
}

function openDesign(item, trigger, example = null) {
  designTrigger = trigger;
  viewedItem = item;
  find('#design-code').textContent = item.id + (item.series === 'C' ? ' · CAMISETAS' : ' · TAZAS Y JARROS');
  find('#design-name').textContent = item.name;
  const picture = find('#design-art');
  picture.src = asset(item);
  picture.alt = `Lámina completa de la colección ${item.name}, código ${item.id}`;

  const compatible = previewProducts.filter(product => product.series === item.series);
  const preferred = example || (filter === 'jarros' ? 'jarro' : compatible[0].id);
  previewProduct.replaceChildren(...compatible.map(product => new Option(product.label, product.id)));
  if (compatible.some(product => product.id === preferred)) previewProduct.value = preferred;
  hotMode.checked = true;
  updatePreviewProduct();
  selectedCrop = example
    ? previewProducts.find(product => product.id === example).position.slice()
    : item.series === 'C' ? [.45, .12] : [.16, .17];
  cropCustomized = false;
  artwork = null;
  displayedMotif = null;
  motifImage = null;
  cropSize.value = '100';
  pickerScroll.scrollTop = 0;
  cropOutline.hidden = true;
  picker.disabled = true;
  paintMotif(previewCanvas, null);
  previewStatus.textContent = '';
  previewSheet.onload = () => {
    picker.disabled = false;
    updateMotif(true, !cropCustomized);
  };
  previewSheet.onerror = () => {
    previewStatus.textContent = 'La vista previa no cargó. Puedes consultar la lámina completa.';
  };
  previewSheet.src = previewAsset(item.id);
  setView(example ? 'mockup' : 'sheet');
  details.showModal();
  sheetView.scrollTop = 0;
  if (previewSheet.complete && previewSheet.naturalWidth) previewSheet.onload();
}

for (const button of details.querySelectorAll('[data-design-mode]')) {
  button.addEventListener('click', () => setView(button.dataset.designMode));
}
previewProduct.addEventListener('change', updatePreviewProduct);
previewTemperature.addEventListener('change', updatePreviewProduct);
previewShirtColors.addEventListener('change', updatePreviewProduct);

picker.addEventListener('click', event => {
  if (!event.detail) return;
  const box = previewSheet.getBoundingClientRect();
  selectedCrop = [clamp((event.clientX - box.left) / box.width, 0, 1), clamp((event.clientY - box.top) / box.height, 0, 1)];
  cropCustomized = true;
  updateMotif();
});

picker.addEventListener('keydown', event => {
  const movement = { ArrowLeft: [-.035, 0], ArrowRight: [.035, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[event.key];
  if (!movement) return;
  event.preventDefault();
  selectedCrop = selectedCrop.map((value, index) => clamp(value + movement[index], 0, 1));
  cropCustomized = true;
  updateMotif(true);
});

cropSize.addEventListener('input', () => paintMotif(previewCanvas, motifImage, Number(cropSize.value) / 100));

for (const button of document.querySelectorAll('[data-example]')) {
  const product = previewProducts.find(option => option.id === button.dataset.example);
  button.addEventListener('click', () => openDesign(catalogById.get(product.example), button, product.id));
  const canvas = button.querySelector('[data-sample-art]');
  if (!canvas) continue;
  const art = new Image();
  art.onload = () => {
    const sampleArt = readArtwork(art);
    const motif = nearestMotif(sampleArt, product.position, true);
    if (motif) paintMotif(canvas, makeMotifImage(sampleArt, motif));
  };
  art.src = previewAsset(product.example);
}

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
  find('#estimate').textContent = product && quantity.validity.valid
    ? formatPrice(product, quantity.valueAsNumber)
    : '…';
}

function updateOrderColor() {
  const shirt = products.find(product => product.id === select.value)?.group === 'camisetas';
  orderColorField.hidden = !shirt;
  orderColor.disabled = !shirt;
}

function resetDraft(item = null, preferredId = null, crop = null, color = defaultShirtColor) {
  draftDesign = item;
  draftCrop = crop;
  const options = products.filter(product => !item || seriesByFilter[product.group] === item.series);
  const previous = select.value;
  select.replaceChildren(...options.map(product =>
    new Option(`${product.name} · ${formatPrice(product)}`, product.id)
  ));
  const preferred = options.find(product => product.id === preferredId)
    || options.find(product => product.group === filter)
    || options.find(product => product.id === previous);
  if (preferred) select.value = preferred.id;
  orderColor.value = color;
  updateOrderColor();
  quantity.value = '1';
  orderNotes.value = '';
  find('#selected-design').textContent = item ? `${item.name} · ${item.id}` : 'Diseño por elegir';
  pickOrderDesign.textContent = item ? 'Cambiar diseño' : 'Elegir diseño';
  updateEstimate();
}

function showOrder(item, trigger, preferredId = null, crop = null, color = defaultShirtColor) {
  resetDraft(item, preferredId, crop, color);
  orderTrigger = trigger;
  order.showModal();
  find('.order-body').scrollTop = 0;
  select.focus({ preventScroll: true });
}

function orderPrice() {
  const subtotal = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  return (cart.some(line => line.product.startingAt) ? 'Desde ' : '') + dollar.format(subtotal);
}

function designLabel(design) {
  return design ? `${design.name} (${design.id})` : 'Por elegir';
}

function whatsappOrder() {
  const message = ['Hola, JataxLab. Quiero cotizar este pedido navideño.'];
  cart.forEach((line, index) => {
    message.push('', `${index + 1}. ${line.product.name}`, `Cantidad: ${line.quantity}`,
      `Diseño: ${designLabel(line.design)}`, `Subtotal: ${formatPrice(line.product, line.quantity)}`);
    if (line.color) message.push(`Color: ${line.color}`);
    if (line.crop) {
      const [x, y] = line.crop.position.map(value => Math.round(value * 100));
      message.push(`Motivo elegido: ${x}% desde la izquierda y ${y}% desde arriba en la lámina. Tamaño en la vista previa: ${line.crop.size}%.`);
    }
    if (line.notes) message.push(`Detalles: ${line.notes}`);
  });
  message.push('', `Total referencial: ${orderPrice()}`);
  return `${whatsapp}?text=${encodeURIComponent(message.join('\n'))}`;
}

function buildOrderRow(line, index) {
  const row = find('#order-row').content.firstElementChild.cloneNode(true);
  row.dataset.line = String(index);
  row.querySelector('[data-line-product]').textContent = line.product.name;
  row.querySelector('[data-line-design]').textContent = `Diseño: ${designLabel(line.design)}`;
  const color = row.querySelector('[data-line-color]');
  color.hidden = !line.color;
  color.textContent = line.color ? `Color: ${line.color}` : '';
  const notes = row.querySelector('[data-line-notes]');
  notes.textContent = line.notes;
  notes.hidden = !line.notes;
  row.querySelector('[data-line-price]').textContent = formatPrice(line.product, line.quantity);
  row.querySelector('[data-line-quantity]').textContent = line.quantity;
  const label = `${line.product.name}, artículo ${index + 1}`;
  const subtract = row.querySelector('[data-step="-1"]');
  const add = row.querySelector('[data-step="1"]');
  subtract.disabled = line.quantity <= 1;
  add.disabled = line.quantity >= Number(quantity.max);
  subtract.setAttribute('aria-label', `Reducir cantidad de ${label}`);
  add.setAttribute('aria-label', `Aumentar cantidad de ${label}`);
  row.querySelector('[data-remove]').setAttribute('aria-label', `Quitar ${label}`);
  return row;
}

function renderOrder() {
  orderItems.replaceChildren(...cart.map(buildOrderRow));
  const units = cart.reduce((sum, line) => sum + line.quantity, 0);
  const count = `${units} ${units === 1 ? 'unidad' : 'unidades'}`;
  find('#order-count').textContent = count;
  find('#order-total').textContent = `Total referencial · ${orderPrice()}`;
  find('#order-empty').hidden = cart.length > 0;
  const badge = find('#header-order-count');
  badge.hidden = units === 0;
  badge.textContent = `(${units})`;
  sendLink.hidden = cart.length === 0;
  if (cart.length) sendLink.href = whatsappOrder();
  else sendLink.removeAttribute('href');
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
  openDesign(catalogById.get(trigger.dataset.design), trigger);
});

details.addEventListener('close', () => {
  if (!order.open) designTrigger?.focus({ preventScroll: true });
});

find('#choose-design').addEventListener('click', () => {
  const pickedProduct = mockupPanel.hidden ? null : previewProduct.value;
  const crop = !mockupPanel.hidden && displayedMotif ? { position: selectedCrop.slice(), size: cropSize.value } : null;
  details.close();
  const color = pickedProduct === 'camiseta' ? selectedPreviewColor() : defaultShirtColor;
  showOrder(viewedItem, designTrigger, pickedProduct, crop, color);
});

for (const button of document.querySelectorAll('[data-order]')) {
  button.addEventListener('click', () => showOrder(null, button));
}
for (const dialog of [details, order]) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
}

order.addEventListener('close', () => orderTrigger?.focus({ preventScroll: true }));
pickOrderDesign.addEventListener('click', () => {
  orderTrigger = search;
  order.close();
});

select.addEventListener('change', updateOrderColor);
form.addEventListener('input', updateEstimate);
form.addEventListener('submit', event => {
  event.preventDefault();
  const product = products.find(item => item.id === select.value);
  if (!product || !quantity.validity.valid) return;
  cart.push({
    product,
    design: draftDesign,
    crop: draftCrop,
    color: !orderColor.disabled ? orderColor.selectedOptions[0].text : null,
    quantity: quantity.valueAsNumber,
    notes: orderNotes.value.trim()
  });
  renderOrder();
  orderStatus.textContent = `Se agregó ${product.name}. ${find('#order-count').textContent} en el pedido.`;
  resetDraft(null, product.id, null, orderColor.value);
});

orderItems.addEventListener('click', event => {
  const button = event.target.closest('[data-step], [data-remove]');
  if (!button) return;
  const index = Number(button.closest('[data-line]').dataset.line);
  const line = cart[index];
  if (button.hasAttribute('data-remove')) {
    cart.splice(index, 1);
    renderOrder();
    orderStatus.textContent = `Se quitó ${line.product.name} del pedido.`;
    const nextRow = orderItems.children[Math.min(index, cart.length - 1)];
    (nextRow?.querySelector('[data-remove]') ?? form.querySelector('[type="submit"]')).focus();
    return;
  }

  const step = Number(button.dataset.step);
  line.quantity = clamp(line.quantity + step, 1, Number(quantity.max));
  renderOrder();
  orderStatus.textContent = `${line.product.name}, cantidad ${line.quantity}.`;
  const row = orderItems.children[index];
  (row.querySelector(`[data-step="${step}"]:enabled`) ?? row.querySelector('[data-step]:enabled')).focus();
});

find('#footer-whatsapp').href = whatsapp;
find('#footer-whatsapp').textContent = `WhatsApp · ${businessPhone.slice(0, 3)} ${businessPhone.slice(3, 6)} ${businessPhone.slice(6)}`;
renderShirtColors();
render();
renderOrder();
