"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export default function MissedQuestionPractice({ questions, onClose }) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [correct, setCorrect] = useState(0);
  const item = questions[index];

  function advance(recalled) {
    if (recalled) setCorrect(correct + 1);
    setIndex(index + 1);
    setAnswer("");
    setRevealed(false);
  }

  return (
    <section className="space-y-4 p-4">
      <h2 className="text-2xl font-semibold">Retry missed questions</h2>
      {item ? (
        <>
          <p className="text-sm text-muted-foreground">Question {index + 1} of {questions.length}</p>
          <label htmlFor="retry-answer" className="block font-medium">{item.question}</label>
          <Textarea id="retry-answer" value={answer} readOnly={revealed}
            onChange={(event) => setAnswer(event.target.value)} placeholder="Recall the answer in your own words" />
          {revealed ? (
            <div className="space-y-3">
              <p><strong>Correct answer</strong> {item.answer}</p>
              <p className="text-muted-foreground">{item.explanation}</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => advance(true)}>I remembered</Button>
                <Button variant="outline" onClick={() => advance(false)}>Still learning</Button>
              </div>
            </div>
          ) : <Button onClick={() => setRevealed(true)}>Reveal answer</Button>}
        </>
      ) : <p>You recalled {correct} of {questions.length} missed questions.</p>}
      <Button variant="link" onClick={onClose}>Back to results</Button>
    </section>
  );
}
