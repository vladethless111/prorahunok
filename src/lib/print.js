/**
 * Print utilities - uses window.print() with @media print CSS
 * No PDF libraries - user saves as PDF via system print dialog
 */

export function triggerPrint() {
  window.print();
}
