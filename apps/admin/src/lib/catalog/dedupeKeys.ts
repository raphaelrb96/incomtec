/**
 * Normalizadores canônicos para impedir duplicidade de categorias (trabalhos)
 * e produtos (MPN/SKU) em todo o ecossistema INCOMTEC.
 */

export function normalizeCategoryKey(value?: string | null): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function normalizeMpnKey(value?: string | null): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}
