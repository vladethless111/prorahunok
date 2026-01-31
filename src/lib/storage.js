/**
 * LocalStorage wrapper with versioning for invoice-web data
 */
const STORAGE_VERSION = 1;
const STORAGE_KEYS = {
  SUPPLIERS: 'invoice_suppliers',
  BUYERS: 'invoice_buyers',
  PRODUCTS: 'invoice_products',
  INVOICE_COUNTER: 'invoice_counter',
  INVOICE_SETTINGS: 'invoice_settings',
  VERSION: 'invoice_storage_version',
};

const DEFAULT_SETTINGS = {
  prefix: '',
  length: 6,
  startValue: 1,
};

/**
 * Check storage version and migrate if needed
 */
function initStorage() {
  const ver = localStorage.getItem(STORAGE_KEYS.VERSION);
  if (ver !== String(STORAGE_VERSION)) {
    localStorage.setItem(STORAGE_KEYS.VERSION, String(STORAGE_VERSION));
  }
}

/**
 * Load data from localStorage or return default
 */
export function load(key, defaultData) {
  initStorage();
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultData;
    return JSON.parse(raw);
  } catch {
    return defaultData;
  }
}

/**
 * Save data to localStorage
 */
export function save(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

/**
 * Load suppliers (from storage or default JSON)
 */
export function loadSuppliers(defaultJson) {
  const cached = load(STORAGE_KEYS.SUPPLIERS, null);
  if (cached && Array.isArray(cached)) return cached;
  return defaultJson;
}

/**
 * Save suppliers
 */
export function saveSuppliers(data) {
  save(STORAGE_KEYS.SUPPLIERS, data);
}

/**
 * Load buyers
 */
export function loadBuyers(defaultJson) {
  const cached = load(STORAGE_KEYS.BUYERS, null);
  if (cached && Array.isArray(cached)) return cached;
  return defaultJson;
}

/**
 * Save buyers
 */
export function saveBuyers(data) {
  save(STORAGE_KEYS.BUYERS, data);
}

/**
 * Load products
 */
export function loadProducts(defaultJson) {
  const cached = load(STORAGE_KEYS.PRODUCTS, null);
  if (cached && Array.isArray(cached)) return cached;
  return defaultJson;
}

/**
 * Save products
 */
export function saveProducts(data) {
  save(STORAGE_KEYS.PRODUCTS, data);
}

/**
 * Get invoice counter
 */
export function getInvoiceCounter() {
  const settings = load(STORAGE_KEYS.INVOICE_SETTINGS, DEFAULT_SETTINGS);
  const val = load(STORAGE_KEYS.INVOICE_COUNTER, settings.startValue);
  return typeof val === 'number' ? val : settings.startValue;
}

/**
 * Increment invoice counter and return new value
 */
export function incrementInvoiceCounter() {
  const next = getInvoiceCounter() + 1;
  save(STORAGE_KEYS.INVOICE_COUNTER, next);
  return next;
}

/**
 * Format invoice number
 */
export function formatInvoiceNumber(num) {
  const settings = load(STORAGE_KEYS.INVOICE_SETTINGS, DEFAULT_SETTINGS);
  const { prefix = '', length = 6 } = settings;
  const padded = String(num).padStart(length, '0');
  return prefix ? `${prefix}${padded}` : padded;
}

/**
 * Load invoice settings
 */
export function loadInvoiceSettings() {
  return load(STORAGE_KEYS.INVOICE_SETTINGS, { ...DEFAULT_SETTINGS });
}

/**
 * Save invoice settings
 */
export function saveInvoiceSettings(settings) {
  save(STORAGE_KEYS.INVOICE_SETTINGS, { ...DEFAULT_SETTINGS, ...settings });
}

/**
 * Reset invoice counter
 */
export function resetInvoiceCounter() {
  const settings = load(STORAGE_KEYS.INVOICE_SETTINGS, DEFAULT_SETTINGS);
  save(STORAGE_KEYS.INVOICE_COUNTER, settings.startValue);
  return settings.startValue;
}

/**
 * Reset data to default (from defaultJson)
 */
export function resetToDefault(key, defaultJson) {
  if (key === 'suppliers') {
    localStorage.removeItem(STORAGE_KEYS.SUPPLIERS);
    return defaultJson;
  }
  if (key === 'buyers') {
    localStorage.removeItem(STORAGE_KEYS.BUYERS);
    return defaultJson;
  }
  if (key === 'products') {
    localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
    return defaultJson;
  }
  return null;
}

export { STORAGE_KEYS, DEFAULT_SETTINGS };
