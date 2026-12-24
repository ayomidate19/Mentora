export type Mode = "live" | "sample";

export interface Topic {
  id: string;
  name: string;
  explanation: string[];
  example: string;
  keyPoints: string[];
  /** Verbatim line from the notes. Null when the model's quote could not be found in the source. */
  sourceQuote: string | null;
}

export interface Lesson {
  title: string;
  summary: string;
  topics: Topic[];
}

export interface QuizOption {
  text: string;
  /** Why this option is right, or which misunderstanding it reflects. */
  feedback: string;
}

export interface Question {
  id: string;
  topicId: string;
  prompt: string;
  options: QuizOption[];
  correctIndex: number;
}

export interface TopicScore {
  topicId: string;
  correct: number;
  total: number;
}

export interface Attempt {
  answers: Record<string, number>;
  correct: number;
  total: number;
  topicScores: TopicScore[];
  submittedAt: string;
  /** Set once the follow-up lessons and plan have been regenerated from this attempt. */
  adaptedAt: string | null;
}

export interface Quiz {
  id: string;
  kind: "baseline" | "practice";
  createdAt: string;
  questions: Question[];
  attempt: Attempt | null;
}

export interface FollowUp {
  id: string;
  topicId: string;
  quizId: string;
  createdAt: string;
  title: string;
  misconception: string;
  explanation: string[];
  example: string;
  remember: string;
  read: boolean;
}

export type StepKind = "read" | "practice" | "recall" | "cards";

export interface PlanStep {
  id: string;
  topicId: string | null;
  kind: StepKind;
  title: string;
  detail: string;
  dayOffset: number;
  minutes: number;
  done: boolean;
}

export interface Plan {
  version: number;
  updatedAt: string;
  headline: string;
  changeNote: string;
  steps: PlanStep[];
}

/** Where a passage sits in the uploaded notes. Worked out in code, never by the model. */
export interface Source {
  quote: string;
  page: number | null;
  section: string | null;
}

export type CardRating = "got" | "again";

export interface Flashcard {
  id: string;
  topicId: string;
  front: string;
  back: string;
  source: Source | null;
  rating: CardRating | null;
  ratedAt: string | null;
}

export interface ChatMessage {
  id: string;
  role: "student" | "mentora";
  text: string;
  at: string;
  /** How the student sent it. Only the text is kept, never audio. */
  via?: "text" | "voice";
  /** Set on replies. "not-in-notes" means the notes don't answer the question. */
  kind?: "answer" | "not-in-notes" | "chat";
  sources?: Source[];
}

export interface StudySet {
  id: string;
  learnerId: string;
  revision: number;
  mode: Mode;
  fileName: string;
  createdAt: string;
  updatedAt: string;
  sourceText: string;
  /** Where each PDF page starts in sourceText. Null for TXT files and older uploads. */
  pageStarts: number[] | null;
  lesson: Lesson;
  lessonRead: boolean;
  quizzes: Quiz[];
  mastery: Record<string, number>;
  followUps: FollowUp[];
  plan: Plan;
  flashcards: Flashcard[];
  chat: ChatMessage[];
}

// ---------- Learner profile: things that span lessons ----------

export interface StudySession {
  id: string;
  goal: string;
  setTitle: string | null;
  plannedMinutes: number;
  minutes: number;
  /** False when the student ended the timer early. */
  completed: boolean;
  endedAt: string;
}

export interface ActiveSession {
  id: string;
  goal: string;
  setId: string | null;
  setTitle: string | null;
  plannedMinutes: number;
  /** Time banked before the current run. */
  elapsedMs: number;
  /** Null while paused. */
  runningSince: string | null;
}

export interface Reminder {
  id: string;
  setId: string;
  setTitle: string;
  topicId: string;
  topicName: string;
  dueAt: string;
  createdAt: string;
}

export interface Profile {
  learnerId: string;
  revision: number;
  active: ActiveSession | null;
  sessions: StudySession[];
  reminders: Reminder[];
}

export interface PublicProfile {
  /** The remaining time is sent instead of a start time, so a wrong device clock can't skew it. */
  active: (Omit<ActiveSession, "elapsedMs" | "runningSince"> & { remainingMs: number; running: boolean }) | null;
  sessions: StudySession[];
  reminders: Reminder[];
}

/** What the browser sees. Answers stay on the server until the quiz is graded. */
export interface PublicQuestion {
  id: string;
  topicId: string;
  prompt: string;
  options: { text: string; feedback?: string }[];
  correctIndex?: number;
}

export type PublicQuiz = Omit<Quiz, "questions"> & { questions: PublicQuestion[] };

export type PublicStudySet = Omit<
  StudySet,
  "sourceText" | "pageStarts" | "learnerId" | "revision" | "quizzes"
> & { quizzes: PublicQuiz[] };

export interface SetSummary {
  id: string;
  title: string;
  fileName: string;
  mode: Mode;
  updatedAt: string;
  topicCount: number;
  averageMastery: number | null;
  topics: { id: string; name: string }[];
  weakTopics: string[];
  progress: number;
  next: { label: string; detail: string; href: string };
  activity: string[];
}

/** "temporary" means files that the host can delete at any time. */
export type StorageKind = "supabase" | "local" | "temporary";

export interface Overview {
  aiMode: Mode;
  storage: StorageKind;
  sets: SetSummary[];
  /** Null when sessions and reminders can't be loaded. Lessons keep working without them. */
  profile: PublicProfile | null;
  profileError: string | null;
}

export interface TopicToReview {
  setId: string;
  setTitle: string;
  topicId: string;
  name: string;
  mastery: number | null;
  cardsToReview: number;
}

export interface Activity {
  at: string;
  type: "upload" | "quiz" | "cards" | "chat" | "session";
  text: string;
  href: string;
}

export interface Progress {
  quizzes: { id: string; setTitle: string; at: string; correct: number; total: number }[];
  topics: TopicToReview[];
  activity: Activity[];
}
