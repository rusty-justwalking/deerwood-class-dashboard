"use client";

export default function ScheduleError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="empty-state"><h1>FSCJ Class Dashboard</h1><h2>Schedule temporarily unavailable</h2><p>The current schedule could not be loaded. Please try again shortly.</p><button onClick={reset}>Try again</button></main>;
}
