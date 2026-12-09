"use server";

import { db } from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";
import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function generateQuiz(questionCount = 20, settings = {}) {
  questionCount = Number(questionCount);
  if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 75) {
    throw new Error("Choose between 1 and 75 questions.");
  }
  const { language = "", topic = "", difficulty = "Medium" } = settings;
  if (typeof topic !== "string" || topic.length > 200 ||
      typeof language !== "string" || language.length > 50 ||
      !["Easy", "Medium", "Hard"].includes(difficulty)) {
    throw new Error("Invalid quiz settings.");
  }
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
    select: { industry: true, skills: true },
  });

  if (!user) throw new Error("User not found");

  const skillsText = user.skills?.length
    ? `Skills: ${user.skills.join(", ")}`
    : "";

  const batchSize = 10;
  const numBatches = Math.ceil(questionCount / batchSize);

  const prompt = (count) => `
    Generate ${count} MCQs for a ${user.industry} professional. ${skillsText}
    Difficulty: ${difficulty}.
    ${language ? `Use ${language} as the programming language.` : ""}
    ${topic ? `Focus on this topic: ${topic}.` : ""}
    Return JSON only, no extra text:
    {"questions":[{"question":"","options":["","","",""],"correctAnswer":"","explanation":""}]}
  `;

  try {
    const batches = await Promise.all(
      Array.from({ length: numBatches }, (_, i) => {
        const count = i === numBatches - 1
          ? questionCount - i * batchSize
          : batchSize;
        return groq.chat.completions.create({
          model: "openai/gpt-oss-120b",
          messages: [{ role: "user", content: prompt(count) }],
        });
      })
    );

    const allQuestions = batches.flatMap((result) => {
      const text = result.choices[0]?.message?.content || "";
      const cleaned = text.replace(/```(?:json)?\n?/g, "").trim();
      return JSON.parse(cleaned).questions;
    });

    if (allQuestions.length < questionCount) throw new Error("Incomplete quiz");
    return allQuestions.slice(0, questionCount);
  } catch (error) {
    console.error("Error generating quiz:", error);
    throw new Error("Failed to generate quiz questions");
  }
}

export async function saveQuizResult(questions, answers, score) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });

  if (!user) throw new Error("User not found");

  const questionResults = questions.map((q, index) => ({
    question: q.question,
    answer: q.correctAnswer,
    userAnswer: answers[index],
    isCorrect: q.correctAnswer === answers[index],
    explanation: q.explanation,
  }));

  const wrongAnswers = questionResults.filter((q) => !q.isCorrect);

  let improvementTip = null;
  if (wrongAnswers.length > 0) {
    const wrongQuestionsText = wrongAnswers
      .map(
        (q) =>
          `Question: "${q.question}"\nCorrect Answer: "${q.answer}"\nUser Answer: "${q.userAnswer}"`
      )
      .join("\n\n");

    const improvementPrompt = `
      The user got the following ${user.industry} technical interview questions wrong:

      ${wrongQuestionsText}

      Based on these mistakes, provide a concise, specific improvement tip.
      Focus on the knowledge gaps revealed by these wrong answers.
      Keep the response under 2 sentences and make it encouraging.
      Don't explicitly mention the mistakes, instead focus on what to learn/practice.
    `;

    try {
      const tipResult = await groq.chat.completions.create({
        model: "openai/gpt-oss-120b",
        messages: [{ role: "user", content: improvementPrompt }],
      });
      improvementTip = tipResult.choices[0]?.message?.content.trim();
    } catch (error) {
      console.error("Error generating improvement tip:", error);
    }
  }

  try {
    const assessment = await db.assessment.create({
      data: {
        userId: user.id,
        quizScore: score,
        questions: questionResults,
        category: "Technical",
        improvementTip,
      },
    });

    return assessment;
  } catch (error) {
    console.error("Error saving quiz result:", error);
    throw new Error("Failed to save quiz result");
  }
}

export async function getAssessments() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });

  if (!user) throw new Error("User not found");

  try {
    const assessments = await db.assessment.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
    });

    return assessments;
  } catch (error) {
    console.error("Error fetching assessments:", error);
    throw new Error("Failed to fetch assessments");
  }
}