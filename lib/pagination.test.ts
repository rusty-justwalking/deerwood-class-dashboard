import { expect, it, vi } from 'vitest';
import { fetchAllRows } from './pagination';
it('retrieves 1618 records, including tied start times, with deterministic page ranges', async () => {
  const rows=Array.from({length:1618},(_,i)=>({id:String(i).padStart(5,'0'),start_minutes:480}));
  const page=vi.fn(async(from:number,to:number)=>({data:rows.slice(from,to+1),count:rows.length,error:null}));
  expect(await fetchAllRows(page)).toEqual(rows);
  expect(page.mock.calls).toEqual([[0,499],[500,999],[1000,1499],[1500,1999]]);
});
it('handles a response cap below the requested page size', async()=>{
  const rows=Array.from({length:1101},(_,i)=>({id:String(i)}));
  expect(await fetchAllRows(async from=>({data:rows.slice(from,from+100),count:1101,error:null}))).toHaveLength(1101);
});
it('rejects incomplete, failed, repeated or changing responses instead of returning partial data', async()=>{
  await expect(fetchAllRows(async()=>({data:[],count:10,error:null}))).rejects.toThrow('incomplete');
  await expect(fetchAllRows(async()=>({data:null,count:null,error:new Error('failed')}))).rejects.toThrow();
  await expect(fetchAllRows(async()=>({data:[{id:'same'}],count:2,error:null}))).rejects.toThrow('Repeated');
  await expect(fetchAllRows(async from=>({data:[{id:String(from)}],count:from?3:2,error:null}))).rejects.toThrow('changed');
});
