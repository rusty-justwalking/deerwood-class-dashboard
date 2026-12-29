import type { ImportWarning, ScheduleClass } from "@/lib/types";
import type { SupabaseClient } from "@supabase/supabase-js";
export const dbClass = (item: ScheduleClass, termId: string, importId: string) => ({
  id: `${termId}-${item.classNumber}-${item.sourceRow}`, term_id: termId, import_id: importId, session_raw: item.sessionRaw, session_group: item.sessionGroup,
  subject: item.subject, catalog: item.catalog, course_code: item.courseCode, title: item.title, class_number: item.classNumber, enrollment: item.enrollment,
  location_raw: item.locationRaw, start_date: item.startDate, end_date: item.endDate, room_raw: item.roomRaw, room_display: item.roomDisplay,
  start_time_raw: item.startTimeRaw, end_time_raw: item.endTimeRaw, start_minutes: item.startMinutes, end_minutes: item.endMinutes,
  start_time_display: item.startTimeDisplay, end_time_display: item.endTimeDisplay, meeting_pattern_raw: item.meetingPatternRaw, weekdays: item.weekdays,
  instructor_first: item.instructorFirst, instructor_last: item.instructorLast, instructor_display: item.instructorDisplay, source_row: item.sourceRow,
});

export async function replaceSchedule(client: SupabaseClient, input: { termName: string; slug: string; fileName: string; sheetName: string; classes: ScheduleClass[]; warnings: ImportWarning[] }) {
  const { data, error } = await client.rpc("replace_schedule", {
    p_name: input.termName, p_slug: input.slug, p_filename: input.fileName, p_sheet: input.sheetName,
    p_classes: input.classes.map((item) => dbClass(item, "", "")),
    p_warnings: input.warnings, p_approved: true,
  });
  if (error) throw new Error("Schedule replacement failed. Review import status before retrying.");
  if (!data?.termId || !data?.importId || data.active !== true) throw new Error("Import did not return a receipt. Review import status before retrying.");
  return data as { termId: string; importId: string; active: true; recordCount: number };
}