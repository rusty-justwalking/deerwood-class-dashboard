import { describe, expect, it } from "vitest";
import { resolveCampus, roomKey } from "./campus";
import { filterClasses, EMPTY_FILTERS, resetFilters } from "./filter";
import { normalizeRow, normalizeRoom } from "./normalize";
import { scheduleCsv } from "./export";
import { isOnCampusClass } from "./public-schedule";
const record = (location: string, number: number) => normalizeRow({ Session: 'A', Subject: 'ENC', Catalog: '1101', Descr: 'Composition', 'Class Nbr': number, Location: location, 'Facil ID': 'TBA', Class_Mtg: 'MW', Mtg_Start: '08.00.am', Mtg_End: '09.00.am' }, number, 'spring').normalized;
describe('campus rules', () => {
  it.each([['?campus=kent', 'north', 'kent'], ['?campus=all', 'kent', 'all'], ['?campus=unknown','north','north'], ['',null,'deerwood'], ['','bad','deerwood']])('resolves URL %s and saved %s', (query,saved,expected) => expect(resolveCampus(query!,saved)).toBe(expected));
  it('combines campus with current filters and preserves term during reset', () => {
    const rows = [record('DEERWOOD',2),record('KENT',3)];
    const filters = { ...EMPTY_FILTERS, termId:'spring', day:'Monday', search:'ENC' };
    expect(filterClasses(rows,filters,'kent').map(c=>c.classNumber)).toEqual(['3']);
    expect(filterClasses(rows,filters,'all')).toHaveLength(2);
    expect(resetFilters(filters)).toEqual({...EMPTY_FILTERS,termId:'spring'});
  });
  it('keeps room drill-downs within their campus even in All Campuses', () => {
    const rows=[record('DEERWOOD',2),record('KENT',3)];
    expect(filterClasses(rows,{...EMPTY_FILTERS,room:roomKey(rows[1])},'all')).toEqual([rows[1]]);
    expect(scheduleCsv([rows[1]])).toContain('"Kent"');
  });
  it('preserves physical hybrid components and excludes only explicit online rows', () => {
    const physical=record('KENT',2), online={...physical,roomRaw:'ONLINE',roomDisplay:'Online'};
    expect(isOnCampusClass(physical)).toBe(true); expect(isOnCampusClass(online)).toBe(false);
    expect(isOnCampusClass({...physical,locationRaw:' online '})).toBe(false);
  });
  it.each([['G701F16050','F1605'],['C502B0209A','B209A'],['A308C0106E','C106E'],['TBA','TBA']])('preserves raw facility %s and formats its room', (raw,display)=>expect(normalizeRoom(raw)).toEqual({raw,display,recognized:true}));
});
