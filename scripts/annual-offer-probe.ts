/** Helper of verify-annual-offer.ts: prints the annual offer state for the current environment. */
import { getPlanDefinition } from "@/lib/subscriptions/plans";
import { getStripePriceId, getPlanCodeFromPriceId, getAllStripePriceIds } from "@/lib/subscriptions/stripe-prices";
import { ESSENTIEL_ANNUAL_OFFER_ACTIVE, ESSENTIEL_YEARLY_SAVINGS_LABEL } from "@/lib/subscriptions/annual-offer";
const plan = getPlanDefinition("essentiel");
console.log(JSON.stringify({ active: ESSENTIEL_ANNUAL_OFFER_ACTIVE, yearly: plan.yearlyPrice, monthly: plan.monthlyPrice, label: ESSENTIEL_YEARLY_SAVINGS_LABEL,
  priceId: getStripePriceId("essentiel", "yearly"), oldMaps: getPlanCodeFromPriceId("price_standardYearly"), all: getAllStripePriceIds() }));
