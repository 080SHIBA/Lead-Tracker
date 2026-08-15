import { CleanLead, ScoreBreakdown, Recommendation } from "./types";

const SENIOR_TITLE_PATTERNS = [
  /founder/i,
  /co-?founder/i,
  /ceo/i,
  /cto/i,
  /cfo/i,
  /coo/i,
  /vp/i,
  /vice president/i,
  /head of/i,
  /director/i,
  /owner/i,
];

const MID_TITLE_PATTERNS = [/manager/i, /lead/i, /senior/i];

// Agency's minimum viable monthly budget — tune to the agency's actual floor.
const BUDGET_FLOOR = 5000;
const BUDGET_TARGET = 10000;

export function scoreAuthority(title: string): number {
  if (!title) return 0;
  if (SENIOR_TITLE_PATTERNS.some((p) => p.test(title))) return 20;
  if (MID_TITLE_PATTERNS.some((p) => p.test(title))) return 10;
  return 4;
}

export function scoreIcpFit(companySize: number | null): number {
  if (companySize === null) return 8; // unknown — small benefit of the doubt
  if (companySize > 200) return 18; // large orgs: slower sales cycle, still viable
  if (companySize > 10) return 25; // sweet spot for a marketing agency's services
  if (companySize > 1) return 14;
  return 6; // solo operator
}

export function scoreBudget(monthlyBudget: number | null): number {
  if (monthlyBudget === null) return 5; // unstated — small credit, not zero
  if (monthlyBudget >= BUDGET_TARGET) return 20;
  if (monthlyBudget >= BUDGET_FLOOR) return 14;
  if (monthlyBudget > 0) return 4;
  return 0;
}

export function computeTotalScore(breakdown: ScoreBreakdown): number {
  return (
    breakdown.icp_fit + breakdown.budget + breakdown.authority + breakdown.urgency + breakdown.pain
  );
}

export function decideRecommendation(
  totalScore: number,
  hardDisqualifier: string | null
): Recommendation {
  if (hardDisqualifier) return "Disqualify";
  if (totalScore >= 70) return "Contact Now";
  if (totalScore >= 40) return "Nurture";
  return "Disqualify";
}

export function buildRuleScores(lead: CleanLead) {
  return {
    icp_fit: scoreIcpFit(lead.company_size),
    budget: scoreBudget(lead.monthly_budget),
    authority: scoreAuthority(lead.title),
  };
}
