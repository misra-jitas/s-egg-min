/**
 * oven-s — persistence config.
 *
 * Phase 02 (infra) writes the chosen backend here based on
 * BRIEF.md > Persistence. The default is "turso".
 *
 * This file MUST stay tiny — no env reads, no side effects. The
 * adapter implementations themselves read process.env.
 */

import type { Backend } from "./types";

export const config: { backend: Backend } = {
  backend: "turso",
};
