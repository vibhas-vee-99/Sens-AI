import { getCustomAssessments } from "@/actions/quiz";
import QuizPageClient from "./_components/quiz-page-client";

export default async function QuizPage({ searchParams }) {
  const assessments = await getCustomAssessments();
  const { mode } = await searchParams;
  return <QuizPageClient assessments={assessments} startNew={mode === "new"} />;
}