import type { ProjectType, Topic } from "./types";

/** What a brief needs before work starts. Written by hand, so "missing" never depends on a model. */
export interface Need { topic: Topic; label: string; question: string; priority: 1 | 2 | 3; types?: ProjectType[] }

export const NEEDS: Need[] = [
  { topic: "goal", label: "What the project is for", question: "What should this project do for you or your customers?", priority: 1 },
  { topic: "deadline", label: "A date to finish by", question: "What date do you need this finished by?", priority: 1 },
  { topic: "features", label: "What visitors or users can do", question: "What must people be able to do in the finished product?", priority: 1, types: ["website", "store", "app", "other"] },
  { topic: "pages", label: "Pages or screens", question: "Which pages or screens do you need?", priority: 1, types: ["website", "store", "design", "app"] },
  { topic: "content", label: "Who supplies text and images", question: "Who will supply the text, images and logo, and when will they be ready?", priority: 1 },
  { topic: "acceptance", label: "How finished work is accepted", question: "How will we agree the work is finished? For example, a list to test, or who gives final approval.", priority: 1 },
  { topic: "budget", label: "Budget", question: "What budget have you set aside for this?", priority: 2 },
  { topic: "responsibility", label: "Hosting, domain and upkeep", question: "Who will arrange the domain and hosting, and who looks after it once it is live?", priority: 2, types: ["website", "store", "app"] },
  { topic: "design", label: "Look and feel", question: "Can you share one or two examples of a look you like, and any brand colours or logo?", priority: 3 },
];
export const needsFor = (type: ProjectType) => NEEDS.filter((n) => !n.types || n.types.includes(type));
export const needOf = (topic: Topic) => NEEDS.find((n) => n.topic === topic);
