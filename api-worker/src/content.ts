// The fixed lists from backend/internal/content.

export const TOPICS: { slug: string; name: string }[] = [
  { slug: "business", name: "Business" },
  { slug: "psychology", name: "Psychology" },
  { slug: "mental-strength", name: "Mental Strength & Resilience" },
  { slug: "health", name: "Health & Wellness" },
  { slug: "emotional-intelligence", name: "Emotional Intelligence" },
  { slug: "personal-development", name: "Personal Development" },
  { slug: "productivity", name: "Productivity & Career" },
  { slug: "money", name: "Money" },
  { slug: "relationships", name: "Relationships" },
  { slug: "dating-marriage", name: "Dating & Marriage" },
  { slug: "mindfulness", name: "Mindfulness & Philosophy" },
  { slug: "faith-wisdom", name: "Faith & Wisdom" },
  { slug: "leadership", name: "Leadership" },
  { slug: "parenting", name: "Parenting & Family" },
  { slug: "communication", name: "Communication & Influence" },
  { slug: "creativity", name: "Creativity" },
  { slug: "learning", name: "Learning & Thinking" },
  { slug: "lives-history", name: "Lives & History" },
  { slug: "entrepreneurship", name: "Entrepreneurship" },
  { slug: "heartbreak-healing", name: "Heartbreak & Healing" },
  { slug: "grief-loss", name: "Grief & Loss" },
  { slug: "study-smarter", name: "Study Smarter" },
  { slug: "skills-mastery", name: "Skills & Mastery" },
  { slug: "etiquette", name: "Etiquette & Manners" },
  { slug: "mental-health", name: "Mental Health" },
  { slug: "ai-skills", name: "AI & Future Skills" },
  { slug: "science", name: "Science & Nature" },
  { slug: "crime-society", name: "Crime & Society" },
  { slug: "universe", name: "Wonders of the Universe" },
  { slug: "life-guides", name: "Life Guides" },
];

const topicSet = new Set(TOPICS.map((t) => t.slug));
export const isTopic = (s: string) => topicSet.has(s);
export const topicName = (s: string) => TOPICS.find((t) => t.slug === s)?.name ?? s;

export const KINDS = ["book", "textbook", "article", "guide", "study", "talk", "podcast", "video"];

/** Allowed licence codes, and whether verbatim quotes are allowed. */
export const LICENCES: Record<string, boolean> = {
  "public-domain": true,
  "us-gov-public-domain": true,
  "cc-by-4.0": true,
  "cc-by-3.0": true,
  "cc-by-sa-4.0": true,
  "cc0-1.0": true,
  "ogl-3.0": true,
  "original-summary": false,
};

export const SUPPORT_TOPICS = new Set(["heartbreak-healing", "grief-loss"]);
export const SUPPORT_NOTE =
  "If you're finding things hard, you don't have to go through it alone. Talk to someone you trust, or reach out to a counsellor, your doctor or a local support line.";
export const HEALTH_DISCLAIMER =
  "This is general information, not medical advice. Talk to a qualified health professional about your own situation.";

export const MEMBERS_SOURCE = "reborn-members";

export const VOICES = [
  { id: "af_heart", name: "Heart" },
  { id: "af_bella", name: "Bella" },
  { id: "bf_emma", name: "Emma" },
  { id: "am_michael", name: "Michael" },
  { id: "bm_george", name: "George" },
  { id: "af_sarah", name: "Sarah" },
  { id: "af_alloy", name: "Alloy" },
  { id: "af_nova", name: "Nova" },
  { id: "am_adam", name: "Adam" },
  { id: "am_echo", name: "Echo" },
  { id: "am_eric", name: "Eric" },
  { id: "am_liam", name: "Liam" },
];
export const voiceName = (id: string) => VOICES.find((v) => v.id === id)?.name ?? "";

export const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;
