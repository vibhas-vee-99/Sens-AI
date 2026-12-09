import Link from "next/link";
import { Play, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAssessments } from "@/actions/interview";
import StatsCards from "./_components/stats-cards";
import PerformanceChart from "./_components/performace-chart";
import QuizList from "./_components/quiz-list";

export default async function InterviewPrepPage() {
  const assessments = await getAssessments();

  const serialized = assessments.map(a => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt?.toISOString(),
  }));

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-4xl md:text-6xl font-bold gradient-title">
          Interview Practice
        </h1>
      </div>
      <div className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-2 md:gap-4">
          <Button asChild size="lg" className="h-12 w-full gap-2.5 rounded-lg">
            <Link href="/interview/mock">
              <Play aria-hidden="true" />
              Practice with my skills
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-12 w-full gap-2.5 rounded-lg border-foreground/40">
            <Link href="/quiz?mode=new">
              <SlidersHorizontal aria-hidden="true" />
              Customize my quiz
            </Link>
          </Button>
        </div>
        <Link href="/interview/job" className="inline-block font-medium underline underline-offset-4">
          Practice for a job posting
        </Link>
        <StatsCards assessments={serialized} />
        <PerformanceChart assessments={serialized} />
        <QuizList assessments={serialized} />
      </div>
    </div>
  );
}