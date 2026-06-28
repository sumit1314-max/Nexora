import { describe, it, expect, vi, beforeEach } from "vitest";
import { db } from "../config/firebase.js";
import * as notifications from "../modules/notifications.js";
import { checkCommitmentsDue } from "./commitmentDueScheduler.js";

vi.mock("../modules/notifications.js", () => ({ sendNotification: vi.fn() }));

function fakeSnapshot(docs: Array<{ id: string; data: Record<string, unknown> }>) {
  return {
    docs: docs.map((d) => ({
      id: d.id,
      data: () => d.data,
      ref: { update: vi.fn() },
    })),
  };
}

describe("checkCommitmentsDue", () => {
  beforeEach(() => {
    vi.mocked(notifications.sendNotification).mockReset().mockResolvedValue("notif-1");
  });

  it("notifies for an overdue open commitment with no prior notification", async () => {
    const snap = fakeSnapshot([
      { id: "c1", data: { userId: "u1", status: "open", text: "Send report", dueAt: "2020-01-01T00:00:00.000Z" } },
    ]);
    vi.mocked(db.collection).mockReturnValue({ where: () => ({ get: async () => snap }) } as any);

    const count = await checkCommitmentsDue(new Date("2026-01-01T00:00:00.000Z"));

    expect(count).toBe(1);
    expect(notifications.sendNotification).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "u1", type: "commitment_due", title: "Commitment overdue" })
    );
    expect(snap.docs[0].ref.update).toHaveBeenCalledWith(
      expect.objectContaining({ dueNotifiedAt: expect.any(String) })
    );
  });

  it("does not re-notify a commitment that was already notified", async () => {
    const snap = fakeSnapshot([
      {
        id: "c1",
        data: {
          userId: "u1", status: "open", text: "Send report",
          dueAt: "2020-01-01T00:00:00.000Z", dueNotifiedAt: "2020-01-02T00:00:00.000Z",
        },
      },
    ]);
    vi.mocked(db.collection).mockReturnValue({ where: () => ({ get: async () => snap }) } as any);

    const count = await checkCommitmentsDue(new Date("2026-01-01T00:00:00.000Z"));

    expect(count).toBe(0);
    expect(notifications.sendNotification).not.toHaveBeenCalled();
  });

  it("skips commitments that aren't due soon yet", async () => {
    const farFuture = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const snap = fakeSnapshot([
      { id: "c1", data: { userId: "u1", status: "open", text: "Send report", dueAt: farFuture } },
    ]);
    vi.mocked(db.collection).mockReturnValue({ where: () => ({ get: async () => snap }) } as any);

    const count = await checkCommitmentsDue();

    expect(count).toBe(0);
    expect(notifications.sendNotification).not.toHaveBeenCalled();
  });

  it("skips commitments with no dueAt", async () => {
    const snap = fakeSnapshot([{ id: "c1", data: { userId: "u1", status: "open", text: "Open-ended" } }]);
    vi.mocked(db.collection).mockReturnValue({ where: () => ({ get: async () => snap }) } as any);

    const count = await checkCommitmentsDue();

    expect(count).toBe(0);
  });

  it("notifies for a commitment due within the 24h window (not yet overdue)", async () => {
    const soon = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1h from now
    const snap = fakeSnapshot([
      { id: "c1", data: { userId: "u1", status: "open", text: "Send report", dueAt: soon } },
    ]);
    vi.mocked(db.collection).mockReturnValue({ where: () => ({ get: async () => snap }) } as any);

    const count = await checkCommitmentsDue();

    expect(count).toBe(1);
    expect(notifications.sendNotification).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Commitment due soon" })
    );
  });
});
