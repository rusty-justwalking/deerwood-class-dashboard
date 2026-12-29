import { fetchAllRows } from "@/lib/pagination";
import seed from "@/data/fall-2026.json";
import { toPublicScheduleData } from "@/lib/public-schedule";
import { createAdminClient, hasSupabaseConfig } from "@/lib/supabase";
import type { AcademicTerm, ScheduleClass, ScheduleData } from "@/lib/types";

type DbTerm = { id: string; name: string; slug: string; is_default: boolean; is_published: boolean; updated_at: string };
type DbClass = Record<string, unknown> & { id: string };

const mapTerm = (row: DbTerm): AcademicTerm => ({ id: row.id, name: row.name, slug: row.slug, isDefault: row.is_default, isPublished: row.is_published });
const mapClass = (row: DbClass): ScheduleClass => ({
  id: String(row.id), termId: String(row.term_id), sessionRaw: String(row.session_raw), sessionGroup: String(row.session_group),
  subject: String(row.subject), catalog: String(row.catalog), courseCode: String(row.course_code), title: String(row.title), classNumber: String(row.class_number),
  enrollment: row.enrollment == null ? null : Number(row.enrollment), locationRaw: String(row.location_raw ?? ""), startDate: String(row.start_date), endDate: String(row.end_date),
  roomRaw: String(row.room_raw ?? ""), roomDisplay: String(row.room_display), startTimeRaw: String(row.start_time_raw), endTimeRaw: String(row.end_time_raw),
  startMinutes: Number(row.start_minutes), endMinutes: Number(row.end_minutes), startTimeDisplay: String(row.start_time_display), endTimeDisplay: String(row.end_time_display),
  meetingPatternRaw: String(row.meeting_pattern_raw), weekdays: row.weekdays as ScheduleClass["weekdays"], instructorFirst: String(row.instructor_first ?? ""),
  instructorLast: String(row.instructor_last ?? ""), instructorDisplay: String(row.instructor_display), sourceRow: Number(row.source_row),
});

export async function getScheduleData(): Promise<ScheduleData> {
  if (process.env.LOCAL_SPRING_PREVIEW === "true" && !process.env.VERCEL && process.env.NODE_ENV !== "production") {
    const { localSpringPreview } = await import("@/lib/local-preview");
    return localSpringPreview();
  }
  if (!hasSupabaseConfig()) return toPublicScheduleData(seed as ScheduleData);
  try {
    const supabase = createAdminClient();
    const { data: termRows, error: termError } = await supabase.from("academic_terms").select("id,name,slug,is_default,is_published,updated_at").eq("is_published", true).order("id");
    if (termError || !termRows?.length) throw new Error("No published terms available");
    const ids = termRows.map((term) => term.id);
    const classRows = await fetchAllRows<DbClass>(async (from, to) => await supabase.from("schedule_classes").select("*", { count: "exact" }).in("term_id", ids).order("id").range(from, to));
    const { data: currentTerms, error: versionError } = await supabase.from("academic_terms").select("id,updated_at").eq("is_published", true).order("id");
    if (versionError || JSON.stringify(currentTerms) !== JSON.stringify(termRows.map(({ id, updated_at }) => ({ id, updated_at })))) throw new Error("Published schedules changed while loading");
    return toPublicScheduleData({ terms: (termRows as DbTerm[]).map(mapTerm), classes: classRows.map(mapClass) });
  } catch {
    // With a configured database, a historical bundled semester must never
    // reappear after the current semester has replaced it.
    throw new Error("The current schedule is temporarily unavailable. Please try again later.");
  }
}
