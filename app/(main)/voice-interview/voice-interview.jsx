"use client";

import { useState } from "react";
import { Mic, FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getResume } from "@/actions/resume";
import Room from "./room";

const selectStyle = "h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-sm";
const fields = [
  ["focus", "Interview type", ["Résumé screening", "Technical", "Behavioral", "Project deep dive", "Mixed"]],
  ["level", "Experience", ["Entry", "Intermediate", "Senior"]],
  ["difficulty", "Difficulty", ["Medium", "Easy", "Hard"]],
  ["minutes", "Duration", [5, 10, 15, 30]],
];

async function parsePDF(file) {
  if (file.size > 5000000) throw new Error("Choose a PDF under 5 MB.");
  const { getDocumentProxy, extractText } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  try {
    if (pdf.numPages > 10) throw new Error("Choose a résumé of 10 pages or fewer.");
    const { text } = await extractText(pdf);
    return text.join("\n\n").trim();
  } finally {
    await pdf.loadingTask.destroy();
  }
}

function Report({ report }) {
  return (
    <div className="space-y-4 py-4">
      <h3 className="font-semibold">What worked</h3><p>{report.strength}</p>
      <h3 className="font-semibold">What to improve</h3><p>{report.improvement}</p>
      <h3 className="font-semibold">Practice next</h3><p>{report.practice}</p>
    </div>
  );
}

export default function VoiceInterview({ userId, versions, elevenLabs }) {
  const [session, setSession] = useState(null);
  const [resume, setResume] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState([]);
  const storageKey = "voice-interviews:" + userId;

  function loadHistory() {
    try {
      return JSON.parse(localStorage.getItem(storageKey) || "[]");
    } catch {
      return [];
    }
  }

  async function load(source) {
    if (!source) return;
    setBusy(true);
    setError("");
    setResume("");
    try {
      const text = source instanceof File ? await parsePDF(source)
        : (await getResume(source === "primary" ? undefined : source))?.content;
      if (!text?.trim()) {
        setError("No readable text found. Paste your résumé below or select another version.");
        return;
      }
      setResume(text);
    } catch {
      setError("Couldn’t read this résumé. Try a text PDF under 5 MB and 10 pages, or paste your text.");
    } finally {
      setBusy(false);
    }
  }

  function complete(feedback) {
    if (feedback) {
      const entry = { ...feedback, date: new Date().toISOString(), role: session.role };
      setReport(entry);
      const updated = [entry, ...loadHistory()].slice(0, 10);
      setHistory(updated);
      try {
        localStorage.setItem(storageKey, JSON.stringify(updated));
      } catch {
        setError("Browser storage is unavailable. Copy your feedback before leaving.");
      }
    }
    setSession(null);
  }

  if (session) return <Room settings={session} onComplete={complete} />;
  if (report) return (
    <section className="rounded-xl border p-6">
      <h2 className="text-2xl font-semibold">{report.role} · Interview feedback</h2>
      <Report report={report} />
      {error && <p role="alert">{error}</p>}
      <Button onClick={() => setReport(null)}>Back to setup</Button>
    </section>
  );

  return (
    <div className="space-y-6">
      <form className="space-y-6 rounded-2xl border bg-card p-5 md:p-7" onSubmit={event => {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget));
        setError("");
        setSession({ ...values, resume: resume.trim(), role: values.role.trim(), premium: values.voice === "ElevenLabs" });
      }}>
        <div className="grid items-end gap-3 sm:grid-cols-2">
          <label className="grid min-w-0 gap-2 text-sm font-medium">Saved résumé
            <select className={selectStyle} disabled={busy} value="" onChange={e => load(e.target.value)}>
              <option value="" disabled>Choose a résumé</option>
              <option value="primary">Main résumé</option>
              {versions.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </label>
          <label className="relative flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border text-sm font-medium hover:bg-muted focus-within:ring-2">
            <FileUp size={17} /> Upload PDF
            <input className="sr-only" type="file" accept=".pdf,application/pdf" disabled={busy}
              onChange={e => { load(e.target.files[0]); e.target.value = ""; }} />
          </label>
        </div>
        <label className="grid gap-2 text-sm font-medium">Review résumé text
          <Textarea className="h-36" value={resume} disabled={busy} onChange={e => setResume(e.target.value)}
            placeholder={busy ? "Reading résumé…" : "Paste your résumé or check the extracted text here. Remove contact details before starting."} />
          <span className="text-xs text-muted-foreground">{resume.trim().length} / 12,000 characters · Minimum 40</span>
        </label>
        {error && <p role="alert">{error}</p>}
        <label className="grid gap-2 text-sm font-medium">Target role
          <Input name="role" required pattern=".*\S.*\S.*" maxLength={100} className="h-11" placeholder="Backend engineer" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(([name, title, options]) => (
            <label key={name} className="grid gap-2 text-sm font-medium">{title}
              <select name={name} className={selectStyle}>
                {options.map(value => <option key={value} value={value}>{value}{name === "minutes" ? " minutes" : ""}</option>)}
              </select>
            </label>
          ))}
        </div>
        {elevenLabs && <label className="grid gap-2">Interviewer voice
          <select name="voice" className={selectStyle}><option>Browser</option><option>ElevenLabs</option></select>
          <small>ElevenLabs receives question text. Voice powered by <a href="https://elevenlabs.io" className="underline">ElevenLabs</a>.</small>
        </label>}
        <p className="text-sm text-muted-foreground">Groq processes your résumé text and spoken answers. The microphone starts after each question. A two-second pause submits your answer. SensAI keeps the last 10 feedback reports in this browser.</p>
        <Button className="h-12 w-full" disabled={busy || resume.trim().length < 40 || resume.trim().length > 12000}>
          <Mic /> Start voice interview
        </Button>
      </form>
      <details className="rounded-xl border p-5" onToggle={e => { if (e.currentTarget.open) setHistory(loadHistory()); }}>
        <summary className="cursor-pointer font-semibold">Interview history on this device</summary>
        {!history.length && <p className="pt-3 text-sm">Complete an interview to see feedback here.</p>}
        {history.map(entry => <details key={entry.date} className="mt-3 border-t pt-3">
          <summary className="cursor-pointer">{entry.role} · {new Date(entry.date).toLocaleString()}</summary>
          <Report report={entry} />
        </details>)}
      </details>
    </div>
  );
}
