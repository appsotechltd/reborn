// Catalogue of what Reborn sells (backend/internal/payments). Payment providers
// are not connected on Cloudflare yet, so checkouts answer "not set up".

export const GIFT_TIERS = [
  { id: "spark", name: "Spark", amount_cents: 199, currency: "usd", product_id: "reborn.gift.spark" },
  { id: "lamp", name: "Lamp", amount_cents: 499, currency: "usd", product_id: "reborn.gift.lamp" },
  { id: "sun", name: "Sun", amount_cents: 999, currency: "usd", product_id: "reborn.gift.sun" },
];

export const PLANS = [
  { id: "monthly", name: "Premium monthly", amount_cents: 499, currency: "usd", interval: "month", product_id: "reborn.premium.monthly" },
  { id: "yearly", name: "Premium yearly", amount_cents: 3999, currency: "usd", interval: "year", product_id: "reborn.premium.yearly" },
];

export const UNIT_PACKS = [
  { id: "units_250", name: "250 AI units", units: 250, amount_cents: 299, currency: "usd", product_id: "reborn.ai.units250" },
  { id: "units_600", name: "600 AI units", units: 600, amount_cents: 599, currency: "usd", product_id: "reborn.ai.units600" },
  { id: "units_1300", name: "1,300 AI units", units: 1300, amount_cents: 1199, currency: "usd", product_id: "reborn.ai.units1300" },
];

export const WRITER_TIERS = [
  { id: "month_199", amount_cents: 199, currency: "usd", product_id: "reborn.writer.month199" },
  { id: "month_499", amount_cents: 499, currency: "usd", product_id: "reborn.writer.month499" },
  { id: "month_999", amount_cents: 999, currency: "usd", product_id: "reborn.writer.month999" },
];

export const DEFAULT_COMMISSION_PERCENT = 30;
export const DEFAULT_STORE_FEE_PERCENT = 15;
export const WRITER_PASS_DAYS = 30;

/** Divides a payment: the provider's fee first, then Reborn's commission; the writer gets the rest. */
export function splitGift(amountCents: number, provider: string, commissionPercent: number, storeFeePercent: number) {
  let fee = provider === "stripe" ? Math.floor((amountCents * 29 + 999) / 1000) + 30 : Math.floor((amountCents * storeFeePercent + 99) / 100);
  fee = Math.min(fee, amountCents);
  const net = amountCents - fee;
  const author = Math.floor((net * (100 - commissionPercent)) / 100);
  return { fee_cents: fee, author_cents: author, reborn_cents: net - author };
}
