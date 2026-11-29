import type { CaseState } from "./types.ts";

export const TOILET_SUPPORT = 12000;

export type MonthRow = { month: number; spend: number; inflow: number; balance: number };
export type MoneyPlan = {
  totalCost: number;
  assistance: number;
  instalment: number;
  mgnrega: number;
  toilet: number;
  savings: number;
  other: number;
  totalSupport: number;
  gap: number;
  peakShortfall: number;
  peakMonth: number;
  bridgeInterest: number;
  timeline: MonthRow[];
};

/** Deterministic funding-gap model: spend by stage vs assistance in three instalments. */
export function planMoney(c: CaseState, assistance: number): MoneyPlan {
  const m = c.money;
  const totalCost = m.stages.reduce((s, x) => s + Math.max(0, x.spend), 0);
  const instalment = assistance / 3;
  const mgnrega = Math.max(0, m.mgnregaDays) * Math.max(0, m.mgnregaWage);
  const toilet = m.toiletSupport ? TOILET_SUPPORT : 0;
  const totalSupport = assistance + mgnrega + toilet + m.savings + m.otherSupport;

  const lastMonth = Math.max(...m.stages.map((s) => s.month), ...m.instalmentMonths, 1);
  const workMonths = m.stages.map((s) => s.month);
  const firstWork = Math.min(...workMonths);
  const lastWork = Math.max(...workMonths);
  const spanWork = lastWork - firstWork + 1;

  let balance = 0;
  let peakShortfall = 0;
  let peakMonth = 0;
  const timeline: MonthRow[] = [];
  for (let month = 1; month <= lastMonth; month++) {
    let inflow = 0;
    if (month === 1) inflow += m.savings + m.otherSupport;
    m.instalmentMonths.forEach((im) => {
      if (im === month) inflow += instalment;
    });
    if (month >= firstWork && month <= lastWork) inflow += mgnrega / spanWork;
    if (month === lastMonth) inflow += toilet;
    const spend = m.stages.filter((s) => s.month === month).reduce((s, x) => s + x.spend, 0);
    balance += inflow - spend;
    if (-balance > peakShortfall) {
      peakShortfall = -balance;
      peakMonth = month;
    }
    timeline.push({ month, spend, inflow, balance });
  }

  const gap = Math.max(0, totalCost - totalSupport);
  const bridgeMonths = Math.max(1, lastMonth - peakMonth + 1);
  const bridgeInterest = (peakShortfall * (m.bridgeRatePct / 100) * bridgeMonths) / 12;
  return { totalCost, assistance, instalment, mgnrega, toilet, savings: m.savings, other: m.otherSupport, totalSupport, gap, peakShortfall, peakMonth, bridgeInterest, timeline };
}