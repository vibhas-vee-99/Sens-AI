"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AudioLines, Mic, PhoneOff, Square, Volume2 } from "lucide-react";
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
      const result = await response.json();
      if (signal.aborted) return;
      if (!result.text) return pause(result.error || "No words detected. Try again.");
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
      await readQuestion(text, settings.premium, signal);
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
      <div className="flex items-center justify-between gap-4">
        <h2 className="truncate text-xl font-semibold">{settings.role}</h2>
        <span className="font-mono">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2,"0")}</span>
      </div>
      <div className="rounded-2xl border bg-card p-6 text-center md:p-10">
        <div className="mb-8 flex justify-center gap-12 sm:gap-24">
          {["Speaking", "Listening"].map((mode, index) => (
            <div key={mode} className="space-y-3">
              <div className={`mx-auto grid size-20 place-items-center rounded-full transition-colors ${status === mode ? "bg-emerald-400 text-black ring-8 ring-emerald-400/15" : "bg-muted"}`}>
                {index ? <Mic size={30} /> : <AudioLines size={34} />}
              </div>
              <p className="text-sm">{index ? "You" : "AI interviewer"}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground" role="status">{status}</p>
        {question && <p className="mx-auto mt-3 max-w-2xl text-xl font-medium">{question}</p>}
        {error && <p role="alert" className="mt-4 text-sm text-amber-500">{error}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {status === "Listening" && <Button onClick={() => stopRecording.current?.()}><Square /> Send answer</Button>}
          {question && !paused && status !== "Preparing feedback" && <Button variant="outline" onClick={() => pause()}>Pause / type</Button>}
          {paused && <><Button onClick={listen}><Mic /> Record</Button><Button variant="outline" onClick={() => speak(question)}><Volume2 /> Replay</Button></>}
          {status === "Question unavailable" && <Button onClick={() => request(turns)}>Retry question</Button>}
          {status === "Feedback unavailable" && <Button onClick={() => request(turns, true)}>Retry feedback</Button>}
          {status === "Feedback unavailable" ? <Button variant="outline" onClick={() => onComplete(null)}>Back to setup</Button> :
            <Button variant="destructive" disabled={status === "Preparing feedback"} onClick={finish}><PhoneOff /> End interview</Button>}
        </div>
        {paused && <div className="mt-5 space-y-3">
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
