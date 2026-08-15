import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import { cleanLeads } from "@/lib/clean";
import { buildRuleScores, computeTotalScore, decideRecommendation } from "@/lib/score";
import { analyzeNotesBatch } from "@/lib/gemini";
import { ScoredLead, RawLead } from "@/lib/types";

export const maxDuration = 60; // seconds — raise on paid Vercel plans for large CSVs

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No CSV file uploaded." }, { status: 400 });
    }

    const text = await file.text();
    const parsed = Papa.parse<RawLead>(text, { header: true, skipEmptyLines: true });

    if (parsed.errors.length > 0 && parsed.data.length === 0) {
      return NextResponse.json(
        { error: "Could not parse CSV. Check the file format and try again." },
        { status: 400 }
      );
    }

    const cleaned = cleanLeads(parsed.data);
    if (cleaned.length === 0) {
      return NextResponse.json({ error: "No valid leads found after cleaning." }, { status: 400 });
    }

    const notesAnalyses = await analyzeNotesBatch(cleaned.map((l) => l.notes));

    const scored: ScoredLead[] = cleaned.map((lead, i) => {
      const rule = buildRuleScores(lead);
      const ai = notesAnalyses[i];
      const breakdown = {
        icp_fit: rule.icp_fit,
        budget: rule.budget,
        authority: rule.authority,
        urgency: ai.urgency,
        pain: ai.pain,
      };
      const total = computeTotalScore(breakdown);
      const recommendation = decideRecommendation(total, ai.hard_disqualifier);

      return {
        ...lead,
        breakdown,
        total_score: total,
        hard_disqualifier: ai.hard_disqualifier,
        reasoning: ai.reasoning,
        recommendation,
      };
    });

    scored.sort((a, b) => b.total_score - a.total_score);

    const summary = {
      total: scored.length,
      contact_now: scored.filter((l) => l.recommendation === "Contact Now").length,
      nurture: scored.filter((l) => l.recommendation === "Nurture").length,
      disqualify: scored.filter((l) => l.recommendation === "Disqualify").length,
    };

    return NextResponse.json({ leads: scored, summary });
  } catch (err) {
    console.error("Triage failed:", err);
    return NextResponse.json({ error: "Something went wrong processing the file." }, { status: 500 });
  }
}
