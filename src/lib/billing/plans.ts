import type { SubscriptionPlan } from "@/lib/db";

export type PaidPlanId = Exclude<SubscriptionPlan, "free">;

export interface PlanDefinition {
  id: SubscriptionPlan;
  name: string;
  priceInr: number;
  amountPaise: number;
  currency: "INR";
  monthlyCreditQuota: number;
  estimatedMonthlyAudits: number;
  description: string;
}

export const ZEROCITE_PLANS: Record<SubscriptionPlan, PlanDefinition> = {
  free: {
    id: "free",
    name: "ZeroCite Free",
    priceInr: 0,
    amountPaise: 0,
    currency: "INR",
    monthlyCreditQuota: 0,
    estimatedMonthlyAudits: 5,
    description: "ZeroCite Free — 5 offline cached GEO audits per month",
  },
  pro: {
    id: "pro",
    name: "ZeroCite Pro",
    priceInr: 1999,
    amountPaise: 199900,
    currency: "INR",
    monthlyCreditQuota: 2000,
    estimatedMonthlyAudits: 54,
    description: "ZeroCite Pro — 1 Month Subscription (~2,000 Scrapingdog credits)",
  },
  agency: {
    id: "agency",
    name: "ZeroCite Agency",
    priceInr: 7999,
    amountPaise: 799900,
    currency: "INR",
    monthlyCreditQuota: 10000,
    estimatedMonthlyAudits: 270,
    description: "ZeroCite Agency — 1 Month Subscription (~10,000 Scrapingdog credits)",
  },
};

export function getPaidPlanDefinition(plan: PaidPlanId): PlanDefinition {
  return ZEROCITE_PLANS[plan];
}
