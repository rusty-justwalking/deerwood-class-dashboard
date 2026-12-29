import type { ScheduleClass } from "@/lib/types";

export const CAMPUSES = [
  { slug: "deerwood", location: "DEERWOOD", label: "Deerwood" },
  { slug: "cecil", location: "CECIL", label: "Cecil" },
  { slug: "downtown", location: "DOWNTOWN", label: "Downtown" },
  { slug: "kent", location: "KENT", label: "Kent" },
  { slug: "nassau", location: "NASSAU", label: "Nassau" },
  { slug: "north", location: "NORTH", label: "North" },
  { slug: "south", location: "SOUTH", label: "South" },
] as const;
export type Campus = (typeof CAMPUSES)[number]["slug"] | "all";
export const CAMPUS_STORAGE_KEY = "deerwood-dashboard-campus";
export function isCampus(value: string | null): value is Campus {
  return value === "all" || CAMPUSES.some((campus) => campus.slug === value);
}
export function resolveCampus(query: string, saved: string | null): Campus {
  const requested = new URLSearchParams(query).get("campus");
  return isCampus(requested) ? requested : isCampus(saved) ? saved : "deerwood";
}
export function campusLabel(value: string) {
  return value === "all" ? "All Campuses" : CAMPUSES.find((c) => c.slug === value || c.location === value.trim().toUpperCase())?.label ?? value;
}
export function atCampus(item: ScheduleClass, campus: Campus) {
  return campus === "all" || item.locationRaw.trim().toUpperCase() === CAMPUSES.find((c) => c.slug === campus)?.location;
}
export function roomKey(item: ScheduleClass) { return `${item.locationRaw.trim().toUpperCase()}|${item.roomRaw}`; }
export function roomLabel(item: ScheduleClass) { return `${campusLabel(item.locationRaw)} · ${item.roomDisplay}`; }
