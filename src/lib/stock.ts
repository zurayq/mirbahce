export type Inventory = {
  product_id: string;
  variant: string;
  quantity: number | null;
  threshold: number;
  tracking: number;
  exact_public: number;
};

export function hasTrackedStock(
  stock?: Inventory,
): stock is Inventory & { quantity: number } {
  return Boolean(stock?.tracking && stock.quantity !== null);
}

export function verifiedAvailability(stock?: Inventory, manualStatus = '') {
  if (!hasTrackedStock(stock)) return '';
  return stock.quantity > 0 && manualStatus !== 'out-of-stock'
    ? 'in-stock'
    : 'out-of-stock';
}
