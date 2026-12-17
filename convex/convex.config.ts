import { defineApp } from "convex/server";
import { v } from "convex/values";

// Hubtel vars are optional: without CLIENT_ID/SECRET, messages.ts runs in
// mock mode and records MOCK instead of sending SMS. Declaring them here
// gives typed access via `env` from `./_generated/server` (Convex 1.51).
// Set actual values per deployment, e.g. `npx convex env set HUBTEL_CLIENT_ID <id>`.
const app = defineApp({
  env: {
    HUBTEL_CLIENT_ID: v.optional(v.string()),
    HUBTEL_CLIENT_SECRET: v.optional(v.string()),
    HUBTEL_SENDER_ID: v.optional(v.string()),
    HUBTEL_API_URL: v.optional(v.string()),
    HUBTEL_SEND_URL: v.optional(v.string()),
  },
});

export default app;
