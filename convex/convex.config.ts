import { defineApp } from "convex/server";
import { v } from "convex/values";

// Arkesel vars are optional: without ARKESEL_API_KEY, messages.ts runs in
// mock mode and records MOCK instead of sending SMS. Declaring them here
// gives typed access via `env` from `./_generated/server` (Convex 1.51).
// Set actual values per deployment, e.g. `npx convex env set ARKESEL_API_KEY <key>`.
// ARKESEL_SANDBOX=true sends through Arkesel's sandbox (no delivery, no billing).
const app = defineApp({
  env: {
    ARKESEL_API_KEY: v.optional(v.string()),
    ARKESEL_SENDER_ID: v.optional(v.string()),
    ARKESEL_SANDBOX: v.optional(v.string()),
  },
});

export default app;
