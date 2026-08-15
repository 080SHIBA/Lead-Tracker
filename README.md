# Lead Triage

Upload a lead export CSV, get back a cleaned, scored, ranked list with a
Contact Now / Nurture / Disqualify recommendation for each lead — no n8n
account or credentials required on the reviewer's end.

## How it works

1. **Clean** (`lib/clean.ts`) — normalizes lead IDs (`L-` prefix), dates,
   budgets, company sizes, and dedupes leads (both explicit `-dup` suffixes
   and real duplicate emails/name+company pairs the export didn't flag).
2. **Score — rule-based** (`lib/score.ts`):
   - ICP fit (0-25): company size vs. the agency's sweet spot
   - Budget (0-20): stated monthly budget vs. the agency's floor
   - Authority (0-20): seniority parsed from job title
3. **Score — AI-based** (`lib/gemini.ts`): sends each lead's free-text notes
   to Gemini, which returns:
   - Urgency (0-15): timeline signals in the notes
   - Pain (0-25): how specific/costly the described problem is
   - A hard disqualifier flag (Recruiter / Student / Competitor / Spam / Vendor) if the notes indicate a non-buyer
   - A one-sentence reasoning string, shown to the sales team so the score isn't a black box
4. **Qualify** (`lib/score.ts`):
   - **Contact Now**: total score 70+, no hard disqualifier
   - **Nurture**: total score 40-69
   - **Disqualify**: total score below 40, or any hard disqualifier (overrides score)

Max possible score: 105 (25+20+20+15+25).

## Local setup

```bash
npm install
cp .env.example .env.local   # add your GEMINI_API_KEY (https://aistudio.google.com/apikey)
npm run dev
```

Open http://localhost:3000, upload a CSV, done.

## Deploy to Vercel

1. Push this folder to a GitHub repo.
2. Import the repo at vercel.com/new.
3. Add `GEMINI_API_KEY` under Project Settings → Environment Variables.
4. Deploy. You get a public URL a reviewer can open and run directly.

## Tuning

- Budget floor/target: `BUDGET_FLOOR` / `BUDGET_TARGET` in `lib/score.ts`
- ICP company-size bands: `scoreIcpFit` in `lib/score.ts`
- Seniority title patterns: `SENIOR_TITLE_PATTERNS` / `MID_TITLE_PATTERNS` in `lib/score.ts`
- Thresholds (70 / 40): `decideRecommendation` in `lib/score.ts`

## Expected CSV columns

`lead_id, full_name, email, company, title, company_size, monthly_budget, notes, created_date`
(column names are matched case-insensitively with a couple of common aliases — see `pick()` in `lib/clean.ts`)
