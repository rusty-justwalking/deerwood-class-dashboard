// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { normalizeRow } from '../lib/normalize';
vi.mock('@/lib/workbook',()=>({parseWorkbook:()=>({sheetName:'Schedule',rowCount:1,classes:[normalizeRow({Location:'KENT','Class Nbr':123},2,'spring').normalized],warnings:[]})}));
import { AdminImporter } from './admin-importer';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('requires one approval after review and activates with one request',async()=>{
 const fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({classCount:1,termId:'term',importId:'import',active:true})});vi.stubGlobal('fetch',fetch);
 const view=render(<AdminImporter/>);const file=new File(['fixture'],'fixture.xlsx');Object.defineProperty(file,'arrayBuffer',{value:async()=>new ArrayBuffer(1)});
 fireEvent.change(view.container.querySelector('input[type=file]')!,{target:{files:[file]}});
 const button=await screen.findByRole('button',{name:'Replace & activate schedule'}) as HTMLButtonElement;
 expect(button.disabled).toBe(true);expect(fetch).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('checkbox'));expect(button.disabled).toBe(false);fireEvent.click(button);
 await screen.findByText('1 schedule records activated. Spring 2027 is now the current default term.');
 expect(fetch).toHaveBeenCalledTimes(1);expect(fetch.mock.calls[0][0]).toBe('/api/admin/import');
 const body=fetch.mock.calls[0][1].body as FormData;expect(body.get('confirm')).toBe('true');
});
it('reports a failed replacement without claiming activation',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:false,json:async()=>({error:'Failed replacement'})}));const view=render(<AdminImporter/>);const file=new File(['fixture'],'fixture.xlsx');Object.defineProperty(file,'arrayBuffer',{value:async()=>new ArrayBuffer(1)});fireEvent.change(view.container.querySelector('input[type=file]')!,{target:{files:[file]}});
 await screen.findByRole('button',{name:'Replace & activate schedule'});fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(screen.getByRole('button',{name:'Replace & activate schedule'}));await screen.findByText('Failed replacement');expect(screen.queryByText(/is now the current default/)).toBeNull();
});
