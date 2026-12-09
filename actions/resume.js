"use server";

import { db } from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function currentResumeUser() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  const user = await db.user.findUnique({ where: { clerkUserId: userId }, select: { id: true } });
  if (!user) throw new Error("User not found");
  return user.id;
}

export async function saveResume(content, versionId) {
  const userId = await currentResumeUser();
  if (typeof content !== "string" || !content.trim()) throw new Error("Empty résumé");
  const resume = versionId
    ? await db.resumeVersion.update({ where: { id: versionId, userId }, data: { content } })
    : await db.resume.upsert({ where: { userId }, update: { content }, create: { userId, content } });
  revalidatePath("/resume");
  return resume;
}

export async function getResume(versionId) {
  const userId = await currentResumeUser();
  if (versionId) return db.resumeVersion.findFirst({ where: { id: versionId, userId } });
  return db.resume.findUnique({ where: { userId } });
}

export async function listResumeVersions() {
  const userId = await currentResumeUser();
  return db.resumeVersion.findMany({ where: { userId }, select: { id: true, name: true }, orderBy: { name: "asc" } });
}

export async function createResumeVersion(name, content) {
  const userId = await currentResumeUser();
  if (typeof name !== "string" || !name.trim() || name.trim().length > 80 ||
      typeof content !== "string" || !content.trim()) {
    return { error: "Add résumé content and a version name of up to 80 characters." };
  }
  try {
    const version = await db.resumeVersion.create({
      data: { userId, name: name.trim(), content }, select: { id: true },
    });
    revalidatePath("/resume");
    return version;
  } catch (error) {
    if (error.code === "P2002") return { error: "You already have a version with this name." };
    throw error;
  }
}

export async function improveWithAI({ current, type }) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
    include: { industryInsight: true },
  });
  if (!user) throw new Error("User not found");

  const prompt = `
    As an expert resume writer, improve the following ${type} description for a ${user.industry} professional.
    Make it more impactful, quantifiable, and aligned with industry standards.
    Current content: "${current}"
    Requirements:
    1. Use action verbs
    2. Include metrics and results where possible
    3. Highlight relevant technical skills
    4. Keep it concise but detailed
    5. Focus on achievements over responsibilities
    6. Use industry-specific keywords
    Format the response as a single paragraph without any additional text or explanations.
  `;

  try {
    const result = await groq.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [{ role: "user", content: prompt }],
    });
    return result.choices[0]?.message?.content.trim();
  } catch (error) {
    throw new Error("Failed to improve content");
  }
}