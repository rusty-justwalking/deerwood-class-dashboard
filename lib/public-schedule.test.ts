import { expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { toPublicScheduleData } from './public-schedule';
import { normalizeRow } from './normalize';
import { EMPTY_FILTERS, filterClasses } from './filter';
import { roomKey, roomLabel } from './campus';
import { scheduleCsv } from './export';
import type { ScheduleData } from './types';
const row=(location:string,facility:string,number:number)=>{
  const item=normalizeRow({Location:location,'Facil ID':facility,Session:'A',Subject:'ENC',Catalog:1101,Descr:'Composition','Class Nbr':number,Class_Mtg:'MW',Mtg_Start:'08.00.am',Mtg_End:'09.00.am'},number,'spring').normalized;
  return {...item,roomDisplay:facility}; // Simulates existing database values from before this enhancement.
};
const stored:ScheduleData={terms:[{id:'spring',name:'Spring 2027',slug:'spring-2027',isDefault:true,isPublished:true}],classes:[row('KENT','C502B02200',1),row('CECIL','H801A02060',2),row('NASSAU','F029A02060',3),row('DEERWOOD','G701F16090',4),row('NORTH','TBA',5),row('SOUTH','Z999A02030',6)]};

it('derives existing stored displays from raw codes without changing any other data or mutating inputs',()=>{
  const before=structuredClone(stored);const result=toPublicScheduleData(stored);
  expect(stored).toEqual(before);expect(result.terms).toEqual(before.terms);
  expect(result.classes.map(c=>c.roomDisplay)).toEqual(['B220','A206','A206','F1609','TBA','Z999A02030']);
  expect(result.classes.map((c,i)=>({...c,roomDisplay:before.classes[i].roomDisplay}))).toEqual(before.classes);
});

it('supports readable-room and full-facility searches and keeps room drill-down identities separate',()=>{
  const classes=toPublicScheduleData(stored).classes;
  for(const search of ['B220','C502B02200'])expect(filterClasses(classes,{...EMPTY_FILTERS,search}).map(c=>c.classNumber)).toEqual(['1']);
  expect(filterClasses(classes,{...EMPTY_FILTERS,search:'A206'})).toHaveLength(2);
  const cecil=classes[1],nassau=classes[2];
  expect(roomKey(cecil)).not.toBe(roomKey(nassau));
  expect(roomLabel(cecil)).toBe('Cecil · A206');expect(roomLabel(nassau)).toBe('Nassau · A206');
  expect(filterClasses(classes,{...EMPTY_FILTERS,room:roomKey(cecil)}).map(c=>c.classNumber)).toEqual(['2']);
  expect(filterClasses(classes,{...EMPTY_FILTERS,room:roomKey(cecil)},'nassau')).toHaveLength(0);
});

it('exports the current readable room and preserves the original Facility column and 13-column contract',()=>{
  const classes=filterClasses(toPublicScheduleData(stored).classes,{...EMPTY_FILTERS,search:'B220'},'kent');
  const csv=scheduleCsv(classes);
  const sheet=XLSX.read(csv,{type:'string',raw:true}).Sheets.Sheet1;
  const rows=XLSX.utils.sheet_to_json<Record<string,string>>(sheet,{raw:true});
  expect(csv.split('\n')[0].split(',')).toHaveLength(13);
  expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({Campus:'Kent',Room:'B220',Facility:'C502B02200','Class Number':'1'});
});
