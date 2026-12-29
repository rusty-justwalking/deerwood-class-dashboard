import { readFile } from "node:fs/promises";
import path from "node:path";
import seed from "@/data/fall-2026.json";
import { parseWorkbook } from "@/lib/workbook";
import { toPublicScheduleData } from "@/lib/public-schedule";
import type { ScheduleData } from "@/lib/types";
// An explicit local-only view. Nothing is imported, published, or written to disk.
export async function localSpringPreview(): Promise<ScheduleData> {
  const bytes = await readFile(path.join(process.cwd(), "data/FSCJ_Spring_2027_Class_Schedule.xlsx"));
  const parsed = parseWorkbook(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, "spring-2027");
  return toPublicScheduleData({
    terms: [...seed.terms, { id: "spring-2027", name: "Spring 2027 (local preview)", slug: "spring-2027", isDefault: false, isPublished: false }],
    classes: [...seed.classes, ...parsed.classes],
  } as ScheduleData);
}
