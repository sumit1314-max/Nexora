import { z } from "zod";

/**
 * Centralized env loading + validation.
 * Fails LOUDLY at startup if required vars are missing (per execution prompt
 * engineering standards / blueprint security posture) — no silent defaults
 * for anything security-sensitive.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4001),

  FIREBASE_PROJECT_ID: z.string().min(1, "FIREBASE_PROJECT_ID is required"),
  FIREBASE_DATABASE_URL: z.string().url().optional(),
  FIREBASE_STORAGE_BUCKET: z.string().optional(),
  // Either GOOGLE_APPLICATION_CREDENTIALS (path) must be set, or running in an
  // environment with application-default credentials. We don't hard-require the
  // path so emulator/ADC setups work, but we warn if absent (see firebase.ts).
  GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),

  AI_ORCHESTRATOR_URL: z.string().url().default("http://localhost:8000"),
  CORS_ORIGINS: z.string().default("http://localhost:3000"),
  LOG_LEVEL: z.string().default("info"),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),

  // Storage backend: 'local' (disk) for MVP, 'firebase' later (deviation D9)
  STORAGE_BACKEND: z.enum(["local", "firebase"]).default("local"),
  LOCAL_STORAGE_DIR: z.string().default("./.data/audio"),

  // Push notifications: FCM deferred for now (deviation D3) — false = in-app only
  FCM_ENABLED: z
    .string()
    .default("false")
    .transform((v) => v === "true"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error(
    "❌ Invalid environment configuration:\n" +
      JSON.stringify(parsed.error.flatten().fieldErrors, null, 2)
  );
  process.exit(1);
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGINS.split(",").map((s) => s.trim()),
  isProd: parsed.data.NODE_ENV === "production",
};
