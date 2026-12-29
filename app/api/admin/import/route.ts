import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase";
import { parseWorkbook } from "@/lib/workbook";
import { replaceSchedule } from "@/lib/schedule-write";
import { assertScheduleWritesAllowed } from "@/lib/write-protection";

export async function POST(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try { assertScheduleWritesAllowed(); } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 403 });
  }
  try {
    const body = await request.formData();
    if (body.get("confirm") !== "true") return NextResponse.json({ error: "Approve replacement and activation of the current schedule." }, { status: 400 });
    const termName = String(body.get("termName") ?? "").trim();
    const slug = termName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const file = body.get("file");
    if (!termName || termName.length > 100 || !slug || !(file instanceof File) || file.size > 4_000_000 || !/\.xlsx?$/i.test(file.name)) {
      return NextResponse.json({ error: "A term name and Excel workbook under 4 MB are required." }, { status: 400 });
    }
    let parsed;
    try { parsed = parseWorkbook(await file.arrayBuffer(), slug); } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Workbook validation failed." }, { status: 400 });
    }
    const receipt = await replaceSchedule(createAdminClient(), { termName, slug, fileName: file.name, ...parsed });
    return NextResponse.json({ ok: true, ...receipt, classCount: parsed.classes.length, warningCount: parsed.warnings.length });
  } catch {
    return NextResponse.json({ error: "Import failed. Review import status before retrying." }, { status: 500 });
  }
}
