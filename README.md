# SENS-AI

SENS-AI is a career prep app for building résumés, practicing interviews, and preparing for specific job postings. Sign in and complete onboarding to set your industry and skills.

## What you can do

| Feature | How it works |
| --- | --- |
| Industry dashboard | Explore AI-generated salary estimates, hiring trends, and recommended skills for your industry. |
| Résumé builder | Write and improve your résumé, save named versions, and print or save a PDF. |
| Interview practice | Generate a quiz from your profile skills or choose the skills and question count yourself. Review past results to track progress. |
| Job posting practice | Compare a saved résumé with a pasted job description and see which requested skills are supported by the résumé. |
| AI voice interview | Upload a text-based résumé PDF, select a saved résumé, or paste résumé text. Choose a role, focus, difficulty, and duration, then answer spoken questions by voice or typing. The interviewer asks follow-ups and provides feedback at the end. |
| Cover letter generator | Create, edit, and save a cover letter tailored to a job description. |

## Run locally

You'll need Node.js 20.9 or later, npm, a PostgreSQL database, and Clerk and Groq accounts.

```bash
git clone https://github.com/vibhas-vee-99/Sens-AI.git
cd Sens-AI
```

Create a `.env` file in the project root with your own values:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE"
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="your_clerk_publishable_key"
CLERK_SECRET_KEY="your_clerk_secret_key"
GROQ_API_KEY="your_groq_api_key"
```

Keep `.env` out of Git. Apply the checked-in migrations to a database intended for local development, then start the app:

```bash
npm ci
npx prisma migrate deploy
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a production build, run `npm run build`. Run `npm run lint` to check the source with ESLint.

## How the app is built

- **Next.js App Router and React** handle the UI and server actions. **Clerk** handles sign-in, and **Prisma with PostgreSQL** stores profiles, assessments, résumés, cover letters, and industry insights.
- **Groq** generates interview questions and feedback and powers other AI features. The browser reads voice interview questions aloud with speech synthesis. `/api/voice` accepts recorded audio and uses Groq Whisper to transcribe it. Microphone access requires browser permission. Typed answers are available when recording is unavailable.
- **Inngest** serves the weekly industry insight refresh through `/api/inngest`. Register the endpoint with Inngest to run the scheduled job in a deployment.
