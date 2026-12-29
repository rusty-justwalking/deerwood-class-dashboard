import { CAMPUSES } from "@/lib/campus";
import { isOnCampusClass } from "@/lib/public-schedule";
import type { ScheduleClass } from "@/lib/types";

export function validateSchedule(classes: ScheduleClass[]) {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const item of classes) {
    const row = `Row ${item.sourceRow}`;
    if (!item.subject || !item.catalog || !item.title || !item.classNumber || !item.sessionRaw) errors.push(`${row}: missing course, class number, or session.`);
    if (!CAMPUSES.some((c) => c.location === item.locationRaw.toUpperCase()) && item.locationRaw.toUpperCase() !== "ONLINE") errors.push(`${row}: missing or unsupported campus location.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(item.endDate) || item.endDate < item.startDate) errors.push(`${row}: invalid date range.`);
    if (isOnCampusClass(item) && (!item.weekdays.length || item.startMinutes < 0 || item.endMinutes <= item.startMinutes)) errors.push(`${row}: invalid meeting days or time range.`);
    if (item.enrollment !== null && (!Number.isInteger(item.enrollment) || item.enrollment < 0)) errors.push(`${row}: invalid enrollment.`);
    // Source position is not part of an exact schedule record. Instructors are.
    const signature = JSON.stringify([item.sessionRaw, item.subject, item.catalog, item.title, item.classNumber, item.enrollment, item.locationRaw, item.startDate, item.endDate, item.roomRaw, item.startTimeRaw, item.endTimeRaw, item.meetingPatternRaw, item.instructorFirst, item.instructorLast]);
    if (seen.has(signature)) errors.push(`${row}: exact duplicate schedule record.`);
    seen.add(signature);
  }
  return errors;
}
export function summarizeSchedule(classes: ScheduleClass[]) {
  return {
    records: classes.length,
    distinctClasses: new Set(classes.map((c) => c.classNumber)).size,
    online: classes.filter((c) => !isOnCampusClass(c)).length,
    tbaRooms: classes.filter((c) => c.roomDisplay === "TBA").length,
    missingInstructors: classes.filter((c) => !c.instructorFirst && !c.instructorLast).length,
    campuses: CAMPUSES.map((campus) => {
      const rows = classes.filter((c) => c.locationRaw.toUpperCase() === campus.location);
      return { ...campus, records: rows.length, distinctClasses: new Set(rows.map((c) => c.classNumber)).size };
    }),
  };
}
