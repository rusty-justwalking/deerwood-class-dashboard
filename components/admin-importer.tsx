"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, LoaderCircle, UploadCloud } from "lucide-react";
import { summarizeSchedule } from "@/lib/import-validation";
import { parseWorkbook } from "@/lib/workbook";
import type { ImportWarning, ScheduleClass } from "@/lib/types";

type Preview = { fileName: string; sheetName: string; rowCount: number; classes: ScheduleClass[]; warnings: ImportWarning[] };

export function AdminImporter() {
  const [termName, setTermName] = useState("Spring 2027");
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [confirmPublication, setConfirmPublication] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const slug = termName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  async function chooseFile(file?: File) {
    if (!file) return;
    setError(""); setSuccess(""); setConfirmPublication(false); setSourceFile(null);
    try {
      const parsed = parseWorkbook(await file.arrayBuffer(), slug || "new-term");
      setPreview({ fileName: file.name, ...parsed }); setSourceFile(file);
    } catch (caught) { setPreview(null); setError(caught instanceof Error ? caught.message : "Could not parse this workbook."); }
  }

  async function importSchedule() {
    if (!preview || !sourceFile || !termName.trim() || !confirmPublication) return;
    setSaving(true); setError("");
    try {
      const body = new FormData(); body.set("termName", termName); body.set("file", sourceFile); body.set("confirm", "true");
      setConfirmPublication(false);
      const response = await fetch("/api/admin/import", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Import failed.");
      setSuccess(`${result.classCount} schedule records activated. ${termName} is now the current default term.`);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Import failed."); }
    finally { setSaving(false); }
  }

  const summary = preview ? summarizeSchedule(preview.classes) : null;

  return <div className="import-workflow">
    <div className="workflow-steps"><span className="active">1 <b>Term & file</b></span><span className={preview ? "active" : ""}>2 <b>Review</b></span><span className={success ? "active" : ""}>3 <b>Replace & activate</b></span></div>
    <section className="import-card"><h2>1. Select an academic term</h2><p>Review the complete workbook before approving replacement. The current schedule stays available until activation succeeds.</p><label className="term-input"><span>Term name</span><input value={termName} disabled={saving} onChange={(event) => { setTermName(event.target.value); setPreview(null); setSourceFile(null); setConfirmPublication(false); setSuccess(""); }} placeholder="Spring 2027" /></label>
      <label className="upload-zone"><input type="file" disabled={saving} accept=".xlsx,.xls" onChange={(event) => chooseFile(event.target.files?.[0])} /><UploadCloud size={34} /><strong>Choose an FSCJ schedule workbook</strong><span>Excel .xlsx or .xls · First worksheet is parsed</span></label>
    </section>
    {error && <div className="status-message error"><AlertTriangle size={18} />{error}</div>}
    {success && <div className="status-message success"><CheckCircle2 size={18} />{success}</div>}
    {preview && <section className="import-card"><div className="preview-heading"><div><span className="eyebrow dark">Ready to review</span><h2>{preview.fileName}</h2></div><FileSpreadsheet size={30} /></div><div className="import-stats"><div><strong>{preview.rowCount}</strong><span>schedule rows</span></div><div><strong>{new Set(preview.classes.map((item) => item.courseCode)).size}</strong><span>courses</span></div><div className={preview.warnings.length ? "warning" : ""}><strong>{preview.warnings.length}</strong><span>warnings</span></div></div>
      {preview.warnings.length > 0 && <div className="warning-list"><h3>Items to review</h3>{preview.warnings.map((warning, index) => <div key={`${warning.row}-${warning.code}-${index}`}><AlertTriangle size={14} /><span><b>Row {warning.row}</b> · {warning.message}</span></div>)}</div>}
      {summary && <div className="preview-table"><table><caption>Campus totals · {summary.distinctClasses} distinct class numbers · {summary.online} online records excluded publicly · {summary.tbaRooms} TBA rooms</caption><thead><tr><th>Campus</th><th>Schedule records</th><th>Distinct classes</th></tr></thead><tbody>{summary.campuses.map((campus) => <tr key={campus.slug}><td>{campus.label}</td><td>{campus.records}</td><td>{campus.distinctClasses}</td></tr>)}</tbody></table></div>}
      <h3>Representative records</h3><div className="preview-table"><table><thead><tr><th>Time</th><th>Days</th><th>Course</th><th>Instructor</th><th>Room</th><th>Session</th></tr></thead><tbody>{preview.classes.slice(0, 8).map((item) => <tr key={item.id}><td>{item.startTimeDisplay}</td><td>{item.meetingPatternRaw}</td><td><b>{item.courseCode}</b><br />{item.title}</td><td>{item.instructorDisplay}</td><td>{item.roomDisplay}</td><td>{item.sessionRaw}</td></tr>)}</tbody></table></div>
      <div className="publish-row"><div><strong>Replace current schedule</strong><label><input type="checkbox" checked={confirmPublication} disabled={saving} onChange={(event) => setConfirmPublication(event.target.checked)} /> I approve replacing the current schedule and activating {termName}.</label><span>Previous meeting records will be replaced. Import history is retained.</span></div><button onClick={importSchedule} disabled={saving || !confirmPublication}>{saving ? <><LoaderCircle className="spin" size={17} /> Activating…</> : "Replace & activate schedule"}</button></div>
    </section>}
  </div>;
}
