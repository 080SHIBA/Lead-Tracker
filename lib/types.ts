export interface RawLead {
  [key: string]: string;
}

export interface CleanLead {
  lead_id: string;
  full_name: string;
  email: string;
  company: string;
  title: string;
  company_size: number | null;
  monthly_budget: number | null;
  notes: string;
  created_date: string;
}

export interface ScoreBreakdown {
  icp_fit: number; // max 25 - company size / fit for agency's target profile
  budget: number; // max 20 - stated budget vs agency's floor
  authority: number; // max 20 - seniority of the title
  urgency: number; // max 15 - from AI read of notes
  pain: number; // max 25 - from AI read of notes
}

export type Recommendation = "Contact Now" | "Nurture" | "Disqualify";

export interface ScoredLead extends CleanLead {
  breakdown: ScoreBreakdown;
  total_score: number;
  hard_disqualifier: string | null; // e.g. "Recruiter", "Student", "Spam"
  reasoning: string;
  recommendation: Recommendation;
}
