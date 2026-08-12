import path from "node:path";
import { config } from "dotenv";

config({ path: path.resolve(import.meta.dirname, "../../../.env") });

const { createCronWorker, scheduleEligibilityCron } = await import("./cron/schedule.js");
const { createDispatchWorker } = await import("./queue/dispatch-worker.js");

await scheduleEligibilityCron();
const cronWorker = createCronWorker();
const dispatchWorker = createDispatchWorker();

cronWorker.on("completed", (job, result) => {
  console.log(`[cron] elegibilidade executada (job ${job.id}):`, result);
});
cronWorker.on("failed", (job, err) => {
  console.error(`[cron] falha ao executar elegibilidade (job ${job?.id}):`, err);
});

dispatchWorker.on("completed", (job) => {
  console.log(`[dispatch] mensagem processada (job ${job.id}, atendimento ${job.data.attendanceId})`);
});
dispatchWorker.on("failed", (job, err) => {
  console.error(`[dispatch] falha ao processar job ${job?.id}:`, err);
});

console.log("apps/worker: cron de elegibilidade agendado e worker de disparo em execução.");
