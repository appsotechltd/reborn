// Bindings and settings the API Worker runs with (see wrangler.jsonc).
export interface Env {
  DB: D1Database;
  /** Card embeddings for meaning search; optional so local dev works without it. */
  VECTORS?: VectorizeIndex;
  AI?: Ai;
  /** Cloudflare Email Sending. */
  EMAIL?: SendEmail;

  JWT_SECRET: string;
  WEB_BASE_URL: string;
  MEDIA_BASE_URL: string;
  CORS_ORIGINS: string;
  MAIL_FROM: string;
  MAIL_FROM_NAME?: string;
  EMBED_MODEL?: string;
  AI_MONTHLY_UNITS?: string;
  GIFT_COMMISSION_PERCENT?: string;
  STORE_FEE_PERCENT?: string;
}

export type Vars = { uid: string };
export type AppEnv = { Bindings: Env; Variables: Vars };
