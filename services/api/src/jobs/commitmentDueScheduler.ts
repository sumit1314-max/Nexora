import { db } from "../config/firebase.js";
import { logger } from "../config/logger.js";
import { sendNotification } from "../modules/notifications.js";

const DUE_SOON_WINDOW_MS = 24 * 60 * 60 * 1000; // notify once a commitment is within 24h of its dueAt (or overdue)

/**
 * Commitment-due reminders (Beta gap closed). Runs periodically (see
 * startCommitmentDueScheduler) and notifies once per commitment — guarded by
 * `dueNotifiedAt` so re-running the scan never double-sends.
 */
export async function checkCommitmentsDue(now: Date = new Date()): Promise<number> {
  const snap = await db.collection("commitments").where("status", "==", "open").get();
  let notified = 0;

  for (const doc of snap.docs) {
    const c = doc.data();
    if (c.dueNotifiedAt || !c.dueAt) continue;

    const dueAt = new Date(c.dueAt);
    if (Number.isNaN(dueAt.getTime())) continue;
    if (dueAt.getTime() - now.getTime() > DUE_SOON_WINDOW_MS) continue; // not due soon yet

    const overdue = dueAt.getTime() < now.getTime();
    try {
      await sendNotification({
        userId: c.userId,
        type: "commitment_due",
        title: overdue ? "Commitment overdue" : "Commitment due soon",
        body: c.text,
        data: { commitmentId: doc.id, dueAt: c.dueAt },
      });
      await doc.ref.update({ dueNotifiedAt: now.toISOString() });
      notified++;
    } catch (e) {
      logger.error({ err: e, commitmentId: doc.id }, "commitment-due notification failed");
    }
  }
  return notified;
}

/** Starts the in-process interval. MVP scheduler — no external cron infra yet. */
export function startCommitmentDueScheduler(intervalMs = 15 * 60 * 1000) {
  const timer = setInterval(() => {
    checkCommitmentsDue().catch((e) => logger.error({ err: e }, "commitment-due scan failed"));
  }, intervalMs);
  // Don't let this interval keep the process alive during graceful shutdown.
  timer.unref?.();
  return timer;
}
