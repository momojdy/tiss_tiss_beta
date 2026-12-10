import type { PreviewAppliedOffer, PreviewCartLine, PreviewProduct, PreviewSelection } from './previewTypes';

export function normalizePreviewSelection(product: PreviewProduct, input: PreviewSelection): PreviewSelection {
  return {
    options: Object.fromEntries(product.options.map(option => [option.id, option.values.includes(input.options[option.id]) ? input.options[option.id] : option.values[0]])),
    quantity: Math.max(1, Math.min(99, Math.floor(Number.isFinite(input.quantity) ? input.quantity : 1))),
    mediaIndex: Math.max(0, Math.min(product.images.length - 1, Math.floor(input.mediaIndex || 0))),
  };
}

export function previewCartKey(productId: string, options: Record<string, string>): string {
  return JSON.stringify([productId, Object.entries(options).sort(([a], [b]) => a.localeCompare(b))]);
}

// Multi-variant purchase drafts count explicitly added units, grouped by the exact
// normalized offer/options identity. The currently edited option is not an extra line.
export const PREVIEW_MULTI_VARIANT_LIMIT = 10;
export const PREVIEW_MULTI_QUANTITY_LIMIT = 99;

export function canAddPreviewPurchaseSelection(lines: readonly PreviewSelection[], product: PreviewProduct, input: PreviewSelection): boolean {
  const selection = normalizePreviewSelection(product, input);
  const key = previewCartKey(product.id, selection.options);
  const existing = lines.find(line => previewCartKey(product.id, line.options) === key);
  return existing ? existing.quantity + selection.quantity <= PREVIEW_MULTI_QUANTITY_LIMIT : lines.length < PREVIEW_MULTI_VARIANT_LIMIT;
}

export function addPreviewPurchaseSelection(lines: readonly PreviewSelection[], product: PreviewProduct, input: PreviewSelection): PreviewSelection[] {
  const selection = normalizePreviewSelection(product, input);
  if (!canAddPreviewPurchaseSelection(lines, product, selection)) return [...lines];
  const key = previewCartKey(product.id, selection.options);
  if (lines.some(line => previewCartKey(product.id, line.options) === key)) {
    return lines.map(line => previewCartKey(product.id, line.options) === key
      ? {...line, quantity: line.quantity + selection.quantity} : line);
  }
  return [...lines, selection];
}

export function activePreviewPurchaseSelections(single: PreviewSelection, multiple: readonly PreviewSelection[], editingMultiple: boolean): readonly PreviewSelection[] {
  return editingMultiple || multiple.length > 0 ? multiple : [single];
}

/** Deterministic design-only quotation. No real promotion or price authority. */
export function previewPurchaseUnitCents(product: PreviewProduct, options: Record<string, string>): number {
  const base = Math.round(product.price * 100);
  return base + product.options.reduce((sum, option) => {
    const index = option.values.indexOf(options[option.id]);
    return sum + (/size|pack|capacity|length/i.test(option.label) && index > 0 ? Math.round(base * .15 * index) : 0);
  }, 0);
}
/** An applied shop voucher is a single deduction, never stacked with the quantity saving. */
export function previewPurchaseDiscount(before: number, quantity: number, offer: PreviewAppliedOffer = 'none') {
  const voucher = offer === 'voucher' ? Math.min(5000, Math.max(0, before)) : 0;
  const multi = offer !== 'voucher' && quantity >= 2 ? Math.round(before * .05) : 0;
  return {voucher, multi, applied: voucher + multi, itemsCents: before - voucher - multi};
}
export function previewPurchaseLineCents(product: PreviewProduct, options: Record<string,string>, quantity: number): number {
  const before = previewPurchaseUnitCents(product, options) * quantity;
  return before - (quantity >= 2 ? Math.round(before * .05) : 0);
}
export function previewCartLineCents(product: PreviewProduct, line: PreviewCartLine): number {
  return line.pricing === 'recording' ? previewPurchaseLineCents(product, line.options, line.quantity) : Math.round(product.price * 100) * line.quantity;
}

export function addPreviewCartLine(lines: readonly PreviewCartLine[], product: PreviewProduct, input: PreviewSelection, pricing?: PreviewCartLine['pricing']): PreviewCartLine[] {
  const selection = normalizePreviewSelection(product, input);
  const key = previewCartKey(product.id, selection.options);
  const found = lines.find(line => line.key === key);
  if (found) return lines.map(line => line.key === key ? { ...line, quantity: Math.min(99, line.quantity + selection.quantity), ...(pricing ? {pricing} : {}) } : line);
  return [...lines, { key, productId: product.id, options: selection.options, quantity: selection.quantity, ...(pricing ? {pricing} : {}) }];
}

export function changePreviewQuantity(lines: readonly PreviewCartLine[], key: string, quantity: number): PreviewCartLine[] {
  if (!Number.isFinite(quantity)) return [...lines];
  return lines.map(line => line.key === key ? { ...line, quantity: Math.max(1, Math.min(99, Math.floor(quantity))) } : line);
}

export function togglePreviewFavorite(favorites: readonly string[], id: string): string[] {
  return favorites.includes(id) ? favorites.filter(value => value !== id) : [...favorites, id];
}

export function rememberPreviewQuery(history: readonly string[], query: string): string[] {
  const text = query.trim().slice(0, 120);
  return text ? [text, ...history.filter(value => value.toLocaleLowerCase() !== text.toLocaleLowerCase())].slice(0, 8) : [...history];
}
