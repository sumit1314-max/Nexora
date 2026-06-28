// .env is loaded by the Node/tsx --env-file flag (see package.json scripts),
// not here — ESM import statements are hoisted and evaluate before any of
// this file's own top-level code, so calling dotenv from inside this file
// would run AFTER config/env.js already read (and rejected) process.env.
import { env } from "./config/env.js";
import "./config/firebase.js"; // initialize Admin SDK at boot (fails loudly if misconfigured)
import { logger } from "./config/logger.js";
import { createApp } from "./app.js";
import { startCommitmentDueScheduler } from "./jobs/commitmentDueScheduler.js";

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(`NEXORA API listening on :${env.PORT} (${env.NODE_ENV})`);
});

if (env.NODE_ENV !== "test") startCommitmentDueScheduler();

// graceful shutdown
for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => {
    logger.info(`${sig} received, shutting down`);
    server.close(() => process.exit(0));
  });
}
