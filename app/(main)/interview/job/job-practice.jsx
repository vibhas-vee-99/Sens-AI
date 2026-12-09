"use client";

import { useState } from "react";
import Link from "next/link";
import { compareJobPosting } from "@/actions/job-practice";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export default function JobPractice({ versions }) {
  const [posting, setPosting] = useState("");
  const [version, setVersion] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  async function compare(event) {
    event.preventDefault();
    setLoading(true);
    setResult(null);
    try {
      setResult(await compareJobPosting(posting, version));
    } catch {
      setResult({ error: "Couldn’t analyze this posting. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={compare} className="space-y-4 rounded-xl border p-5">
        <label className="block space-y-1">Saved résumé
          <select className="block w-full rounded-md border bg-background p-2" disabled={loading}
            value={version} onChange={e => { setVersion(e.target.value); setResult(null); }}>
            <option value="">Main résumé</option>
            {versions.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </label>
        <label htmlFor="job-description">Job description</label>
        <Textarea id="job-description" rows={8} required minLength={30} maxLength={15000}
          value={posting} disabled={loading} onChange={e => { setPosting(e.target.value); setResult(null); }} />
        <p className="text-sm text-muted-foreground">Groq extracts skills from the posting. SensAI checks your saved résumé for mentions of each skill.</p>
        <Button disabled={loading || posting.trim().length < 30}>{loading ? "Comparing…" : "Compare with résumé"}</Button>
      </form>
      {result?.error && <p role="alert">{result.error}</p>}
      {result?.skills && (
        <section className="space-y-3" aria-label="Job requirements">
          <h2 className="text-xl font-semibold">Skills in this posting</h2>
          {result.skills.map(({ skill, requirement, evidence }) => (
            <article key={skill} className="space-y-2 rounded-xl border p-4">
              <h3 className="font-semibold">{skill}</h3>
              <p className="text-sm">{requirement}</p>
              <p className="text-sm text-muted-foreground">{evidence ? "Résumé mention: " + evidence : "No matching wording found in this résumé."}</p>
              <Button asChild variant="outline" size="sm"><Link href={{ pathname: "/interview/mock", query: { topic: skill } }}>Practice {skill}</Link></Button>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
