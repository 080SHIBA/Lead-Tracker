"use client";

import { useState, useRef } from "react";
import { ScoredLead } from "@/lib/types";

interface TriageResponse {
  leads: ScoredLead[];
  summary: { total: number; contact_now: number; nurture: number; disqualify: number };
}

const BAND_COLOR: Record<string, string> = {
  "Contact Now": "var(--contact)",
  Nurture: "var(--nurture)",
  Disqualify: "var(--disqualify)",
};

const MAX_SCORES = { icp_fit: 25, budget: 20, authority: 20, urgency: 15, pain: 25 };

export default function Home() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TriageResponse | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setFileName(file.name);
    setLoading(true);
    setError(null);
    setData(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/triage", { method: "POST", body: formData });
      const json = await res.json();

      if (!res.ok) {
        setError(json.error || "Something went wrong.");
      } else {
        setData(json);
      }
    } catch {
      setError("Could not reach the triage service. Try again.");
    } finally {
      setLoading(false);
    }
  }

  function downloadCsv() {
    if (!data) return;
    const headers = [
      "lead_id",
      "full_name",
      "company",
      "title",
      "total_score",
      "recommendation",
      "hard_disqualifier",
      "reasoning",
    ];
    const rows = data.leads.map((l) =>
      headers.map((h) => `"${String((l as any)[h] ?? "").replace(/"/g, '""')}"`).join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "triaged-leads.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main style={{ maxWidth: 980, margin: "0 auto", padding: "56px 24px 96px" }}>
      <header style={{ marginBottom: 40 }}>
        <div className="mono" style={{ fontSize: 12, letterSpacing: 2, color: "var(--ink-soft)", marginBottom: 8 }}>
          LEAD TRIAGE BOARD
        </div>
        <h1 style={{ fontSize: 34, fontWeight: 700, margin: 0, lineHeight: 1.15 }}>
          Sort the inbound pile. Contact the right ones first.
        </h1>
        <p style={{ color: "var(--ink-soft)", fontSize: 15, marginTop: 12, maxWidth: 600 }}>
          Upload a lead export. Every lead gets scored on fit, budget, authority, urgency, and
          pain — then sorted into Contact Now, Nurture, or Disqualify.
        </p>
      </header>

      <section
        style={{
          border: "1px dashed var(--line)",
          borderRadius: 4,
          padding: 32,
          background: "var(--panel)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>{fileName || "No file selected"}</div>
          <div className="mono" style={{ fontSize: 12, color: "var(--ink-soft)" }}>
            .csv — lead_id, full_name, email, company, title, company_size, monthly_budget, notes
          </div>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <input
            ref={inputRef}
            type="file"
            accept=".csv"
            style={{ display: "none" }}
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
          <button
            onClick={() => inputRef.current?.click()}
            disabled={loading}
            className="mono"
            style={{
              padding: "10px 18px",
              background: "var(--ink)",
              color: "var(--bg)",
              border: "none",
              borderRadius: 3,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            {loading ? "Processing…" : "Upload CSV"}
          </button>
          {data && (
            <button
              onClick={downloadCsv}
              className="mono"
              style={{
                padding: "10px 18px",
                background: "transparent",
                color: "var(--ink)",
                border: "1px solid var(--line)",
                borderRadius: 3,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Download ranked CSV
            </button>
          )}
        </div>
      </section>

      {error && (
        <p style={{ color: "var(--contact)", marginTop: 20, fontSize: 14 }}>{error}</p>
      )}

      {data && (
        <>
          <section style={{ display: "flex", gap: 12, marginTop: 32, flexWrap: "wrap" }}>
            {(["Contact Now", "Nurture", "Disqualify"] as const).map((band) => {
              const count =
                band === "Contact Now"
                  ? data.summary.contact_now
                  : band === "Nurture"
                  ? data.summary.nurture
                  : data.summary.disqualify;
              return (
                <div
                  key={band}
                  style={{
                    flex: "1 1 160px",
                    background: "var(--panel)",
                    borderTop: `3px solid ${BAND_COLOR[band]}`,
                    borderRadius: 3,
                    padding: "16px 18px",
                  }}
                >
                  <div className="mono" style={{ fontSize: 11, letterSpacing: 1, color: "var(--ink-soft)" }}>
                    {band.toUpperCase()}
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 700 }}>{count}</div>
                </div>
              );
            })}
          </section>

          <section style={{ marginTop: 32, display: "flex", flexDirection: "column", gap: 10 }}>
            {data.leads.map((lead) => (
              <LeadRow key={lead.lead_id} lead={lead} />
            ))}
          </section>
        </>
      )}
    </main>
  );
}

function LeadRow({ lead }: { lead: ScoredLead }) {
  const [open, setOpen] = useState(false);
  const color = BAND_COLOR[lead.recommendation];

  return (
    <div
      style={{
        background: "var(--panel)",
        border: "1px solid var(--line)",
        borderLeft: `4px solid ${color}`,
        borderRadius: 3,
        padding: "16px 20px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          cursor: "pointer",
        }}
        onClick={() => setOpen(!open)}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>
            {lead.full_name || "(no name)"}{" "}
            <span style={{ color: "var(--ink-soft)", fontWeight: 400 }}>— {lead.company || "?"}</span>
          </div>
          <div className="mono" style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 2 }}>
            {lead.title || "unknown title"} · {lead.lead_id}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexShrink: 0 }}>
          <span
            className="mono"
            style={{ fontSize: 12, color, fontWeight: 600, letterSpacing: 0.5 }}
          >
            {lead.recommendation.toUpperCase()}
          </span>
          <span className="mono" style={{ fontSize: 20, fontWeight: 600 }}>
            {lead.total_score}
          </span>
        </div>
      </div>

      {open && (
        <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
          {lead.hard_disqualifier && (
            <div className="mono" style={{ fontSize: 12, color: "var(--contact)", marginBottom: 10 }}>
              HARD DISQUALIFIER: {lead.hard_disqualifier}
            </div>
          )}
          <p style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 0, marginBottom: 14 }}>
            {lead.reasoning}
          </p>
          {(Object.keys(MAX_SCORES) as (keyof typeof MAX_SCORES)[]).map((key) => (
            <ScoreBar
              key={key}
              label={key.replace("_", " ")}
              value={lead.breakdown[key]}
              max={MAX_SCORES[key]}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ScoreBar({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
        <span style={{ color: "var(--ink-soft)", textTransform: "capitalize" }}>{label}</span>
        <span className="mono" style={{ fontWeight: 600 }}>
          +{value}
        </span>
      </div>
      <div style={{ height: 5, background: "var(--line)", borderRadius: 3 }}>
        <div
          style={{
            height: "100%",
            width: `${pct}%`,
            background: "#5c6b52",
            borderRadius: 3,
          }}
        />
      </div>
    </div>
  );
}
