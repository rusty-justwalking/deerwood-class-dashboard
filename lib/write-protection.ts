// Development defaults to database-free operation. Production writes remain separately opt-in.
export function assertScheduleWritesAllowed() {
  if (process.env.SCHEDULE_WRITES_ENABLED !== "true") throw new Error("Schedule writes are disabled for this environment.");
  const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://invalid");
  const isProductionDatabase = url.hostname === "mwjppmmhsddaixqkoyxc.supabase.co";
  if (process.env.VERCEL_ENV !== "production" && isProductionDatabase) throw new Error("Development and Preview cannot write to the production database.");
}
