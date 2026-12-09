"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const LANGUAGES = ["JavaScript", "Python", "Java", "C++", "TypeScript", "Go", "Rust", "C#"];
const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const QUESTION_COUNTS = [20, 30, 50, 75];

export default function CustomQuizForm({ onStart, loading }) {
  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex items-center mb-6">
        <a href="/interview" className="text-sm text-muted-foreground hover:text-white flex items-center gap-1">
          ← Back to Interview Preparation
        </a>
      </div>

      <div className="mb-8">
        <h1 className="text-6xl font-bold gradient-title mb-2">Custom Quiz</h1>
        <p className="text-muted-foreground">
          Generate a quiz tailored to your language and topic
        </p>
      </div>

      <QuizSettingsForm onStart={onStart} loading={loading} />
    </div>
  );
}

export function QuizSettingsForm({ onStart, loading, profileMode = false, initialTopic = "" }) {
  const [language, setLanguage] = useState("");
  const [topic, setTopic] = useState(initialTopic);
  const [difficulty, setDifficulty] = useState(profileMode ? "Medium" : "");
  const [numQuestions, setNumQuestions] = useState(20);

  const canStart = difficulty && (profileMode || (language && topic.trim()));

  const handleSubmit = () => {
    if (!canStart || loading) return;
    onStart({ language, topic: topic.trim(), difficulty, numQuestions });
  };

  return (
    <div className="border border-border rounded-xl p-6 w-full space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          <div className="space-y-2">
            <Label htmlFor="quiz-language">Language</Label>
            <Select value={language || (profileMode ? "profile" : "")} onValueChange={(value) => setLanguage(value === "profile" ? "" : value)}>
              <SelectTrigger id="quiz-language" className="w-full">
                <SelectValue placeholder="Select a language" />
              </SelectTrigger>
              <SelectContent>
                {profileMode && <SelectItem value="profile">Use my profile</SelectItem>}
                {LANGUAGES.map((l) => (
                  <SelectItem key={l} value={l}>{l}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="quiz-difficulty">Difficulty</Label>
            <Select value={difficulty} onValueChange={setDifficulty}>
              <SelectTrigger id="quiz-difficulty" className="w-full">
                <SelectValue placeholder="Select difficulty" />
              </SelectTrigger>
              <SelectContent>
                {DIFFICULTIES.map((d) => (
                  <SelectItem key={d} value={d}>{d}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="quiz-topic">{profileMode ? "Topic (optional)" : "Topic"}</Label>
            <Input
              id="quiz-topic"
              maxLength={profileMode ? 200 : undefined}
              placeholder={profileMode ? "Use my profile skills" : "e.g. Arrays, OOP, Async, Hooks..."}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="quiz-count">Number of Questions</Label>
            <Select
              defaultValue="20"
              onValueChange={(val) => setNumQuestions(Number(val))}
            >
              <SelectTrigger id="quiz-count" className="w-full">
                <SelectValue placeholder="Select count" />
              </SelectTrigger>
              <SelectContent>
                {QUESTION_COUNTS.map((c) => (
                  <SelectItem key={c} value={String(c)}>{c} Questions</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

        </div>

        <p className="text-muted-foreground text-sm">
          {profileMode
            ? `Questions use your saved industry and skills. Allow one minute per question (${numQuestions} minutes total).`
            : "Select your language, topic and difficulty. AI will generate questions specific to your choices."}
        </p>

        <Button
          className="w-full bg-white text-black hover:bg-gray-100 border border-gray-200"
          onClick={handleSubmit}
          disabled={!canStart || loading}
        >
          {loading ? "Generating Quiz..." : "Start Quiz"}
        </Button>
      </div>
  );
}
