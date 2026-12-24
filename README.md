# Mentora

Mentora is a study companion that teaches you what you got wrong. Add your lecture notes and it explains them in plain language, quizzes you, and turns each mistake into a targeted follow-up lesson and an updated revision plan.

Built for ForgeHacks, AI + Education track.

## The problem

Students often revise by rereading, which feels productive but hides what they don't know. Practice questions fix that, but good ones rarely exist for *your* lecture, and a score alone doesn't tell you what to do next. One-to-one tutoring closes that gap, and most students can't get it.

## What it does

1. **Upload** a PDF or TXT, up to 10 MB.
2. **Read** a short lesson with an example, key points and a line quoted from your own notes for each topic.
3. **Take a quiz** written from the notes.
4. **See weak topics.** Each wrong option is written around a specific mix-up, so a wrong answer says something about *why*.
5. **Get a follow-up** that starts from the option you chose and explains the idea in a new way.
6. **Follow a plan** that puts weak topics first and spaces reviews over the next week. It's rewritten after every quiz.
7. **Review flashcards** made from the notes. "Review again" marks the topic as weak and adds a flashcard step to the plan. The step is ticked off once every card in the topic is "Got it".
8. **Ask questions** by typing or speaking. Answers come only from the notes and show the page and section. If the notes don't cover something, Mentora says so.
9. **Focus** with a goal and a 15, 25, 50 or 90 minute timer, then see your week.
10. **Track progress**: quiz accuracy, topics to review, study sessions, recent activity and the next recommended task.
11. **Set reminders** for a topic. They appear inside the app while it's open. There are no emails or push notifications.

Progress is saved between visits.

## Run it

You need Node.js 24 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3030. With no setup, the app starts in **sample mode**.

### Turn on AI

Use one of these, then restart the server:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

To use a key, copy `.env.example` to `.env.local` and set `ANTHROPIC_API_KEY`. The "Sample mode" badge disappears when credentials are found.

The default model, Claude Opus 5.6, needs an account with 30-day data retention. Set `ANTHROPIC_MODEL` to use a different one.

### Turn on Supabase

Without Supabase, progress is saved as files in `.data/`. That's fine on one machine, but most hosts wipe local files, so use Supabase when you deploy.

1. Create a project and run [`supabase/schema.sql`](supabase/schema.sql) in the SQL editor.
2. Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in `.env.local`.

If you set this up before study sessions and reminders were added, run `schema.sql` again. It adds the `learner_profiles` table and leaves your data alone. Until you do, lessons keep working and the session and reminder pages say what's missing.

### Voice

Voice needs no key or setup. It uses speech features built into the browser.

- **Speaking** works in Chrome, Edge and Safari. The browser asks for microphone permission the first time. Other browsers get a message, and typing still works.
- **Listening** to answers works in all major browsers, with pause, resume, replay and stop.
- Browsers only allow the microphone on `localhost` or over HTTPS, so a deployed copy needs HTTPS.
- **Privacy:** Mentora never receives or saves audio. It saves only the text, in the lesson's chat history, which you can clear. The browser does the speech recognition, and some browsers, such as Chrome, send the audio to their own speech service to do it.

### Sample mode

Sample mode lets anyone try the app without credentials. The lesson, questions, follow-ups, flashcards and three chat answers for one bundled lecture were written by hand, and the app labels them as samples. Grading, mastery and progress are real. If you upload other notes, Mentora tells you it needs credentials. With credentials set, an AI error is shown as an error and never replaced with sample content.

## Demo flow (about 3 minutes)

The lecture is [`public/samples/how-memory-works.pdf`](public/samples/how-memory-works.pdf). There is a TXT copy beside it.

1. On Home, choose **Try the sample lecture**, or upload the PDF yourself.
2. Skim the lesson. Point out the quotes from the notes. Choose **Take the quiz**.
3. Answer the questions and miss one on **Forgetting and spacing**. For the question about three hours of study, pick "Three hours tonight while it's fresh".
4. On the results page, show the topic scores and the mistake review. The follow-up and new plan appear beside them.
5. Open the follow-up. It begins with the answer you chose.
6. Choose **Try new questions**, get them right, and open **Plan**. Spacing has moved from 50% to 80% and the plan has changed again.
7. Open **Flashcards**, mark one "Review again", and show the new step in **Plan**.
8. Open **Chat**. Ask something the lecture covers, then something it doesn't. Press the microphone to ask by voice. Try this in Chrome or Safari beforehand, so permission is already granted.
9. Open **Progress** to finish. Reload the page to show that everything is saved.

In live mode the topics and questions are generated, so the wording will differ.

## How AI is used

Claude is called in five places, all in [`src/lib/ai.ts`](src/lib/ai.ts):

| Step | Claude receives | Claude returns |
| --- | --- | --- |
| Lesson | The notes | 3 to 5 topics with explanations, examples and quotes |
| Quiz | The notes, chosen topics, earlier questions | Questions with a reason behind every option |
| Adapt | The notes, every answer with the likely mix-up, mastery, cards to review again, the current plan | Follow-up lessons and a new plan |
| Flashcards | The notes, the topics, earlier cards | About 3 cards per topic, each with a supporting quote |
| Chat | The notes, the last 12 messages, the question | A reply marked as answered or not in the notes, with quotes |

Code does the parts that need to be exact:

- **Grading and mastery** are calculated in code. Mastery is 40% previous score and 60% latest quiz. A topic is weak below 70%, or while it has a flashcard marked "Review again".
- **Quotes are checked** against the notes, and any that don't appear word for word are dropped.
- **Chat answers need proof.** An answer is shown only if at least one of its quotes really is in the notes. Otherwise Mentora tries once more, then says it couldn't back the answer up.
- **Pages and sections** are found by locating the quote in the notes, not by asking Claude. TXT files have no pages, and sections depend on the notes having headings. Lessons added before this feature show sections only.
- **Quizzes are checked** for four distinct options and a question on every topic. The order of options is shuffled in code.
- **Answers stay on the server** until the quiz is submitted.
- **Notes are treated as content.** The prompt tells Claude to ignore instructions inside an uploaded file.

If Claude declines a request, the API retries it on a fallback model. AI can still be wrong, so students should check anything surprising against their notes.

## Architecture

One Next.js app. There is no separate backend, because route handlers cover everything FastAPI would have done.

```
Browser (React, Tailwind)
   |
Route handlers       src/app/api
   |
Service              src/lib/service.ts     the learner journey
   |-- extract.ts    PDF and TXT to text
   |-- ai.ts         Claude calls and checks
   |-- learning.ts   grading, mastery, next step
   |-- sources.ts    finds the page and section of a quote
   |-- profile.ts    study sessions and reminders
   |-- sample.ts     handwritten sample mode
   `-- store.ts      Supabase, or files in .data/
```

- Each study set is one JSON document with a revision number. A save fails and retries if another tab saved first, so nothing is overwritten.
- Study sessions and reminders span lessons, so they live in one profile document per learner, saved the same way.
- The server keeps the session clock, so a session finishes and is saved even if the tab is closed.
- A score is saved before the AI adapts to it. If the AI fails, the score stays and you can try again.
- Learners are identified by a random id in an httpOnly cookie, so there is no sign-up.

## Checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

The tests cover the whole journey in sample mode, and in live mode against a local stand-in for the Claude API, including refusals, cut-off answers, rejected keys and rate limits.

## Limits

- Progress belongs to one browser. Clearing cookies loses access to it. Supabase Auth would be the next step.
- There is no rate limiting. Add it before sharing a public link with live AI, because every upload, flashcard set and chat question costs money.
- Reminders appear only while Mentora is open.
- Scanned PDFs without a text layer aren't supported.

## Impact

Mentora gives any student with a set of notes something close to a tutor's loop: explain, check, find the gap, explain it another way. It rests on two well-supported study techniques, retrieval practice and spacing, and it works with the material a student already has.
