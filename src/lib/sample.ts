/**
 * Sample mode. Everything here was written by hand for one lecture, so the app can be
 * explored without AI credentials. Grading, mastery and scheduling still run for real.
 * The live path in ai.ts never uses this file.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { type Adaptation, needsCredentials, type NewCard, type Reply } from "./ai";
import { locate } from "./sources";
import type { Lesson, Question, Quiz, StudySet, Topic } from "./types";

const letters = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
let sampleText: string | undefined;

/** True for the bundled lecture, whether it arrives as the PDF or the TXT. */
export function isSampleLecture(text: string) {
  sampleText ??= letters(
    readFileSync(path.join(process.cwd(), "public/samples/how-memory-works.txt"), "utf8"),
  );
  return letters(text) === sampleText;
}

const LESSON: Lesson = {
  title: "How memory works",
  summary:
    "Your mind can only juggle a little new information at once, and it forgets quickly. This lecture explains why, and which study habits work with your memory.",
  topics: [
    {
      id: "working-memory",
      name: "Working memory",
      explanation: [
        "Working memory is where you hold the thoughts you're using right now. Think of it as a desk, not a filing cabinet. You work on it, but you don't keep things there.",
        "The desk is small. Most people can handle about four new items at once. An item is called a chunk: a group of things you treat as one. The more you know, the more you can pack into a single chunk.",
        "When a task needs more room than you have, you get cognitive overload. It can feel like you're bad at the subject, but often there's just too much new material at the same time.",
      ],
      example:
        "A 10-digit phone number is hard to hold as ten separate digits. Split it into three groups and it becomes three chunks, which fit on the desk.",
      keyPoints: [
        "You can hold about four new chunks at once",
        "Chunking packs more meaning into each item",
        "Overload is about the amount of new material, not your ability",
      ],
      sourceQuote: "Chunking does not make the desk bigger.",
    },
    {
      id: "encoding",
      name: "Encoding",
      explanation: [
        "Encoding is how an experience becomes a lasting memory. It starts with attention. If you didn't really notice something, there's little to remember later.",
        "How you think about information matters more than how often you see it. Repeating words without thinking is shallow encoding, and it fades fast. Connecting an idea to its meaning is deep encoding, and it lasts.",
      ],
      example:
        "To remember that plants need light, don't repeat the sentence. Ask why a plant in a dark cupboard turns pale. Now the fact is tied to a reason and a picture.",
      keyPoints: [
        "No attention, very little encoding",
        "Asking why creates more routes back to a memory",
        "Highlighting alone asks for very little thought",
      ],
      sourceQuote: "More links mean more routes back to the memory later.",
    },
    {
      id: "spacing",
      name: "Forgetting and spacing",
      explanation: [
        "You forget fastest right after you learn something, and then the loss slows down. Drawn as a line, this is the forgetting curve.",
        "A review at the right time flattens the curve, so you can wait longer before the next one. That's the spacing effect: the same hours of study work better spread over days than squeezed into one evening.",
      ],
      example:
        "Three 20-minute sessions on Monday, Wednesday and Saturday beat a single hour on Saturday, even though the total time is the same.",
      keyPoints: [
        "Forgetting is steepest soon after learning",
        "Each review lets you wait longer before the next",
        "Cramming may work for tomorrow, but not for next month",
      ],
      sourceQuote: "He found that forgetting is steepest soon after learning, and then slows down.",
    },
    {
      id: "retrieval",
      name: "Retrieval practice",
      explanation: [
        "Retrieval practice means pulling an answer out of your head instead of looking at it again. Closing the book and writing what you remember counts. Reading the page again doesn't.",
        "Rereading feels good because the text becomes familiar. But recognizing something isn't the same as knowing it. That trap is called the illusion of fluency, and testing yourself is how you escape it.",
      ],
      example:
        "You know a song when it plays on the radio, but can you sing the second verse with the radio off? Rereading is the radio. Retrieval is singing alone.",
      keyPoints: [
        "Recall strengthens a memory, even when it's hard",
        "Familiar doesn't mean known",
        "Check the answer afterwards so mistakes don't stick",
      ],
      sourceQuote: "Trying to recall something strengthens the memory, even when the attempt is difficult.",
    },
  ],
};

export const sampleLesson = () => structuredClone(LESSON);

type Item = [prompt: string, right: [string, string], ...wrong: [string, string][]];

const BASELINE: Record<string, Item[]> = {
  "working-memory": [
    [
      "A beginner gets lost when a teacher introduces nine new terms in one minute. What best explains this?",
      ["The new terms overloaded working memory", "Nine new items is far more than the roughly four chunks most people can hold."],
      ["The beginner has a poor long-term memory", "The problem happens before anything reaches long-term memory."],
      ["The beginner didn't repeat the terms aloud", "Repeating wouldn't make room for nine new items at once."],
      ["The terms were already forgotten overnight", "This happened within a minute, so the forgetting curve isn't the cause."],
    ],
    [
      "Why can a chess expert remember a board position after one glance?",
      ["They see familiar groups of pieces as single chunks", "Knowledge lets each chunk carry more meaning."],
      ["Their working memory has many more slots", "Chunking doesn't add space. It packs more into the same space."],
      ["They reread the board several times", "One glance was enough, so rereading isn't the reason."],
      ["They store each piece separately", "Separate pieces would quickly fill working memory."],
    ],
  ],
  encoding: [
    [
      "Which habit is most likely to create deep encoding?",
      ["Explaining why a fact is true with your own example", "Connecting a fact to meaning creates extra routes back to it."],
      ["Copying the definition five times", "Copying repeats the words without asking you to think about them."],
      ["Highlighting every key sentence", "Highlighting alone asks for very little thought."],
      ["Reading the page while checking messages", "Split attention means little gets encoded at all."],
    ],
    [
      "Sam read a whole chapter while watching TV and remembers almost nothing. What went wrong first?",
      ["Sam never gave the chapter full attention", "Attention comes first. What you don't attend to is rarely encoded."],
      ["Sam needed to read it faster", "Speed doesn't fix missing attention."],
      ["Sam waited too long to review it", "There was little stored to review in the first place."],
      ["Sam should have highlighted more", "Highlighting without attention is still shallow."],
    ],
  ],
  spacing: [
    [
      "You have three hours to study for a test that's two weeks away. Which plan works best?",
      ["One hour today, one in four days, one in ten days", "Same time, but each review refreshes the memory as it fades."],
      ["Three hours tonight while it's fresh", "It feels efficient, but nothing refreshes the memory before the test."],
      ["Three hours the night before", "Cramming skips the spaced reviews that make memories last."],
      ["Three separate hours in one afternoon", "Short breaks aren't enough. Spacing works across days."],
    ],
    [
      "According to the forgetting curve, when do you lose the most?",
      ["Soon after you first learn something", "The curve is steepest at the start and then levels off."],
      ["At a steady rate every day", "Forgetting isn't even. It's fast first, then slow."],
      ["Mostly after several weeks", "By then the curve has already flattened."],
      ["Right after each review", "A review makes the curve flatter, not steeper."],
    ],
  ],
  retrieval: [
    [
      "Which of these is retrieval practice?",
      ["Closing your notes and writing down what you remember", "You're pulling the information out without help."],
      ["Rereading your notes until they feel familiar", "Familiarity comes from seeing the text, not from recalling it."],
      ["Listening to the lecture again", "This puts information in again instead of pulling it out."],
      ["Rewriting your notes in neater handwriting", "With the notes in front of you, nothing has to be recalled."],
    ],
    [
      "After rereading a chapter twice, Ada feels sure she knows it, then fails a practice test. What happened?",
      ["She mistook familiarity for knowledge", "That's the illusion of fluency."],
      ["Practice tests damage memory", "Trying to recall strengthens memory, even when it's hard."],
      ["She reread it too few times", "A third reading would add familiarity, not proof that she can recall it."],
      ["Her working memory was too small", "The issue is how she judged her learning, not how much she could hold."],
    ],
  ],
};

const PRACTICE: Record<string, Item[]> = {
  "working-memory": [
    [
      "You need to teach a friend a 12-step process. Which approach respects working memory?",
      ["Group the steps into three named stages", "Three meaningful stages fit in working memory. Twelve loose steps don't."],
      ["Say all 12 steps quickly", "Speed doesn't reduce the number of new items."],
      ["Ask them to try harder to concentrate", "Effort doesn't add space."],
      ["Repeat the full list of 12 twice", "It's still 12 separate items each time."],
    ],
    [
      "What changes as you learn more about a subject?",
      ["Each chunk can hold more meaning", "Knowledge lets you treat bigger groups as one item."],
      ["You can hold dozens of chunks", "The number of chunks stays small, even for experts."],
      ["You stop using working memory", "You always use it. It's where thinking happens."],
      ["Overload becomes impossible", "Experts can still be overloaded by enough new material."],
    ],
  ],
  encoding: [
    [
      "You keep forgetting which artery carries blood to the lungs. What should you try first?",
      ["Work out why its name fits its job", "Asking why ties the fact to meaning."],
      ["Say the name 20 times", "Repetition without thought fades fast."],
      ["Underline it in a second color", "It looks different, but you haven't thought about it."],
      ["Use a larger font", "That changes the page, not how you process it."],
    ],
    [
      "Why does inventing your own example help?",
      ["It links the new idea to things you already know", "More links mean more routes back to the memory."],
      ["It takes longer, and longer is always better", "Time alone isn't the point. The thinking is."],
      ["It replaces the need for attention", "You still need attention. Inventing an example demands it."],
      ["It empties your working memory", "It uses working memory to build a stronger link."],
    ],
  ],
  spacing: [
    [
      "You remembered everything in today's review. When should the next one be?",
      ["After a longer gap than last time", "A successful review flattens the curve, so you can wait longer."],
      ["Again in five minutes", "The memory hasn't begun to fade, so you gain little."],
      ["Never, because you know it now", "Without another review it will still fade."],
      ["At exactly the same gap every time", "It works, but growing gaps use your time better."],
    ],
    [
      "Leo crams on Thursday, passes on Friday, and remembers little a month later. Why?",
      ["Nothing refreshed the memories once they began to fade", "One packed session has no later reviews to flatten the curve."],
      ["Friday's test erased the memories", "Being tested strengthens memory."],
      ["He studied for too few hours", "The same hours spread out would have lasted longer."],
      ["Forgetting speeds up over time", "It's the reverse. Forgetting is fastest at the start."],
    ],
  ],
  retrieval: [
    [
      "You try to recall a definition and struggle for a minute. What's the best next move?",
      ["Finish your attempt, then check the answer", "The effort strengthens memory, and checking stops mistakes from sticking."],
      ["Stop at once, because struggling is harmful", "Difficult recall still helps you learn."],
      ["Reread the whole chapter instead", "That swaps recall for familiarity."],
      ["Guess and move on without checking", "An unchecked mistake can stick."],
    ],
    [
      "Which sign shows you really know a topic?",
      ["You can explain it with your notes closed", "You produced it without help."],
      ["The page looks familiar", "Familiarity is what the illusion of fluency is made of."],
      ["You highlighted most of it", "Highlighting shows what you saw, not what you can recall."],
      ["You've read it three times", "The number of readings doesn't show what you can produce."],
    ],
  ],
};

export function sampleQuestions(topics: Topic[], kind: Quiz["kind"]): Question[] {
  const bank = kind === "baseline" ? BASELINE : PRACTICE;
  let n = 0;
  return topics.flatMap((topic) =>
    bank[topic.id].map(([prompt, right, ...wrong]) => {
      const correctIndex = [2, 0, 3, 1, 1, 3, 0, 2][n++ % 8];
      const options = wrong.map(([text, feedback]) => ({ text, feedback }));
      options.splice(correctIndex, 0, { text: right[0], feedback: right[1] });
      return { id: crypto.randomUUID(), topicId: topic.id, prompt, options, correctIndex };
    }),
  );
}

type Script = Omit<Adaptation["followUps"][number], "topicId" | "misconception">;

const FOLLOW_UPS: Record<string, Script> = {
  "working-memory": {
    title: "It's a small desk, even for experts",
    explanation: [
      "Picture two people packing the same small suitcase. One throws in loose socks and runs out of room. The other rolls everything into bundles and fits a week's clothes. The suitcase didn't grow.",
      "Working memory is the suitcase. Learning more about a subject teaches you to make better bundles. So when you feel lost, don't push harder. Take items out, or bundle them.",
    ],
    example:
      "Try to hold 1 9 4 5 2 0 0 1. That's eight digits. Now see 1945 and 2001: two years, two chunks, and plenty of room left.",
    remember: "You can't add space, but you can pack better.",
  },
  encoding: {
    title: "Thinking beats repeating",
    explanation: [
      "Imagine leaving a coat in a huge cloakroom. Repeating a fact is like dropping the coat on the floor many times. Asking why is like hanging it on a labeled hook. You'll find it later because you know where it belongs.",
      "Before you move on from any fact, give it one hook. Ask why it's true, what it's similar to, or when you'd use it.",
    ],
    example:
      "Fact: metal feels colder than wood. Repeating it does little. Asking why leads you to heat leaving your hand faster, and now the fact has a reason attached.",
    remember: "Give every new fact a reason, a comparison or an example.",
  },
  spacing: {
    title: "Same hours, better calendar",
    explanation: [
      "Think of watering a plant. A bucket of water on Sunday doesn't replace a glass every couple of days. Most of the bucket runs straight through.",
      "Study time works the same way. Right after learning, you lose a lot quickly. A short review a day or two later catches the memory while it's fading, and each catch makes it last longer.",
    ],
    example:
      "With three hours and two weeks, study for an hour today, an hour on day 4 and an hour on day 10. Each session starts by catching what has begun to slip.",
    remember: "Let it fade a little, then bring it back.",
  },
  retrieval: {
    title: "Familiar isn't the same as known",
    explanation: [
      "You've walked past the same shop a hundred times. Could you draw its sign from memory? Seeing something often makes it familiar. It doesn't mean you can produce it.",
      "Rereading is walking past the shop. Retrieval is drawing the sign. The drawing feels harder and shows gaps, and that's exactly why it teaches you more.",
    ],
    example:
      "Read one paragraph. Cover it. Say the main idea aloud. Uncover it and fix what you missed. That takes a minute, and the third step is where the learning happens.",
    remember: "If the answer is in front of you, you're not retrieving it.",
  },
};

const list = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

export function sampleAdaptation(set: StudySet, quiz: Quiz, topics: Topic[]): Adaptation {
  const followUps = topics.map((topic) => {
    const missed = quiz.questions.find(
      (q) => q.topicId === topic.id && quiz.attempt!.answers[q.id] !== q.correctIndex,
    )!;
    const chosen = missed.options[quiz.attempt!.answers[missed.id]];
    return {
      ...FOLLOW_UPS[topic.id],
      topicId: topic.id,
      misconception: chosen.feedback,
    };
  });

  if (!topics.length) {
    const [lowest] = [...set.lesson.topics].sort((a, b) => set.mastery[a.id] - set.mastery[b.id]);
    return {
      followUps,
      headline: "Keep it fresh with spaced reviews",
      changeNote: "You have no new weak topics from this quiz, so the plan moves to longer gaps.",
      steps: [
        { topicId: null, kind: "recall", title: "Write a one-page summary from memory", detail: "Keep your notes closed. Check them only when you're done.", dayOffset: 1, minutes: 10 },
        { topicId: lowest.id, kind: "recall", title: `Explain ${lowest.name.toLowerCase()} aloud`, detail: "Pretend you're teaching a friend who has never heard of it.", dayOffset: 3, minutes: 5 },
        { topicId: null, kind: "practice", title: "Take another practice quiz", detail: "Wait the full week so there's something to recall.", dayOffset: 7, minutes: 5 },
      ],
    };
  }

  const names = topics.map((t) => t.name.toLowerCase());
  return {
    followUps,
    headline: `Focus on ${list(names)}`,
    changeNote: `You missed questions on ${list(names)}, so ${topics.length > 1 ? "those topics come" : "that topic comes"} first and get${topics.length > 1 ? "" : "s"} the most time.`,
    steps: [
      ...topics.map((t) => ({ topicId: t.id, kind: "read" as const, title: `Read the follow-up on ${t.name.toLowerCase()}`, detail: "It explains the idea in a new way, starting from the answer you chose.", dayOffset: 0, minutes: 4 })),
      { topicId: topics[0].id, kind: "practice", title: "Take a practice quiz", detail: `New questions on ${list(names)}.`, dayOffset: 0, minutes: 5 },
      { topicId: topics[0].id, kind: "recall", title: `Explain ${names[0]} from memory`, detail: "Write three sentences on a blank page, then check them against the lesson.", dayOffset: 2, minutes: 5 },
      { topicId: null, kind: "recall", title: "Recall all four topics", detail: "List what you remember about each one before you open your notes.", dayOffset: 6, minutes: 10 },
    ],
  };
}

const CARDS: [topicId: string, front: string, back: string, quote: string][] = [
  ["working-memory", "About how many new chunks can most people hold at once?", "About four.", "Most people can actively hold only about four chunks of new information at once."],
  ["working-memory", "What is a chunk?", "A group of items you treat as one unit.", "A chunk is a group of items that you treat as one unit."],
  ["encoding", "What has to come first for encoding to happen?", "Attention. What you don't attend to is rarely encoded.", "Attention comes first: what you do not attend to is rarely encoded."],
  ["encoding", "Why does highlighting on its own usually not help much?", "It asks for very little thought, so the encoding is shallow.", "Highlighting feels productive, but on its own it usually leads to shallow encoding because it asks for very little thought."],
  ["spacing", "What does the forgetting curve show?", "You forget fastest soon after learning, and then the loss slows down.", "He found that forgetting is steepest soon after learning, and then slows down."],
  ["spacing", "What is the spacing effect?", "The same study time works better spread across days than packed into one session.", "This is the spacing effect: the same study time works better when it is spread across days than when it is packed into one session."],
  ["retrieval", "What is retrieval practice?", "Pulling information out of memory instead of putting it in again.", "Retrieval practice means pulling information out of memory instead of putting it in again."],
  ["retrieval", "What is the illusion of fluency?", "Mistaking the familiar feeling of rereading for real knowledge.", "Rereading makes text feel familiar, and students often mistake that familiarity for knowledge."],
];

export function sampleCards(set: StudySet): NewCard[] {
  const have = new Set(set.flashcards.map((c) => c.front));
  return CARDS.filter(([, front]) => !have.has(front)).map(([topicId, front, back, quote]) => ({
    topicId,
    front,
    back,
    source: locate(quote, set),
  }));
}

/** The questions the chat can answer without AI. The chat page offers them as buttons. */
const REPLIES: { question: string; text: string; quotes: string[] }[] = [
  {
    question: "Why does rereading feel like it works?",
    text: "Rereading makes the text feel familiar, and it's easy to mistake that for knowing it. Your lecture calls this the illusion of fluency. Testing yourself breaks it, because it shows what you can produce without help.",
    quotes: ["Rereading makes text feel familiar, and students often mistake that familiarity for knowledge."],
  },
  {
    question: "Is cramming ever useful?",
    text: "It can work for a test tomorrow morning. It does poorly for a test next month, because nothing refreshes the memories once they begin to fade.",
    quotes: ["Cramming can work for a test tomorrow morning."],
  },
  {
    question: "Which part of the brain stores memories?",
    text: "Your notes don't cover that. They explain how memory behaves and how to study, but not which parts of the brain are involved.",
    quotes: [],
  },
];

export function sampleReply(set: StudySet, question: string): Reply {
  const match = REPLIES.find((r) => letters(r.question) === letters(question));
  if (!match) throw needsCredentials();
  const sources = match.quotes.flatMap((q) => locate(q, set) ?? []);
  return { text: match.text, kind: sources.length ? "answer" : "not-in-notes", sources };
}
