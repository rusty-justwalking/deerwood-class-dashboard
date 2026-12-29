import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseWorkbook, REQUIRED_COLUMNS } from './workbook';
import { summarizeSchedule } from './import-validation';
function bytes(rows: unknown[][]) { return XLSX.write({SheetNames:['Schedule'],Sheets:{Schedule:XLSX.utils.aoa_to_sheet(rows)}},{type:'array',bookType:'xlsx'}) as ArrayBuffer; }
const headers=[...REQUIRED_COLUMNS];
const source: Record<string,unknown>={Location:'KENT',Session:'A',Subject:'ENC',Catalog:'1101',Descr:'Composition','Class Nbr':123,'Start Date':46398,'End Date':46511,'Facil ID':'TBA',Mtg_Start:'08.00.am',Mtg_End:'09.00.am',Class_Mtg:'MW','First Name':null,Last:null};
const row=(changes:Record<string,unknown>={})=>headers.map(h=>({...source,...changes})[h]);
it('parses a representative workbook and retains missing instructor warnings',()=>{
 const parsed=parseWorkbook(bytes([headers,row()]),'spring');
 expect(parsed.classes).toHaveLength(1);expect(parsed.warnings.map(w=>w.code)).toEqual(['missing_instructor']);expect(parsed.classes[0].instructorDisplay).toBe('Staff TBA');
});
it('rejects missing location headers, invalid values and exact duplicates',()=>{
 expect(()=>parseWorkbook(bytes([headers.filter(h=>h!=='Location'),row()]),'spring')).toThrow('Missing required columns');
 for(const bad of [{Location:''},{'Class Nbr':null},{'Start Date':'invalid'},{Mtg_End:'07.00.am'},{Class_Mtg:'U'}]) expect(()=>parseWorkbook(bytes([headers,row(bad)]),'spring')).toThrow('validation failed');
 expect(()=>parseWorkbook(bytes([headers,row(),row()]),'spring')).toThrow('exact duplicate');
});
it('preserves different meetings and co-teaching records',()=>{
 expect(parseWorkbook(bytes([headers,row(),row({'First Name':'Other'}),row({Class_Mtg:'TR'})]),'spring').classes).toHaveLength(3);
});
const sourcePath='data/FSCJ_Spring_2027_Class_Schedule.xlsx';
describe.skipIf(!existsSync(sourcePath))('local Spring workbook (not tracked)',()=>{
 it('matches every approved Spring validation target',()=>{
  const b=readFileSync(sourcePath);const p=parseWorkbook(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer,'spring-2027');const s=summarizeSchedule(p.classes);
  expect(s).toMatchObject({records:1618,distinctClasses:1407,tbaRooms:93,missingInstructors:36,online:0});
  expect(s.campuses.map(c=>[c.slug,c.records,c.distinctClasses])).toEqual([['deerwood',191,191],['cecil',70,58],['downtown',251,249],['kent',221,204],['nassau',76,74],['north',456,283],['south',353,348]]);
  expect(p.warnings).toHaveLength(36);expect(p.warnings.every(w=>w.code==='missing_instructor')).toBe(true);
 });
});
