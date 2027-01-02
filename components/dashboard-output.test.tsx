// @vitest-environment jsdom
import { Blob as NodeBlob } from 'node:buffer';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import * as XLSX from 'xlsx';
import seed from '../data/fall-2026.json';
import expectedRooms from '../lib/fixtures/spring-2027-room-mapping.json';
import { parseWorkbook } from '../lib/workbook';
import type { ScheduleData } from '../lib/types';
import { Dashboard } from './dashboard';

type Source = Record<string, string | number>;
vi.setConfig({ testTimeout: 30_000 });
const file = 'data/FSCJ_Spring_2027_Class_Schedule.xlsx';
const available = existsSync(file);
let raw: Source[] = [];
let data: ScheduleData;
if (available) {
  const independent = spawnSync('python3', ['scripts/read-schedule-xml.py', file], { encoding: 'utf8' });
  if (independent.status !== 0) throw new Error(independent.stderr);
  raw = JSON.parse(independent.stdout);
  const bytes = readFileSync(file);
  const workbookBuffer = new ArrayBuffer(bytes.byteLength); new Uint8Array(workbookBuffer).set(bytes);
  const parsed = parseWorkbook(workbookBuffer, 'spring-2027');
  data = { terms: [...seed.terms, { id:'spring-2027', name:'Spring 2027', slug:'spring-2027', isDefault:false, isPublished:false }], classes:[...seed.classes, ...parsed.classes] } as ScheduleData;
}
const text = (row: Source, key: string) => String(row[key] ?? '').trim();
const physical = (row: Source) => !['Location','Facil ID'].some(key => text(row,key).toUpperCase() === 'ONLINE');
const at = (location: string) => (row: Source) => physical(row) && (location === 'ALL' || text(row,'Location') === location);
const monday = (row: Source) => text(row,'Class_Mtg').includes('M');
const aTuesday = (row: Source) => ['1','A','A7','A12'].includes(text(row,'Session')) && text(row,'Class_Mtg').includes('T');
function time(value: string) { const [hour, minute, meridiem]=value.split('.');return `${Number(hour)}:${minute} ${meridiem.toUpperCase()}`; }
const room = (row: Source) => {
  const raw = text(row,'Facil ID');
  if (!(raw in expectedRooms)) throw new Error(`Facility missing from independently audited fixture: ${raw}`);
  return expectedRooms[raw as keyof typeof expectedRooms];
};
const sourceKey = (row: Source) => [text(row,'Class Nbr'), text(row,'Class_Mtg'), [text(row,'First Name'),text(row,'Last')].filter(Boolean).join(' ') || 'Staff TBA',time(text(row,'Mtg_Start')),time(text(row,'Mtg_End')),room(row),`${text(row,'Subject')} ${text(row,'Catalog')}`,text(row,'Descr')].join('|');
function viewKeys(root: ParentNode) {
  return [...root.querySelectorAll('.result-list .class-card')].map(card => {
    const number = card.querySelector('.class-number')!.textContent!.match(/Class #(.*?) · (.*?) · /)!;
    return [number[1], number[2],card.querySelector('.instructor-block strong')!.textContent!,card.querySelector('.time-block strong')!.textContent!,card.querySelector('.time-block span')!.textContent!.replace(/^to /,''),card.querySelector('.room-block strong')!.textContent!,card.querySelector('.course-code')!.textContent!,card.querySelector('.course-block strong')!.textContent!].join('|');
  }).sort();
}
let blob: NodeBlob | undefined;
let printKeys: string[];
let printedHeading: string;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  window.history.replaceState(null,'','/');localStorage.clear();blob=undefined;printKeys=[];printedHeading='';
  vi.stubGlobal('Blob',NodeBlob);
  vi.stubGlobal('URL',class extends URL {
    static createObjectURL(value: Blob | MediaSource) { blob=value as unknown as NodeBlob;return 'blob:local-validation'; }
    static revokeObjectURL() {}
  });
  vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
  vi.spyOn(window,'print').mockImplementation(()=>{printKeys=viewKeys(document);printedHeading=document.querySelector('.print-heading')!.textContent!;});
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
function select(label: string, value: string) { fireEvent.change(within(document.querySelector('.filters') as HTMLElement).getByRole('combobox',{name:label}),{target:{value}}); }
async function verifyOutput(expected: Source[], campus: string) {
  expect(document.querySelector('#results-heading')!.textContent).toBe(`${expected.length} matching schedule ${expected.length===1?'record':'records'}`);
  const expectedKeys=expected.map(sourceKey).sort();
  expect(viewKeys(document)).toEqual(expectedKeys);
  fireEvent.click(within(document.querySelector('.toolbar-actions') as HTMLElement).getByRole('button',{name:'Print'}));
  expect(window.print).toHaveBeenCalledOnce();expect(printKeys).toEqual(expectedKeys);
  expect(printedHeading).toContain('Spring 2027');expect(printedHeading).toContain(campus);
  fireEvent.click(within(document.querySelector('.toolbar-actions') as HTMLElement).getByRole('button',{name:'Export CSV'}));
  const csv=XLSX.utils.sheet_to_json<Record<string,string>>(XLSX.read(await blob!.text(),{type:'string',raw:true}).Sheets.Sheet1,{raw:true,defval:''});
  expect(csv).toHaveLength(expected.length);
  expect(csv.map(row=>[row['Class Number'],row.Days,row.Instructor,row.Start,row.End,row.Room,row.Course,row.Title].join('|')).sort()).toEqual(expectedKeys);
  expect((await blob!.text()).split('\n')[0]).toBe('"Campus","Start","End","Days","Course","Title","Class Number","Instructor","Room","Facility","Session","Start Date","End Date"');
  expect(csv.every(row=>row.Campus === campus || campus === 'All Campuses')).toBe(true);
}
describe.skipIf(!available)('independent Spring workbook → displayed / printed / downloaded rows',()=>{
  it.each([
    ['all','All Campuses','ALL',1618],['deerwood','Deerwood','DEERWOOD',191],['kent','Kent','KENT',221],['cecil','Cecil','CECIL',70],['downtown','Downtown','DOWNTOWN',251],['nassau','Nassau','NASSAU',76],['north','North','NORTH',456],['south','South','SOUTH',353],
  ])('%s outputs match source records exactly',async(slug,label,location,count)=>{
    window.history.replaceState(null,'',`/?campus=${slug}`);render(<Dashboard data={data}/>);select('Term','spring-2027');
    const expected=raw.filter(at(location));expect(expected).toHaveLength(count);await verifyOutput(expected,label);
  });
  it.each([
    ['Session','A Session',(row:Source)=>['1','A','A7','A12'].includes(text(row,'Session'))],
    ['Day','Tuesday',(row:Source)=>text(row,'Class_Mtg').includes('T')],
    ['Start Time','420',(row:Source)=>text(row,'Mtg_Start')==='07.00.am'],
    ['Instructor','Ryan Sessions',(row:Source)=>text(row,'First Name')==='Ryan'&&text(row,'Last')==='Sessions'],
    ['Course','BSC 2010C',(row:Source)=>text(row,'Subject')==='BSC'&&text(row,'Catalog')==='2010C'],
    ['Room','KENT|C505E02140',(row:Source)=>text(row,'Facil ID')==='C505E02140'],
    ['Text search','3429',(row:Source)=>text(row,'Class Nbr')==='3429'],
  ] as const)('%s alone constrains every output',async(label,value,predicate)=>{
    window.history.replaceState(null,'','/?campus=kent');render(<Dashboard data={data}/>);select('Term','spring-2027');
    if(label==='Text search') fireEvent.change(screen.getByLabelText('Search classes'),{target:{value}}); else select(label,value);
    const expected=raw.filter(row=>at('KENT')(row)&&predicate(row));
    expect(expected.length).toBeGreaterThan(0);expect(expected.length).toBeLessThan(221);await verifyOutput(expected,'Kent');
  });
  it('Deerwood Monday chart selection: 48 records in every output',async()=>{
    render(<Dashboard data={data}/>);select('Term','spring-2027');
    fireEvent.click(within(screen.getByRole('region',{name:'Classes by day'})).getByRole('button',{name:/^Mon\s*\d+\s*schedule records$/}));
    const expected=raw.filter(row=>at('DEERWOOD')(row)&&monday(row));expect(expected).toHaveLength(48);await verifyOutput(expected,'Deerwood');
    expect(printedHeading).toContain('Monday');
  });
  it('Kent A Session and Tuesday: 58 records in every output',async()=>{
    window.history.replaceState(null,'','/?campus=kent');render(<Dashboard data={data}/>);select('Term','spring-2027');select('Session','A Session');select('Day','Tuesday');
    const expected=raw.filter(row=>at('KENT')(row)&&aTuesday(row));expect(expected).toHaveLength(58);await verifyOutput(expected,'Kent');
    expect(printedHeading).toContain('Session: A Session');expect(printedHeading).toContain('Day: Tuesday');
  });
  it('All Campuses Monday chart selection: 469 records in every output',async()=>{
    window.history.replaceState(null,'','/?campus=all');render(<Dashboard data={data}/>);select('Term','spring-2027');
    fireEvent.click(within(screen.getByRole('region',{name:'Classes by day'})).getByRole('button',{name:/^Mon\s*\d+\s*schedule records$/}));
    const expected=raw.filter(row=>physical(row)&&monday(row));expect(expected).toHaveLength(469);await verifyOutput(expected,'All Campuses');
  });
  it('all filters plus start-time chart selection select one specific source record',async()=>{
    window.history.replaceState(null,'','/?campus=kent');render(<Dashboard data={data}/>);select('Term','spring-2027');select('Session','A Session');select('Day','Tuesday');
    fireEvent.click(within(screen.getByRole('region',{name:'Classes by start time'})).getByTitle(/records start at 7:00 AM$/));
    select('Instructor','Ryan Sessions');select('Course','BSC 2010C');select('Room','KENT|C505E02140');fireEvent.change(screen.getByLabelText('Search classes'),{target:{value:'3429'}});
    const expected=raw.filter(row=>at('KENT')(row)&&aTuesday(row)&&text(row,'Mtg_Start')==='07.00.am'&&text(row,'First Name')==='Ryan'&&text(row,'Last')==='Sessions'&&text(row,'Subject')==='BSC'&&text(row,'Catalog')==='2010C'&&text(row,'Facil ID')==='C505E02140'&&text(row,'Class Nbr')==='3429');
    expect(expected).toHaveLength(1);await verifyOutput(expected,'Kent');
    for(const filter of ['Start time: 7:00 AM','Instructor: Ryan Sessions','Course: BSC 2010C','Room: Kent · E214','Text search: 3429']) expect(printedHeading).toContain(filter);
  });
  it('combined filters and no-match search yield zero data rows and no printed records',async()=>{
    window.history.replaceState(null,'','/?campus=kent');render(<Dashboard data={data}/>);select('Term','spring-2027');select('Session','A Session');select('Day','Tuesday');fireEvent.change(screen.getByLabelText('Search classes'),{target:{value:'__fscj_no_matching_record__'}});
    const expected=raw.filter(row=>at('KENT')(row)&&aTuesday(row)&&JSON.stringify(row).toLowerCase().includes('__fscj_no_matching_record__'));expect(expected).toHaveLength(0);await verifyOutput(expected,'Kent');
  });
});
