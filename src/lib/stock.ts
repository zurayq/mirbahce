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

export function manuallyUnavailable(...statuses: (string | undefined)[]) {
  return statuses.includes('out-of-stock');
}

export function mayOrderQuantity(stock: Inventory | undefined, quantity: number, ...statuses: (string | undefined)[]) {
  return !manuallyUnavailable(...statuses) &&
    (!stock?.tracking || (hasTrackedStock(stock) && stock.quantity >= quantity));
}

export function verifiedAvailability(stock?: Inventory, ...statuses: (string | undefined)[]) {
  if (manuallyUnavailable(...statuses)) return 'out-of-stock';
  if (!hasTrackedStock(stock)) return '';
  return stock.quantity > 0 ? 'in-stock' : 'out-of-stock';
}
