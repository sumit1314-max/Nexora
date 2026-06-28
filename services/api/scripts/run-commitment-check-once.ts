import { checkCommitmentsDue } from "../src/jobs/commitmentDueScheduler.js";

checkCommitmentsDue().then((count) => {
  console.log(`Notified ${count} commitment(s).`);
  process.exit(0);
});
