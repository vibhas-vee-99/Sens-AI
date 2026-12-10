import { db } from "@/lib/prisma";
import { inngest } from "./client";
import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export const generateIndustryInsights = inngest.createFunction(
    { id: "generate-industry-insights", triggers: [{ cron: "0 0 * * 0" }] },
    async ({ event, step }) => {
        const industries = await step.run("Fetch industries", async () => {
            return await db.industryInsight.findMany({
                select: { industry: true },
            });
        });

        for (const { industry } of industries) {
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

            const text = await step.run(`Generate ${industry} insights`, async () => {
                const res = await groq.chat.completions.create({
                    model: "openai/gpt-oss-120b",
                    messages: [{ role: "user", content: prompt }],
                });
                return res.choices[0]?.message?.content || "";
            });

            const cleanedText = text.replace(/```(?:json)?\n?/g, "").trim();
            const insights = JSON.parse(cleanedText);

            await step.run(`Update ${industry} insights`, async () => {
                await db.industryInsight.update({
                    where: { industry },
                    data: {
                        ...insights,
                        demandLevel: insights.demandLevel.toUpperCase(),
                        marketOutlook: insights.marketOutlook.toUpperCase(),
                        lastUpdated: new Date(),
                        nextUpdate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                    },
                });
            });
        }
    }
);