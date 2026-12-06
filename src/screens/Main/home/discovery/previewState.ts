import type { PreviewCartLine, PreviewProduct, PreviewSelection } from './previewTypes';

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

export function addPreviewCartLine(lines: readonly PreviewCartLine[], product: PreviewProduct, input: PreviewSelection): PreviewCartLine[] {
  const selection = normalizePreviewSelection(product, input);
  const key = previewCartKey(product.id, selection.options);
  const found = lines.find(line => line.key === key);
  if (found) return lines.map(line => line.key === key ? { ...line, quantity: Math.min(99, line.quantity + selection.quantity) } : line);
  return [...lines, { key, productId: product.id, options: selection.options, quantity: selection.quantity }];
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
