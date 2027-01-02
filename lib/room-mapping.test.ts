import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import expectedRooms from './fixtures/spring-2027-room-mapping.json';
import { normalizeRoom } from './normalize';
import { parseWorkbook } from './workbook';

describe('approved facility examples', () => {
  it.each([
    ['A306A20350', 'A2035'], ['B203D03020', 'D302'],
    ['C502B02200', 'B220'], ['D107G03070', 'G307'],
    ['G701F16090', 'F1609'], ['F029A02090', 'A209'],
    ['H801A02060', 'A206'], ['A312T02030', 'T203'],
  ])('%s displays %s without changing its raw identifier', (raw, display) => {
    expect(normalizeRoom(raw)).toEqual({ raw, display, recognized: true });
  });
});

it.each([
  ['A306A3040H', 'A3040H'], ['B203D0300A', 'D300A'],
  ['C502B0209A', 'B209A'], ['C503C0122A', 'C122A'],
  ['D132M3135B', 'M3135B'], ['H905L1102B', 'L1102B'],
])('preserves the entire numeric room and alphabetic suffix: %s', (raw, display) => {
  expect(normalizeRoom(raw)).toEqual({ raw, display, recognized: true });
});

it.each(['Z999A02030', 'A306A20351', 'A306A00000', 'A306A2035', 'A306A2035AB', 'G701F1609', 'ROOM-12'])('preserves unreviewed/ambiguous code %s without guessing', raw => {
  expect(normalizeRoom(raw)).toEqual({ raw, display: raw, recognized: false });
});

it('keeps existing TBA, ONLINE, blank and case normalization behavior', () => {
  expect(normalizeRoom('TBA')).toEqual({raw:'TBA',display:'TBA',recognized:true});
  expect(normalizeRoom('ONLINE')).toEqual({raw:'ONLINE',display:'Online',recognized:true});
  expect(normalizeRoom(null)).toEqual({raw:'',display:'TBA',recognized:false});
  expect(normalizeRoom(' c502b02200 ')).toEqual({raw:'C502B02200',display:'B220',recognized:true});
});

it('matches all 299 independently audited Spring facility values', () => {
  expect(Object.keys(expectedRooms)).toHaveLength(299);
  for (const [raw, display] of Object.entries(expectedRooms)) {
    expect(normalizeRoom(raw)).toEqual({raw,display,recognized:true});
    if (raw.startsWith('G701')) expect(display).toBe(raw.slice(4,-1));
  }
});

const source='data/FSCJ_Spring_2027_Class_Schedule.xlsx';
it.skipIf(!existsSync(source))('translates the complete workbook without lost records or within-campus room collisions', () => {
  const bytes=readFileSync(source);
  const parsed=parseWorkbook(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,'spring');
  expect(parsed.classes).toHaveLength(1618);
  const rooms=new Map<string,Set<string>>();
  for(const item of parsed.classes) {
    expect(item.roomDisplay).toBe(expectedRooms[item.roomRaw as keyof typeof expectedRooms]);
    const key=`${item.locationRaw}|${item.roomDisplay}`;
    if(!rooms.has(key))rooms.set(key,new Set());
    rooms.get(key)!.add(item.roomRaw);
  }
  expect([...rooms.values()].every(raw=>raw.size===1)).toBe(true);
  expect(parsed.classes.filter(c=>c.roomRaw==='TBA')).toHaveLength(93);
  expect(parsed.classes.filter(c=>c.roomRaw!=='TBA')).toHaveLength(1525);
  expect(parsed.classes.filter(c=>c.roomRaw!=='TBA'&&c.locationRaw!=='DEERWOOD')).toHaveLength(1334);
  expect(parsed.classes.filter(c=>c.roomRaw!=='TBA'&&/[A-Z]$/.test(c.roomRaw))).toHaveLength(112);
  expect(parsed.warnings).toHaveLength(36);
});
