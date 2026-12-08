/** Payment terms are stored as days. */
export const termsLabel = (days: number) => `${days} days`;
export const TERMS_OPTIONS = [7, 14, 30, 45, 60].map((d) => ({ value: String(d), label: termsLabel(d) }));

/** Wording from the prototype's client accounts card. */
export const PO_RULES = ['PO needed before invoicing', 'PO needed before work starts', 'No PO needed'].map((v) => ({
  value: v,
  label: v,
}));
export const VAT_TREATMENTS = ['Standard VAT, 20% added', 'Domestic reverse charge (DRC)'].map((v) => ({
  value: v,
  label: v,
}));
