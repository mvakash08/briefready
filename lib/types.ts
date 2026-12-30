export const TOPICS = ["goal", "pages", "features", "content", "design", "deadline", "budget", "responsibility", "acceptance", "constraint"] as const;
export type Topic = (typeof TOPICS)[number];
export const PROJECT_TYPES = ["website", "store", "app", "design", "other"] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];
export type Status = "confirmed" | "unclear" | "missing";
export type Role = "client" | "builder";

export interface Message { id: string; role: Role; text: string; /** 0 is the first request, 1 and up are later replies */ round: number }
export interface Quote { messageId: string; start: number; end: number; text: string }
export interface Point {
  id: string;
  topic: Topic;
  text: string;
  status: Status;
  quote?: Quote;
  /** The client's words agreeing to something the builder suggested */
  agreement?: Quote;
  reason?: string;
  kind?: "style" | "date" | "suggestion" | "check" | "shortened" | "rejected";
  /** Set when a person, not the review, decided the status or wording */
  byUser?: boolean;
  /** Date the client accepted this point through a confirmation link */
  accepted?: string;
}
export const CHANGE_KINDS = ["new", "changed", "conflict", "removed"] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];
/** Something a later message says that differs from the brief. The user decides. */
export interface Change {
  id: string; kind: ChangeKind; pointId?: string;
  before?: Point; after?: Point; quote?: Quote; note?: string;
  at: string; round: number; state: "open" | "accepted" | "refused"; decidedAt?: string;
}
export interface HistoryEntry { at: string; text: string }
export interface Question { id: string; pointIds: string[]; text: string; priority: 1 | 2 | 3 }
export type Engine = "claude" | "gemini" | "rules";
export interface ReviewResult { projectType: ProjectType; points: Point[]; engine: Engine; notice?: string; rejectedQuotes: number }

export const TOPIC_LABEL: Record<Topic, string> = {
  goal: "Goal", pages: "Pages", features: "Features", content: "Content", design: "Look and feel",
  deadline: "Deadline", budget: "Budget", responsibility: "Responsibilities", acceptance: "Definition of done", constraint: "Limits and exclusions",
};
export const TYPE_LABEL: Record<ProjectType, string> = { website: "Website", store: "Online store", app: "App or web app", design: "Design only", other: "Other project" };
export const MAX_CHARS = 16000;
