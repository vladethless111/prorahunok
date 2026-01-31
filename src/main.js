import { formatPrice, numberToUkrainianMoneyWordsNoDigits } from './lib/money.js';
import { triggerPrint } from './lib/print.js';
import {
  loadSuppliers,
  saveSuppliers,
  loadBuyers,
  saveBuyers,
  loadProducts,
  saveProducts,
  getInvoiceCounter,
  incrementInvoiceCounter,
  formatInvoiceNumber,
  loadInvoiceSettings,
  saveInvoiceSettings,
  resetInvoiceCounter,
  resetToDefault,
} from './lib/storage.js';

import suppliersDefault from './data/suppliers.json';
import buyersDefault from './data/buyers.json';
import productsDefault from './data/products.json';

// ========== State ==========
let suppliers = [];
let buyers = [];
let products = [];
let invoiceNumber = 1;
let currentDate = formatDate(new Date());

// Template form state
const formState = {
  supplierId: '',
  buyerId: '',
  date: currentDate,
  rows: [],
  printDocType: 'invoice',
};

const MAX_ROWS = 10;
const MIN_ROWS = 1;

function createEmptyRow(num = 1) {
  return {
    num,
    categoryId: '',
    itemId: '',
    unit: '',
    qty: 0,
    price: 0,
    sum: 0,
  };
}

function addRow() {
  if (formState.rows.length >= MAX_ROWS) return;
  const num = formState.rows.length + 1;
  formState.rows.push(createEmptyRow(num));
  formState.rows.forEach((r, i) => { r.num = i + 1; });
  render();
  bindEvents();
  bindTemplateEvents();
  updatePreview();
  updatePrintButton();
}

function removeRow(index) {
  if (formState.rows.length <= MIN_ROWS) return;
  formState.rows.splice(index, 1);
  formState.rows.forEach((r, i) => { r.num = i + 1; });
  render();
  bindEvents();
  bindTemplateEvents();
  updatePreview();
  updatePrintButton();
}

// ========== Helpers ==========
function formatDate(d) {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}.${month}.${year}`;
}

function parseDate(str) {
  const [d, m, y] = str.split('.');
  if (!d || !m || !y) return new Date();
  return new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
}

function formatDateDisplay(str) {
  if (!str) return '';
  const [d, m, y] = str.split('.');
  return `${d}.${m}.${y} року`;
}

// ========== Init ==========
function init() {
  suppliers = loadSuppliers(suppliersDefault) || suppliersDefault;
  buyers = loadBuyers(buyersDefault) || buyersDefault;
  products = loadProducts(productsDefault) || productsDefault;
  invoiceNumber = getInvoiceCounter();
  if (formState.rows.length === 0) {
    formState.rows = [createEmptyRow(1)];
  }

  render();
  bindEvents();
}

// ========== Render ==========
function render() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <nav class="tabs">
      <button class="tab active" data-tab="template">Шаблон</button>
      <button class="tab" data-tab="suppliers">Дані ФОП</button>
      <button class="tab" data-tab="products">Дані товару</button>
      <button class="tab" data-tab="buyers">Дані покупці</button>
      <button class="tab" data-tab="settings">Налаштування</button>
    </nav>

    <div class="content">
      <div id="panel-template" class="panel active">${renderTemplatePanel()}</div>
      <div id="panel-suppliers" class="panel">${renderSuppliersPanel()}</div>
      <div id="panel-products" class="panel">${renderProductsPanel()}</div>
      <div id="panel-buyers" class="panel">${renderBuyersPanel()}</div>
      <div id="panel-settings" class="panel">${renderSettingsPanel()}</div>
    </div>

    <div id="print-area" class="print-area no-screen">${renderPrintArea()}</div>
  `;

  // Re-attach template handlers
  if (document.querySelector('#panel-template.active')) {
    bindTemplateEvents();
  }
}

function renderTemplatePanel() {
  const supplier = suppliers.find(s => s.id === formState.supplierId);
  const buyer = buyers.find(b => b.id === formState.buyerId);
  const total = formState.rows.reduce((acc, r) => acc + (r.sum || 0), 0);
  const canPrint = !!(
    formState.supplierId &&
    formState.buyerId &&
    formState.rows.some(r => r.categoryId && r.itemId && (r.qty || 0) > 0)
  );

  const canAddRow = formState.rows.length < MAX_ROWS;
  const canRemoveRow = formState.rows.length > MIN_ROWS;

  const rowSelects = formState.rows.map((row, i) => {
    const cat = products.find(p => p.categoryId === row.categoryId);
    const items = cat ? cat.items : [];
    const item = cat ? cat.items.find(it => it.id === row.itemId) : null;

    const catOptions = `<option value="">— Категорія —</option>` +
      products.map(p => `<option value="${p.categoryId}" ${row.categoryId === p.categoryId ? 'selected' : ''}>${escapeHtml(p.categoryName)}</option>`).join('');

    const itemOptions = `<option value="">— Товар —</option>` +
      items.map(it => `<option value="${it.id}" ${row.itemId === it.id ? 'selected' : ''}>${escapeHtml(it.name)} — ${formatPrice(it.price)} грн.</option>`).join('');

    const sum = (row.qty || 0) * (row.price || 0);
    const unit = row.unit || (cat ? cat.unit : '');

    return `
      <tr data-row="${i}">
        <td>${row.num}</td>
        <td><select class="row-category" data-row="${i}">${catOptions}</select></td>
        <td><select class="row-item" data-row="${i}">${itemOptions}</select></td>
        <td><input type="text" class="row-unit" data-row="${i}" value="${escapeHtml(unit)}" placeholder="пара"></td>
        <td><input type="number" class="row-qty" data-row="${i}" value="${row.qty || ''}" min="0" step="1"></td>
        <td><input type="text" class="row-price" data-row="${i}" value="${row.price ? formatPrice(row.price) : ''}" readonly></td>
        <td><input type="text" class="row-sum" data-row="${i}" value="${sum ? formatPrice(sum) : '0,00'}" readonly></td>
        <td class="actions"><button class="btn btn-sm btn-danger btn-remove-row" data-row="${i}" ${!canRemoveRow ? 'disabled' : ''}>Видалити</button></td>
      </tr>
    `;
  }).join('');

  return `
    <div class="template-layout">
      <div class="template-form">
        <h2>Форма накладної</h2>
        <div class="form-grid">
          <div class="form-group">
            <label>Постачальник</label>
            <select id="supplier-select">
              <option value="">— Оберіть —</option>
              ${suppliers.map(s => `<option value="${s.id}" ${formState.supplierId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Покупець</label>
            <select id="buyer-select">
              <option value="">— Оберіть —</option>
              ${buyers.map(b => `<option value="${b.id}" ${formState.buyerId === b.id ? 'selected' : ''}>${escapeHtml(b.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Номер накладної</label>
          <input type="text" id="invoice-num" value="${formatInvoiceNumber(invoiceNumber)}" readonly>
        </div>
        <div class="form-group">
          <label>Дата</label>
          <input type="date" id="invoice-date" value="${dateToInput(formState.date)}">
        </div>
        <p style="font-size:0.85rem;color:#666;">Відображення: ${formatDateDisplay(formState.date)}</p>

        <div class="products-header">
          <h3 style="margin:0;">Товари</h3>
          <button class="btn" id="btn-add-row" ${canAddRow ? '' : 'disabled'}>Додати рядок</button>
        </div>
        <div class="table-scroll">
          <table class="data-table invoice-table">
            <colgroup>
              <col class="col-num"><col class="col-category"><col class="col-product"><col class="col-unit"><col class="col-qty"><col class="col-price"><col class="col-sum"><col class="col-action">
            </colgroup>
            <thead>
              <tr><th>№</th><th>Категорія</th><th>Товар</th><th>Од.</th><th>К-сть</th><th>Ціна</th><th>Сума</th><th>Дія</th></tr>
            </thead>
            <tbody>
              ${rowSelects}
            </tbody>
          </table>
        </div>

        <div class="toolbar" style="margin-top:1rem;">
          <button class="btn btn-primary" id="btn-new">Нова накладна</button>
          <button class="btn btn-primary btn-print-invoice" ${canPrint ? '' : 'disabled'}>Друк / PDF — Накладна</button>
          <button class="btn btn-primary btn-print-account" ${canPrint ? '' : 'disabled'}>Друк / PDF — Рахунок</button>
        </div>
      </div>
      <div class="preview-wrap">
        <div id="preview-a4" class="print-area">${renderPrintArea()}</div>
      </div>
    </div>
  `;
}

function renderPrintArea(docType = formState.printDocType) {
  const supplier = suppliers.find(s => s.id === formState.supplierId);
  const buyer = buyers.find(b => b.id === formState.buyerId);

  const validRows = formState.rows.filter(r => r.categoryId && r.itemId && (r.qty || 0) > 0);
  const total = validRows.reduce((acc, r) => acc + (r.sum || 0), 0);

  const supplierBlock = supplier ? `
    <div class="supplier-block">
      <strong>Постачальник:</strong> ${escapeHtml(supplier.name)}<br>
      ${escapeHtml(supplier.address)}<br>
      <strong>Рахунок №:</strong> ${escapeHtml(supplier.iban)}<br>
      ${escapeHtml(supplier.bank)}<br>
      <strong>Код одержувача:</strong> ${escapeHtml(supplier.code)}
    </div>
  ` : '<div class="supplier-block"><strong>Постачальник:</strong> —</div>';

  const buyerBlock = buyer ? `
    <div class="buyer-block">
      <strong>Покупець:</strong> ${escapeHtml(buyer.name)}<br>
      <strong>Платник:</strong> той самий
      ${buyer.contract ? `<br><span class="contract-row">згідно договору ${escapeHtml(buyer.contract)}</span>` : ''}
    </div>
  ` : '<div class="buyer-block"><strong>Покупець:</strong> —<br><strong>Платник:</strong> —</div>';

  const rowsHtml = validRows.map((row, i) => {
    const cat = products.find(p => p.categoryId === row.categoryId);
    const item = cat ? cat.items.find(it => it.id === row.itemId) : null;
    const productName = item ? `${cat.categoryName} — ${item.name}` : '';
    const sum = (row.qty || 0) * (row.price || 0);
    return `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(productName)}</td>
        <td>${escapeHtml(row.unit || (cat ? cat.unit : ''))}</td>
        <td>${row.qty || ''}</td>
        <td>${formatPrice(row.price || 0)}</td>
        <td>${formatPrice(sum)}</td>
      </tr>
    `;
  }).join('');

  const totalWordsNoDigits = numberToUkrainianMoneyWordsNoDigits(total);

  const titleText = docType === 'account'
    ? `Рахунок № ${formatInvoiceNumber(invoiceNumber)}`
    : `Видаткова накладна № ${formatInvoiceNumber(invoiceNumber)}`;

  const signBlock = supplier
    ? `<div class="sign-row"><strong>Відпустив:</strong> ${escapeHtml(supplier.signShort)}<br><strong>Б.П.:</strong></div>`
    : '<div class="sign-row"><strong>Відпустив:</strong> —</div>';

  return `
    ${supplierBlock}
    ${buyerBlock}
    <div class="invoice-title">${titleText}</div>
    <div class="invoice-date">від ${formatDateDisplay(formState.date)}</div>
    <table class="print-invoice-table">
      <colgroup>
        <col style="width:4%"><col style="width:42%"><col style="width:12%"><col style="width:12%"><col style="width:15%"><col style="width:15%">
      </colgroup>
      <thead>
        <tr><th>№</th><th>Товар</th><th>Од.</th><th>К-сть</th><th>Ціна</th><th>Сума</th></tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
    <div class="totals">
      <p style="text-align:right;"><strong>Разом:</strong> ${formatPrice(total)}</p>
      <p><strong>Всього на суму:</strong> ${formatPrice(total)} грн.</p>
      <p class="total-words">${totalWordsNoDigits}</p>
    </div>
    ${signBlock}
  `;
}

function dateToInput(dateStr) {
  if (!dateStr) return '';
  const [d, m, y] = dateStr.split('.');
  return `${y}-${m}-${d}`;
}

function inputToDate(val) {
  if (!val) return formatDate(new Date());
  const [y, m, d] = val.split('-');
  return `${d}.${m}.${y}`;
}

function escapeHtml(s) {
  if (s == null) return '';
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

function renderSuppliersPanel() {
  return `
    <h2>Дані ФОП (постачальники)</h2>
    <div class="toolbar">
      <button class="btn" id="btn-supplier-add">+ Додати</button>
      <button class="btn" id="btn-supplier-export">Експорт JSON</button>
      <button class="btn" id="btn-supplier-import">Імпорт JSON</button>
      <button class="btn" id="btn-supplier-reset">Скинути до базових</button>
      <input type="file" class="file-input" id="supplier-file" accept=".json">
    </div>
    <table class="data-table" id="suppliers-table">
      <thead>
        <tr><th>Назва</th><th>Адреса</th><th>IBAN</th><th>Банк</th><th>Код</th><th>Підпис</th><th></th></tr>
      </thead>
      <tbody>
        ${suppliers.map((s, i) => `
          <tr data-id="${s.id}">
            <td><input value="${escapeHtml(s.name)}" data-field="name"></td>
            <td><input value="${escapeHtml(s.address)}" data-field="address"></td>
            <td><input value="${escapeHtml(s.iban)}" data-field="iban"></td>
            <td><input value="${escapeHtml(s.bank || '')}" data-field="bank"></td>
            <td><input value="${escapeHtml(s.code)}" data-field="code"></td>
            <td><input value="${escapeHtml(s.signShort)}" data-field="signShort"></td>
            <td class="actions"><button class="btn btn-sm btn-delete-supplier" data-id="${s.id}">Видалити</button></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function renderBuyersPanel() {
  return `
    <h2>Дані покупці</h2>
    <div class="toolbar">
      <button class="btn" id="btn-buyer-add">+ Додати</button>
      <button class="btn" id="btn-buyer-export">Експорт JSON</button>
      <button class="btn" id="btn-buyer-import">Імпорт JSON</button>
      <button class="btn" id="btn-buyer-reset">Скинути до базових</button>
      <input type="file" class="file-input" id="buyer-file" accept=".json">
    </div>
    <table class="data-table" id="buyers-table">
      <thead>
        <tr><th>Покупець</th><th>Договір</th><th></th></tr>
      </thead>
      <tbody>
        ${buyers.map(s => `
          <tr data-id="${s.id}">
            <td><input value="${escapeHtml(s.name)}" data-field="name"></td>
            <td><input value="${escapeHtml(s.contract)}" data-field="contract"></td>
            <td class="actions"><button class="btn btn-sm btn-delete-buyer" data-id="${s.id}">Видалити</button></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function renderProductsPanel() {
  const rows = products.map(cat => `
    <div class="product-category" data-category-id="${cat.categoryId}">
      <h4>${escapeHtml(cat.categoryName)} (одиниця: <input type="text" value="${escapeHtml(cat.unit)}" data-field="unit" style="width:80px">)</h4>
      <div class="product-items">
        ${cat.items.map(it => `
          <div class="product-item" data-item-id="${it.id}">
            <input type="text" value="${escapeHtml(it.name)}" data-field="name" placeholder="Назва" style="flex:1">
            <input type="number" value="${it.price}" data-field="price" placeholder="Ціна" step="0.01" min="0" style="width:80px">
            <button class="btn btn-sm btn-delete-product-item" data-cid="${cat.categoryId}" data-iid="${it.id}">×</button>
          </div>
        `).join('')}
      </div>
      <button class="btn btn-sm" style="margin-top:0.5rem" data-add-item="${cat.categoryId}">+ Додати товар</button>
    </div>
  `).join('');

  return `
    <h2>Дані товару</h2>
    <div class="toolbar">
      <button class="btn" id="btn-product-add-cat">+ Додати категорію</button>
      <button class="btn" id="btn-product-export">Експорт JSON</button>
      <button class="btn" id="btn-product-import">Імпорт JSON</button>
      <button class="btn" id="btn-product-reset">Скинути до базових</button>
      <input type="file" class="file-input" id="product-file" accept=".json">
    </div>
    <div id="products-list">${rows}</div>
  `;
}

function renderSettingsPanel() {
  const settings = loadInvoiceSettings();
  return `
    <h2>Налаштування</h2>
    <div class="settings-form">
      <div class="form-group">
        <label>Префікс номера накладної</label>
        <input type="text" id="setting-prefix" value="${escapeHtml(settings.prefix || '')}" placeholder="наприклад INV-">
      </div>
      <div class="form-group">
        <label>Довжина номера (цифри)</label>
        <input type="number" id="setting-length" value="${settings.length || 6}" min="1" max="10">
      </div>
      <div class="form-group">
        <label>Початкове значення лічильника</label>
        <input type="number" id="setting-start" value="${settings.startValue || 1}" min="1">
      </div>
      <div class="toolbar">
        <button class="btn" id="btn-settings-save">Зберегти налаштування</button>
        <button class="btn" id="btn-counter-reset">Скинути лічильник</button>
      </div>
      <p style="margin-top:1rem;color:#666;">Поточний номер: <strong>${formatInvoiceNumber(invoiceNumber)}</strong></p>
    </div>
  `;
}

// ========== Update preview ==========
function updatePreview() {
  const el = document.getElementById('preview-a4');
  if (el) el.innerHTML = renderPrintArea();
  const printEl = document.getElementById('print-area');
  if (printEl) printEl.innerHTML = renderPrintArea();
}

// ========== Sync form state from row ==========
function syncRowFromForm(rowIndex) {
  const row = formState.rows[rowIndex];
  const cat = products.find(p => p.categoryId === row.categoryId);
  const item = cat ? cat.items.find(it => it.id === row.itemId) : null;
  if (item) {
    row.price = item.price;
    if (!row.unit && cat) row.unit = cat.unit;
  }
  row.sum = (row.qty || 0) * (row.price || 0);
}

// ========== Recalculate and update ==========
function recalcAndUpdate() {
  formState.rows.forEach((row, i) => syncRowFromForm(i));
  updatePreview();
  updatePrintButton();
}

function updatePrintButton() {
  const canPrint = !!(
    formState.supplierId &&
    formState.buyerId &&
    formState.rows.some(r => r.categoryId && r.itemId && (r.qty || 0) > 0)
  );
  document.querySelectorAll('.btn-print-invoice, .btn-print-account').forEach(btn => {
    if (btn) btn.disabled = !canPrint;
  });
  const addRowBtn = document.getElementById('btn-add-row');
  if (addRowBtn) addRowBtn.disabled = formState.rows.length >= MAX_ROWS;
}

// ========== Bind events ==========
function bindEvents() {
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      const id = tab.dataset.tab;
      document.getElementById(`panel-${id}`).classList.add('active');
      if (id === 'template') bindTemplateEvents();
      if (id === 'suppliers') bindSuppliersEvents();
      if (id === 'buyers') bindBuyersEvents();
      if (id === 'products') bindProductsEvents();
      if (id === 'settings') bindSettingsEvents();
    });
  });
}

function bindTemplateEvents() {
  const supplierSelect = document.getElementById('supplier-select');
  const buyerSelect = document.getElementById('buyer-select');
  const invoiceDate = document.getElementById('invoice-date');
  const btnNew = document.getElementById('btn-new');

  if (supplierSelect) {
    supplierSelect.onchange = () => {
      formState.supplierId = supplierSelect.value;
      updatePreview();
      updatePrintButton();
    };
  }
  if (buyerSelect) {
    buyerSelect.onchange = () => {
      formState.buyerId = buyerSelect.value;
      updatePreview();
      updatePrintButton();
    };
  }
  if (invoiceDate) {
    invoiceDate.onchange = () => {
      formState.date = inputToDate(invoiceDate.value);
      updatePreview();
    };
  }
  if (btnNew) {
    btnNew.onclick = () => {
      invoiceNumber = incrementInvoiceCounter();
      formState.supplierId = '';
      formState.buyerId = '';
      formState.date = formatDate(new Date());
      formState.rows = [createEmptyRow(1)];
      document.getElementById('supplier-select').value = '';
      document.getElementById('buyer-select').value = '';
      document.getElementById('invoice-date').value = dateToInput(formState.date);
      document.getElementById('invoice-num').value = formatInvoiceNumber(invoiceNumber);
      render();
      bindEvents();
      bindTemplateEvents();
      updatePreview();
      updatePrintButton();
    };
  }

  const btnAddRow = document.getElementById('btn-add-row');
  if (btnAddRow) {
    btnAddRow.onclick = () => addRow();
  }

  document.querySelectorAll('.btn-remove-row').forEach(btn => {
    btn.onclick = () => {
      const i = parseInt(btn.dataset.row);
      removeRow(i);
    };
  });

  document.querySelectorAll('.btn-print-invoice').forEach(btn => {
    btn.onclick = async () => {
      formState.printDocType = 'invoice';
      const pa = document.getElementById('print-area');
      if (pa) pa.innerHTML = renderPrintArea('invoice');
      pa.classList.remove('no-screen');
      await new Promise(r => requestAnimationFrame(r));
      await new Promise(r => requestAnimationFrame(r));
      triggerPrint();
      pa.classList.add('no-screen');
    };
  });

  document.querySelectorAll('.btn-print-account').forEach(btn => {
    btn.onclick = async () => {
      formState.printDocType = 'account';
      const pa = document.getElementById('print-area');
      if (pa) pa.innerHTML = renderPrintArea('account');
      pa.classList.remove('no-screen');
      await new Promise(r => requestAnimationFrame(r));
      await new Promise(r => requestAnimationFrame(r));
      triggerPrint();
      pa.classList.add('no-screen');
    };
  });

  document.querySelectorAll('.row-category').forEach(sel => {
    sel.onchange = () => {
      const i = parseInt(sel.dataset.row);
      const catId = sel.value;
      formState.rows[i].categoryId = catId;
      formState.rows[i].itemId = '';
      formState.rows[i].price = 0;
      formState.rows[i].unit = '';
      formState.rows[i].sum = 0;
      const cat = products.find(p => p.categoryId === catId);
      const itemSelect = document.querySelector(`.row-item[data-row="${i}"]`);
      if (itemSelect) {
        itemSelect.innerHTML = '<option value="">— Товар —</option>' +
          (cat ? cat.items.map(it => `<option value="${it.id}">${escapeHtml(it.name)} — ${formatPrice(it.price)} грн.</option>`).join('') : '');
      }
      const unitInput = document.querySelector(`.row-unit[data-row="${i}"]`);
      if (unitInput) unitInput.value = cat ? cat.unit : '';
      formState.rows[i].unit = cat ? cat.unit : '';
      document.querySelector(`.row-qty[data-row="${i}"]`).value = '';
      document.querySelector(`.row-price[data-row="${i}"]`).value = '';
      document.querySelector(`.row-sum[data-row="${i}"]`).value = '0,00';
      updatePreview();
      updatePrintButton();
    };
  });

  document.querySelectorAll('.row-item').forEach(sel => {
    sel.onchange = () => {
      const i = parseInt(sel.dataset.row);
      const itemId = sel.value;
      formState.rows[i].itemId = itemId;
      const cat = products.find(p => p.categoryId === formState.rows[i].categoryId);
      const item = cat ? cat.items.find(it => it.id === itemId) : null;
      if (item) {
        formState.rows[i].price = item.price;
        if (!formState.rows[i].unit && cat) formState.rows[i].unit = cat.unit;
        const unitInput = document.querySelector(`.row-unit[data-row="${i}"]`);
        if (unitInput && !unitInput.value) unitInput.value = cat.unit;
      }
      syncRowFromForm(i);
      const sumInput = document.querySelector(`.row-sum[data-row="${i}"]`);
      const priceInput = document.querySelector(`.row-price[data-row="${i}"]`);
      if (sumInput) sumInput.value = formatPrice(formState.rows[i].sum);
      if (priceInput) priceInput.value = formatPrice(formState.rows[i].price);
      updatePreview();
      updatePrintButton();
    };
  });

  document.querySelectorAll('.row-unit').forEach(inp => {
    inp.onchange = () => {
      const i = parseInt(inp.dataset.row);
      formState.rows[i].unit = inp.value;
      updatePreview();
    };
  });

  document.querySelectorAll('.row-qty').forEach(inp => {
    inp.oninput = inp.onchange = () => {
      const i = parseInt(inp.dataset.row);
      formState.rows[i].qty = parseFloat(inp.value) || 0;
      syncRowFromForm(i);
      const sumInput = document.querySelector(`.row-sum[data-row="${i}"]`);
      if (sumInput) sumInput.value = formatPrice(formState.rows[i].sum);
      updatePreview();
      updatePrintButton();
    };
  });
}

function bindSuppliersEvents() {
  const addBtn = document.getElementById('btn-supplier-add');
  const exportBtn = document.getElementById('btn-supplier-export');
  const importBtn = document.getElementById('btn-supplier-import');
  const resetBtn = document.getElementById('btn-supplier-reset');
  const fileInput = document.getElementById('supplier-file');

  if (addBtn) {
    addBtn.onclick = () => {
      const id = 'supplier_' + Date.now();
      suppliers.push({
        id,
        name: '',
        address: '',
        iban: '',
        bank: 'АТ "ПУМБ"',
        code: '',
        signShort: '',
      });
      saveSuppliers(suppliers);
      formState.supplierId = formState.supplierId || id;
      render();
      bindEvents();
      document.querySelector('.tab[data-tab="suppliers"]').click();
    };
  }
  if (exportBtn) {
    exportBtn.onclick = () => {
      const blob = new Blob([JSON.stringify(suppliers, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'suppliers.json';
      a.click();
    };
  }
  if (importBtn && fileInput) {
    importBtn.onclick = () => fileInput.click();
    fileInput.onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const data = JSON.parse(r.result);
          if (Array.isArray(data)) {
            suppliers = data.map((s, i) => ({ ...s, id: s.id || 'supplier_' + i }));
            saveSuppliers(suppliers);
            render();
            bindEvents();
          }
        } catch (err) {
          alert('Помилка парсингу JSON');
        }
      };
      r.readAsText(f);
      fileInput.value = '';
    };
  }
  if (resetBtn) {
    resetBtn.onclick = () => {
      suppliers = resetToDefault('suppliers', suppliersDefault) || suppliersDefault;
      saveSuppliers(suppliers);
      render();
      bindEvents();
    };
  }

  document.querySelectorAll('#suppliers-table input').forEach(inp => {
    inp.onchange = () => {
      const tr = inp.closest('tr');
      const id = tr.dataset.id;
      const s = suppliers.find(x => x.id === id);
      if (s) s[inp.dataset.field] = inp.value;
      saveSuppliers(suppliers);
    };
  });

  document.querySelectorAll('.btn-delete-supplier').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.id;
      suppliers = suppliers.filter(s => s.id !== id);
      if (formState.supplierId === id) formState.supplierId = '';
      saveSuppliers(suppliers);
      render();
      bindEvents();
    };
  });
}

function bindBuyersEvents() {
  const addBtn = document.getElementById('btn-buyer-add');
  const exportBtn = document.getElementById('btn-buyer-export');
  const importBtn = document.getElementById('btn-buyer-import');
  const resetBtn = document.getElementById('btn-buyer-reset');
  const fileInput = document.getElementById('buyer-file');

  if (addBtn) {
    addBtn.onclick = () => {
      const id = 'buyer_' + Date.now();
      buyers.push({ id, name: '', contract: '' });
      saveBuyers(buyers);
      formState.buyerId = formState.buyerId || id;
      render();
      bindEvents();
    };
  }
  if (exportBtn) {
    exportBtn.onclick = () => {
      const blob = new Blob([JSON.stringify(buyers, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'buyers.json';
      a.click();
    };
  }
  if (importBtn && fileInput) {
    importBtn.onclick = () => fileInput.click();
    fileInput.onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const data = JSON.parse(r.result);
          if (Array.isArray(data)) {
            buyers = data.map((b, i) => ({ ...b, id: b.id || 'buyer_' + i }));
            saveBuyers(buyers);
            render();
            bindEvents();
          }
        } catch {
          alert('Помилка парсингу JSON');
        }
      };
      r.readAsText(f);
      fileInput.value = '';
    };
  }
  if (resetBtn) {
    resetBtn.onclick = () => {
      buyers = resetToDefault('buyers', buyersDefault) || buyersDefault;
      saveBuyers(buyers);
      render();
      bindEvents();
    };
  }

  document.querySelectorAll('#buyers-table input').forEach(inp => {
    inp.onchange = () => {
      const tr = inp.closest('tr');
      const id = tr.dataset.id;
      const b = buyers.find(x => x.id === id);
      if (b) b[inp.dataset.field] = inp.value;
      saveBuyers(buyers);
    };
  });

  document.querySelectorAll('.btn-delete-buyer').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.id;
      buyers = buyers.filter(b => b.id !== id);
      if (formState.buyerId === id) formState.buyerId = '';
      saveBuyers(buyers);
      render();
      bindEvents();
    };
  });
}

function bindProductsEvents() {
  const exportBtn = document.getElementById('btn-product-export');
  const importBtn = document.getElementById('btn-product-import');
  const resetBtn = document.getElementById('btn-product-reset');
  const addCatBtn = document.getElementById('btn-product-add-cat');
  const fileInput = document.getElementById('product-file');

  if (addCatBtn) {
    addCatBtn.onclick = () => {
      const id = 'cat_' + Date.now();
      products.push({
        categoryId: id,
        categoryName: 'Нова категорія',
        unit: 'пара',
        items: [],
      });
      saveProducts(products);
      render();
      bindEvents();
    };
  }
  if (exportBtn) {
    exportBtn.onclick = () => {
      const blob = new Blob([JSON.stringify(products, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'products.json';
      a.click();
    };
  }
  if (importBtn && fileInput) {
    importBtn.onclick = () => fileInput.click();
    fileInput.onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const data = JSON.parse(r.result);
          if (Array.isArray(data)) {
            products = data;
            saveProducts(products);
            render();
            bindEvents();
          }
        } catch {
          alert('Помилка парсингу JSON');
        }
      };
      r.readAsText(f);
      fileInput.value = '';
    };
  }
  if (resetBtn) {
    resetBtn.onclick = () => {
      products = resetToDefault('products', productsDefault) || productsDefault;
      saveProducts(products);
      render();
      bindEvents();
    };
  }

  document.querySelectorAll('.product-category input[data-field="unit"]').forEach(inp => {
    inp.onchange = () => {
      const catId = inp.closest('.product-category').dataset.categoryId;
      const cat = products.find(p => p.categoryId === catId);
      if (cat) cat.unit = inp.value;
      saveProducts(products);
    };
  });

  document.querySelectorAll('.product-item input').forEach(inp => {
    inp.onchange = () => {
      const itemEl = inp.closest('.product-item');
      const catEl = inp.closest('.product-category');
      if (!itemEl || !catEl) return;
      const cid = catEl.dataset.categoryId;
      const iid = itemEl.dataset.itemId;
      const cat = products.find(p => p.categoryId === cid);
      const it = cat?.items.find(i => i.id === iid);
      if (it) it[inp.dataset.field] = inp.dataset.field === 'price' ? parseFloat(inp.value) || 0 : inp.value;
      saveProducts(products);
    };
  });

  document.querySelectorAll('.btn-delete-product-item').forEach(btn => {
    btn.onclick = () => {
      const cid = btn.dataset.cid;
      const iid = btn.dataset.iid;
      const cat = products.find(p => p.categoryId === cid);
      if (cat) cat.items = cat.items.filter(i => i.id !== iid);
      saveProducts(products);
      render();
      bindEvents();
    };
  });

  document.querySelectorAll('[data-add-item]').forEach(btn => {
    btn.onclick = () => {
      const cid = btn.dataset.addItem;
      const cat = products.find(p => p.categoryId === cid);
      if (cat) {
        const id = 'item_' + Date.now();
        cat.items.push({ id, name: 'Новий товар', price: 0 });
        saveProducts(products);
        render();
        bindEvents();
      }
    };
  });
}

function bindSettingsEvents() {
  const saveBtn = document.getElementById('btn-settings-save');
  const resetBtn = document.getElementById('btn-counter-reset');

  if (saveBtn) {
    saveBtn.onclick = () => {
      saveInvoiceSettings({
        prefix: document.getElementById('setting-prefix')?.value || '',
        length: parseInt(document.getElementById('setting-length')?.value) || 6,
        startValue: parseInt(document.getElementById('setting-start')?.value) || 1,
      });
      invoiceNumber = getInvoiceCounter();
      alert('Налаштування збережено');
      render();
      bindEvents();
    };
  }
  if (resetBtn) {
    resetBtn.onclick = () => {
      invoiceNumber = resetInvoiceCounter();
      alert('Лічильник скинуто');
      render();
      bindEvents();
    };
  }
}

// ========== Run ==========
init();
