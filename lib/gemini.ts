import { GoogleGenerativeAI } from "@google/generative-ai";

export interface NotesAnalysis {
  urgency: number; // 0-15
  pain: number; // 0-25
  hard_disqualifier: string | null; // "Recruiter" | "Student" | "Competitor" | "Spam" | null
  reasoning: string; // one sentence, shown to the sales team
}

const SYSTEM_PROMPT = `You are a B2B sales qualification assistant for a marketing agency.
Given a lead's free-text notes from previous conversations, analyze buying signal only —
do not consider firmographic data, that is scored separately.

Score two dimensions:
- urgency (0-15): how soon does this lead need to move? Look for timelines, deadlines,
  "ASAP", contract renewal dates, launch dates. No timeline mentioned = low score.
- pain (0-25): how clearly does the lead describe a real, specific problem your services
  would solve? Vague interest = low score. A described, costly problem = high score.

Also flag hard_disqualifier if the notes clearly indicate the contact is NOT a buyer:
one of "Recruiter", "Student", "Competitor", "Spam", "Vendor" (someone pitching the agency,
not buying from it) — or null if none apply.

Respond with ONLY valid JSON, no markdown fences, matching exactly this shape:
{"urgency": <int 0-15>, "pain": <int 0-25>, "hard_disqualifier": <string or null>, "reasoning": "<one sentence>"}`;

let client: GoogleGenerativeAI | null = null;

function getClient(): GoogleGenerativeAI {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
    client = new GoogleGenerativeAI(apiKey);
  }
  return client;
}

function fallback(reason: string): NotesAnalysis {
  return { urgency: 0, pain: 0, hard_disqualifier: null, reasoning: reason };
}

export async function analyzeNotes(notes: string): Promise<NotesAnalysis> {
  if (!notes || !notes.trim()) {
    return fallback("No notes provided — scored on firmographic data only.");
  }

  try {
    const model = getClient().getGenerativeModel({
      model: "gemini-2.0-flash",
      generationConfig: { responseMimeType: "application/json" },
    });

    const result = await model.generateContent([
      SYSTEM_PROMPT,
      `Lead notes: """${notes}"""`,
    ]);

    const text = result.response.text();
    const parsed = JSON.parse(text);

    return {
      urgency: clamp(Number(parsed.urgency) || 0, 0, 15),
      pain: clamp(Number(parsed.pain) || 0, 0, 25),
      hard_disqualifier: parsed.hard_disqualifier || null,
      reasoning: String(parsed.reasoning || "").slice(0, 300),
    };
  } catch (err) {
    console.error("Gemini analysis failed:", err);
    return fallback("AI analysis unavailable for this lead — scored on firmographic data only.");
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/**
 * Analyzes many leads' notes concurrently with a cap, so a large CSV
 * doesn't fire hundreds of simultaneous requests or blow past Vercel's
 * function timeout.
 */
export async function analyzeNotesBatch(
  notesList: string[],
  concurrency = 8
): Promise<NotesAnalysis[]> {
  const results: NotesAnalysis[] = new Array(notesList.length);
  let cursor = 0;

  async function worker() {
    while (cursor < notesList.length) {
      const i = cursor++;
      results[i] = await analyzeNotes(notesList[i]);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}
