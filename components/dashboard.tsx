"use client";

import { useMemo, useState } from "react";
import { BookOpen, Building2, CalendarDays, ChevronDown, Download, GraduationCap, MapPin, Printer, Search, SlidersHorizontal, UserRound, X } from "lucide-react";
import { EMPTY_FILTERS, filterClasses, resetFilters } from "@/lib/filter";
import { WEEKDAYS, type Filters, type ScheduleClass, type ScheduleData } from "@/lib/types";

import { CAMPUSES, campusLabel, roomKey, roomLabel, atCampus, type Campus } from "@/lib/campus";
import { useCampus } from "@/lib/use-campus";
import { scheduleCsv } from "@/lib/export";

const FILTER_LABELS: Record<keyof Filters, string> = { search: "Text search", termId: "Academic term", session: "Session", day: "Day", startTime: "Start time", instructor: "Instructor", course: "Course", room: "Room" };
const unique = (items: string[]) => [...new Set(items.filter(Boolean))].sort((a, b) => a.localeCompare(b));
function exportCsv(classes: ScheduleClass[], termName: string) {
  const blob = new Blob([scheduleCsv(classes)], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `fscj-class-dashboard-${termName.toLowerCase().replaceAll(" ", "-")}-filtered.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function SelectFilter({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) {
  return <label className="select-wrap"><span>{label}</span><span className="select-control"><select value={value} onChange={(event) => onChange(event.target.value)}><option value="">All {label}</option>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><ChevronDown size={16} aria-hidden="true" /></span></label>;
}

function ClassCard({ item, onFilter }: { item: ScheduleClass; onFilter: (key: keyof Filters, value: string) => void }) {
  const [open, setOpen] = useState(false);
  return <article className="class-card">
    <button className="class-card-main" onClick={() => setOpen(!open)} aria-expanded={open}>
      <span className="time-block"><strong>{item.startTimeDisplay}</strong><span>to {item.endTimeDisplay}</span></span>
      <span className="course-block"><span className="course-code">{item.courseCode}</span><strong>{item.title}</strong><span className="class-number">Class #{item.classNumber} · {item.meetingPatternRaw} · {campusLabel(item.locationRaw)}</span></span>
      <span className="room-block"><MapPin size={18} aria-hidden="true" /><span><small>Room</small><strong>{item.roomDisplay}</strong></span></span>
      <span className="instructor-block"><UserRound size={18} aria-hidden="true" /><span><small>Instructor</small><strong>{item.instructorDisplay}</strong></span></span>
      <ChevronDown className={open ? "rotate" : ""} size={19} aria-hidden="true" />
    </button>
    {open && <div className="class-details">
      <div><span>Meeting days</span><strong>{item.weekdays.join(", ")}</strong></div>
      <div><span>Session</span><strong>{item.sessionGroup} ({item.sessionRaw})</strong></div>
      <div><span>Dates</span><strong>{item.startDate} – {item.endDate}</strong></div>
      <div><span>Enrollment</span><strong>{item.enrollment ?? "—"}</strong></div>
      <div className="detail-actions"><button onClick={() => onFilter("instructor", item.instructorDisplay)}>All by this instructor</button><button onClick={() => onFilter("room", roomKey(item))}>All in this room</button></div>
    </div>}
  </article>;
}

export function Dashboard({ data }: { data: ScheduleData }) {
  const [campus, selectCampus] = useCampus();
  const defaultTerm = data.terms.find((term) => term.isDefault)?.id ?? data.terms[0]?.id ?? "";
  const [filters, setFilters] = useState<Filters>({ ...EMPTY_FILTERS, termId: defaultTerm });
  const [showFilters, setShowFilters] = useState(false);
  const termClasses = useMemo(() => data.classes.filter((item) => (!filters.termId || item.termId === filters.termId) && atCampus(item, campus)), [data.classes, filters.termId, campus]);
  const results = useMemo(() => filterClasses(data.classes, filters, campus), [data.classes, filters, campus]);
  const term = data.terms.find((item) => item.id === filters.termId);
  const termName = filters.termId ? term?.name ?? "Selected term" : "All academic terms";
  const hasCampusData = termClasses.length > 0;
  const setFilter = (key: keyof Filters, value: string) => setFilters((current) => ({ ...current, [key]: value }));
  const dayCounts = Object.fromEntries(WEEKDAYS.map((day) => [day, termClasses.filter((item) => item.weekdays.includes(day)).length]));
  const startCounts = useMemo(() => {
    const counts = new Map<number, number>();
    termClasses.forEach((item) => counts.set(item.startMinutes, (counts.get(item.startMinutes) ?? 0) + 1));
    return [...counts].sort((a, b) => a[0] - b[0]);
  }, [termClasses]);
  const maxStart = Math.max(...startCounts.map(([, count]) => count), 1);
  const activeFilters = Object.entries(filters).filter(([key, value]) => key !== "termId" && value);
  const timeOptions = unique(termClasses.map((item) => `${item.startMinutes}|${item.startTimeDisplay}`)).sort((a, b) => Number(a.split("|")[0]) - Number(b.split("|")[0])).map((value) => ({ value: value.split("|")[0], label: value.split("|")[1] }));

  function filterLabel(key: string, value: string) {
    if (key === "startTime") return timeOptions.find((item) => item.value === value)?.label ?? value;
    const room = key === "room" ? termClasses.find((item) => roomKey(item) === value) : undefined;
    return room ? roomLabel(room) : value;
  }

  return <main>
    <header className="site-header">
      <a className="brand" href="#top"><span className="brand-mark"><GraduationCap size={25} /></span><span><strong>FSCJ</strong><small>Class Dashboard</small></span></a>
      <div className="term-chip"><CalendarDays size={16} /><span>{termName}</span></div>
      <a className="admin-link" href="/admin">Administrator</a>
    </header>

    <section className="hero" id="top">
      <div className="hero-copy"><span className="eyebrow">FSCJ</span><h1>Find the right class,<br /><em>right now.</em></h1><p>Search the published schedule by instructor, course, class number, or room.</p></div>
      <div className="hero-search"><Search size={23} aria-hidden="true" /><input aria-label="Search classes" value={filters.search} onChange={(event) => setFilter("search", event.target.value)} placeholder="Try “ENC 1101”, “McCormick”, or “F1605”" />{filters.search && <button aria-label="Clear search" onClick={() => setFilter("search", "")}><X size={18} /></button>}</div>
    </section>

    <div className="dashboard-shell">
      <label className="campus-selector"><span>Campus or center</span><select value={campus} onChange={(event) => { selectCampus(event.target.value as Campus); setFilters(resetFilters(filters)); }}>
        {CAMPUSES.map((item) => <option key={item.slug} value={item.slug}>{item.label}</option>)}<option value="all">All Campuses</option>
      </select></label>
      {hasCampusData && <><section className="weekly-overview" aria-labelledby="week-heading"><div className="section-heading"><div><span className="eyebrow dark">Weekly overview</span><h2 id="week-heading">Classes by day</h2></div><p>Choose a day to narrow the schedule</p></div>
        <div className="weekday-grid">{WEEKDAYS.map((day, index) => <button key={day} className={`day-card tone-${index + 1} ${filters.day === day ? "selected" : ""}`} onClick={() => setFilter("day", filters.day === day ? "" : day)} aria-pressed={filters.day === day}><span>{day.slice(0, 3)}</span><strong>{dayCounts[day]}</strong><small>schedule records</small></button>)}</div>
      </section>

      <section className="activity-panel" aria-labelledby="time-heading"><div className="section-heading"><div><span className="eyebrow dark">Daily rhythm</span><h2 id="time-heading">Classes by start time</h2></div><p>Tap a bar to filter</p></div><div className="time-chart">{startCounts.map(([minutes, count]) => { const label = termClasses.find((item) => item.startMinutes === minutes)?.startTimeDisplay ?? ""; return <button key={minutes} className={filters.startTime === String(minutes) ? "active" : ""} onClick={() => setFilter("startTime", filters.startTime === String(minutes) ? "" : String(minutes))} title={`${count} records start at ${label}`}><span className="bar-value">{count}</span><span className="bar" style={{ height: `${Math.max(10, count / maxStart * 90)}px` }} /><small>{label.replace(":00", "").replace(" ", "\n")}</small></button>; })}</div></section></>}

      <section className="results-section" aria-labelledby="results-heading">
        <div className="results-toolbar"><div><span className="eyebrow dark">Published schedule</span><h2 id="results-heading">{results.length} matching {results.length === 1 ? "schedule record" : "schedule records"}</h2></div><div className="toolbar-actions"><button className="filter-toggle" onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={17} /> Filters{activeFilters.length > 0 && <b>{activeFilters.length}</b>}</button><button onClick={() => window.print()}><Printer size={17} /> Print</button><button onClick={() => exportCsv(results, termName)}><Download size={17} /> Export CSV</button></div></div>

        <div className={`filters ${showFilters ? "show" : ""}`}>
          <SelectFilter label="Term" value={filters.termId} onChange={(value) => setFilters({ ...EMPTY_FILTERS, termId: value })} options={data.terms.map((item) => ({ value: item.id, label: item.name }))} />
          <SelectFilter label="Session" value={filters.session} onChange={(value) => setFilter("session", value)} options={unique(termClasses.map((item) => item.sessionGroup)).map((value) => ({ value, label: value }))} />
          <SelectFilter label="Day" value={filters.day} onChange={(value) => setFilter("day", value)} options={WEEKDAYS.map((value) => ({ value, label: value }))} />
          <SelectFilter label="Start Time" value={filters.startTime} onChange={(value) => setFilter("startTime", value)} options={timeOptions} />
          <SelectFilter label="Instructor" value={filters.instructor} onChange={(value) => setFilter("instructor", value)} options={unique(termClasses.map((item) => item.instructorDisplay)).map((value) => ({ value, label: value }))} />
          <SelectFilter label="Course" value={filters.course} onChange={(value) => setFilter("course", value)} options={unique(termClasses.map((item) => item.courseCode)).map((value) => ({ value, label: value }))} />
          <SelectFilter label="Room" value={filters.room} onChange={(value) => setFilter("room", value)} options={[...new Map(termClasses.map((item) => [roomKey(item), { value: roomKey(item), label: roomLabel(item) }])).values()].sort((a, b) => a.label.localeCompare(b.label))} />
          <button className="clear-button" onClick={() => setFilters(resetFilters(filters))}><X size={16} /> Clear filters</button>
        </div>

        {activeFilters.length > 0 && <div className="active-chips"><span>Showing:</span>{activeFilters.map(([key, value]) => <button key={key} onClick={() => setFilter(key as keyof Filters, "")}>{filterLabel(key, value)}<X size={13} /></button>)}</div>}
        <div className="print-heading"><h1>FSCJ Class Dashboard</h1><p>{termName} · {campusLabel(campus)} · {results.length} matching schedule {results.length === 1 ? "record" : "records"}</p><p>Filters: {activeFilters.map(([key, value]) => `${FILTER_LABELS[key as keyof Filters]}: ${filterLabel(key, value)}`).join("; ") || "None"}</p></div>
        <div className="result-list">{results.length ? results.map((item) => <ClassCard key={item.id} item={item} onFilter={setFilter} />) : <div className="empty-state" role="status"><BookOpen size={34} aria-hidden="true" />{hasCampusData ? <><h3>No schedule records match those filters</h3><p>Clear one or more filters and try again.</p><button onClick={() => setFilters(resetFilters(filters))}>Clear filters</button></> : <><h3>No schedule data for this selection</h3><p>No schedule records are available for {campusLabel(campus)} for {termName}. Try selecting another campus or academic term.</p></>}</div>}</div>
      </section>
    </div>
    <footer><span><Building2 size={17} /> FSCJ</span><span>Schedule data is provided for planning assistance. Confirm changes with the college.</span></footer>
  </main>;
}
