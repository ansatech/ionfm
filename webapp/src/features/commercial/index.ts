import type { RouteSlug } from '../../routes/routes';

export { StockPage } from './StockPage';
export { PurchaseOrdersPage } from './PurchaseOrdersPage';
export { QuotesPage } from './QuotesPage';
export { InvoicesPage } from './InvoicesPage';

export const MIGRATED_COMMERCIAL_ROUTES: readonly RouteSlug[] = [
  'stock',
  'pos',
  'quotes',
  'invoices',
];
