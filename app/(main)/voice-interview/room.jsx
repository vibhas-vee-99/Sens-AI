"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import Waveform from "./waveform";
import { Clock3, Mic, PhoneOff, Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { interviewTurn } from "@/actions/voice";
import { readQuestion, recordAnswer } from "./audio";

export default function Room({ settings, onComplete }) {
  const [turns, setTurns] = useState([]);
  const [question, setQuestion] = useState("");
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("Preparing");
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(Number(settings.minutes) * 60);
  const current = useRef(null);
  const stopRecording = useRef(null);

  function begin() {
    current.current?.abort();
    current.current = new AbortController();
    setError("");
    return current.current.signal;
  }

  function pause(message = "") {
    current.current?.abort();
    setStatus("Paused");
    setError(message);
  }

  async function listen() {
    const signal = begin();
    setStatus("Opening microphone");
    try {
      const file = await recordAnswer(signal, stop => {
        stopRecording.current = stop;
        setStatus("Listening");
      });
      if (signal.aborted) return;
      setStatus("Transcribing");
      const body = new FormData();
      body.set("audio", file);
      const response = await fetch("/api/voice", { method: "POST", body, signal });
      if (signal.aborted) return;
      if (response.status === 401) return pause("Sign in again to continue.");
      const result = await response.json().catch(() => ({}));
      if (signal.aborted) return;
      if (!response.ok) return pause(result?.error || "Transcription unavailable. Record again or type your answer.");
      if (typeof result?.text !== "string" || !result.text.trim()) {
        return pause(result?.error || "No words detected. Try again.");
      }
      if (result.text.length > 4000) {
        setDraft(result.text);
        return pause("Shorten this answer to 4,000 characters before sending.");
      }
      submit(result.text);
    } catch (err) {
      if (!signal.aborted) pause(err.name === "NotAllowedError" ? "Allow microphone access or type your answer." : "Recording failed. Try again or type your answer.");
    }
  }

  async function speak(text) {
    const signal = begin();
    setStatus("Speaking");
    try {
      await readQuestion(text, signal);
      if (!signal.aborted) listen();
    } catch {
      if (!signal.aborted) pause("Voice playback unavailable. Read the question and record or type your answer.");
    }
  }

  async function request(history, finish = false) {
    const signal = begin();
    setStatus(finish ? "Preparing feedback" : "Preparing");
    try {
      const result = await interviewTurn({ ...settings, turns: history, finish });
      if (signal.aborted) return;
      if (result.error) throw new Error(result.error);
      if (finish) return onComplete(result);
      setQuestion(result.question);
      speak(result.question);
    } catch (err) {
      if (!signal.aborted) {
        setError(err.message);
        setStatus(finish ? "Feedback unavailable" : "Question unavailable");
      }
    }
  }

  function submit(answer) {
    if (!answer.trim()) return;
    const history = [...turns, { question, answer: answer.trim() }];
    setTurns(history);
    setDraft("");
    setQuestion("");
    request(history, history.length >= 40);
  }

  function finish() {
    current.current?.abort();
    if (!turns.length) return onComplete(null);
    request(turns, true);
  }

  const start = useEffectEvent(() => request([]));
  const expire = useEffectEvent(() => {
    if (status !== "Preparing feedback" && status !== "Feedback unavailable") finish();
  });
  useEffect(() => {
    const deadline = Date.now() + Number(settings.minutes) * 60000;
    const kickoff = setTimeout(() => start(), 0);
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) {
        clearInterval(timer);
        expire();
      }
    }, 500);
    return () => {
      clearTimeout(kickoff);
      clearInterval(timer);
      current.current?.abort();
    };
  }, [settings.minutes]);

  const paused = status === "Paused";
  return (
    <section className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-indigo-300/20 bg-[#0d1121] text-center text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <h2 className="truncate text-lg font-semibold">{settings.role}</h2>
          <div className="flex items-center gap-4 text-sm">
            <span>{question && !status.includes("feedback") ? "Question " + (turns.length + 1) + " of 40" : turns.length + " answered"}</span>
            <span className={`flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 font-mono ${seconds <= 60 ? "text-amber-300" : "text-cyan-200"}`}>
              <Clock3 size={16} /> {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2,"0")}
            </span>
          </div>
        </div>
        <div className="h-1 bg-white/10">
          <div className="h-full bg-linear-to-r from-cyan-300 to-indigo-400 transition-all" style={{ width: (seconds / (Number(settings.minutes) * 60)) * 100 + "%" }} />
        </div>
        <div className="bg-radial-[at_50%_20%] from-indigo-500/20 to-transparent to-70% p-5 sm:p-9">
          <div className="mx-auto mb-5 h-24 max-w-md">
            <Waveform active={status === "Speaking" || status === "Listening"} />
          </div>
          <p className="text-sm font-semibold text-cyan-200" role="status">
            {status === "Speaking" ? "AI interviewer speaking" : status === "Listening" ? "Listening to you" : status}
          </p>
          {question && <p className="mx-auto mt-4 max-w-2xl text-xl font-medium leading-relaxed sm:text-2xl">{question}</p>}
        </div>
        {error && <p role="alert" className="mt-4 text-sm text-amber-500">{error}</p>}
        <div className="flex flex-wrap justify-center gap-3 border-t border-white/10 bg-background px-4 py-5 text-foreground [&>button]:h-11 [&>button]:rounded-xl">
          {status === "Listening" && <Button onClick={() => stopRecording.current?.()}><Square /> Send answer</Button>}
          {question && !paused && status !== "Preparing feedback" && <Button variant="outline" onClick={() => pause()}>Pause / type</Button>}
          {paused && <><Button onClick={listen}><Mic /> Record</Button><Button variant="outline" onClick={() => speak(question)}><Volume2 /> Replay</Button></>}
          {status === "Question unavailable" && <Button onClick={() => request(turns)}>Retry question</Button>}
          {status === "Feedback unavailable" && <Button onClick={() => request(turns, true)}>Retry feedback</Button>}
          {status === "Feedback unavailable" ? <Button variant="outline" onClick={() => onComplete(null)}>Back to setup</Button> :
            <Button variant="destructive" disabled={status === "Preparing feedback"} onClick={finish}><PhoneOff /> End interview</Button>}
        </div>
        {paused && <div className="space-y-3 bg-background p-5 text-foreground">
          <Textarea aria-label="Your answer" value={draft} maxLength={4000} onChange={e => setDraft(e.target.value)} placeholder="Type your answer" />
          <Button disabled={!draft.trim() || draft.length > 4000} onClick={() => submit(draft)}>Send answer</Button>
        </div>}
      </div>
      {turns.length > 0 && <div className="space-y-4">
        <h3 className="text-lg font-semibold">Conversation</h3>
        {turns.slice().reverse().map((turn, index) => <div key={turns.length - index} className="space-y-1 border-l-2 pl-4">
          <p className="font-medium">{turn.question}</p><p className="text-muted-foreground">{turn.answer}</p>
        </div>)}
      </div>}
    </section>
  );
}
