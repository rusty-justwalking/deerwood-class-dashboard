import { campusLabel } from "@/lib/campus";
import type { ScheduleClass } from "@/lib/types";
const cell = (value: string | number | null) => `"${String(value ?? "").replaceAll('"', '""')}"`;
export function scheduleCsv(classes: ScheduleClass[]) {
  const headers = ["Campus", "Start", "End", "Days", "Course", "Title", "Class Number", "Instructor", "Room", "Facility", "Session", "Start Date", "End Date"];
  const rows = classes.map((item) => [campusLabel(item.locationRaw), item.startTimeDisplay, item.endTimeDisplay, item.meetingPatternRaw, item.courseCode, item.title, item.classNumber, item.instructorDisplay, item.roomDisplay, item.roomRaw, item.sessionRaw, item.startDate, item.endDate]);
  return [headers, ...rows].map((row) => row.map(cell).join(",")).join("\n");
}
