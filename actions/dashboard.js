"use server";

import { db } from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";
import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export const generateAIInsights = async (industry) => {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  if (typeof industry !== "string" || !industry.trim() || industry.length > 200) {
    throw new Error("Choose a valid industry.");
  }
  const prompt = `
    Analyze the current state of the ${industry} industry and provide insights in ONLY the following JSON format without any additional notes or explanations:
    {
      "salaryRanges": [
        { "role": "string", "min": number, "max": number, "median": number, "location": "string" }
      ],
      "growthRate": number,
      "demandLevel": "High" | "Medium" | "Low",
      "topSkills": ["skill1", "skill2"],
      "marketOutlook": "Positive" | "Neutral" | "Negative",
      "keyTrends": ["trend1", "trend2"],
      "recommendedSkills": ["skill1", "skill2"]
    }
    IMPORTANT: Return ONLY the JSON. No additional text, notes, or markdown formatting.
    Include at least 5 common roles for salary ranges.
    Growth rate should be a percentage.
    Include at least 5 skills and trends.
  `;

  const result = await groq.chat.completions.create({
    model: "openai/gpt-oss-120b",
    messages: [{ role: "user", content: prompt }],
  });

  const text = result.choices[0]?.message?.content || "";
  const cleanedText = text.replace(/```(?:json)?\n?/g, "").trim();
  const data = JSON.parse(cleanedText);

  return {
    ...data,
    demandLevel: data.demandLevel.toUpperCase(),
    marketOutlook: data.marketOutlook.toUpperCase(),
  };
};

export async function getIndustryInsights() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
    include: { industryInsight: true },
  });

  if (!user) throw new Error("User not found");

  const cached = user.industryInsight;
  if (!cached || new Date(cached.nextUpdate).getTime() <= Date.now()) {
    try {
      const insights = await generateAIInsights(user.industry);
      const data = {
        ...insights,
        lastUpdated: new Date(),
        nextUpdate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      };
      return await db.industryInsight.upsert({
        where: { industry: user.industry },
        create: { industry: user.industry, ...data },
        update: data,
      });
    } catch (error) {
      if (!cached) throw error;
      console.error("Industry insight refresh failed; serving cached insights.");
    }
  }

  return user.industryInsight;
}