import { Mail, Briefcase, LineChart, ScrollText } from "lucide-react";

export const features = [
  {
    icon: <Mail className="w-10 h-10 mb-4 text-primary" />,
    title: "Cover Letter Generator",
    description:
      "Draft a cover letter tailored to a job description and your experience.",
  },
  {
    icon: <Briefcase className="w-10 h-10 mb-4 text-primary" />,
    title: "Interview Practice",
    description:
      "Practice with your profile skills or choose the topic, difficulty, and quiz length.",
  },
  {
    icon: <LineChart className="w-10 h-10 mb-4 text-primary" />,
    title: "Industry Insights",
    description:
      "Explore weekly insights into industry trends, salaries, and in-demand skills.",
  },
  {
    icon: <ScrollText className="w-10 h-10 mb-4 text-primary" />,
    title: "Resume Builder",
    description: "Generate ATS-optimized resumes with AI assistance.",
  },
];
