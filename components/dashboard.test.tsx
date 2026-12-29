// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { act } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { Dashboard } from './dashboard';
import { CAMPUS_STORAGE_KEY } from '../lib/campus';
import { normalizeRow } from '../lib/normalize';
import type { ScheduleData } from '../lib/types';
const data:ScheduleData={terms:[{id:'fall',name:'Fall 2026',slug:'fall',isDefault:true,isPublished:true},{id:'spring',name:'Spring 2027',slug:'spring',isDefault:false,isPublished:true}],classes:['fall','spring'].flatMap(term=>['DEERWOOD','KENT','NORTH'].map((loc,i)=>normalizeRow({Session:'A',Subject:'ENC',Catalog:'1101',Descr:loc+' composition','Class Nbr':100+i,Location:loc,'Facil ID':'TBA',Class_Mtg:'MW',Mtg_Start:'08.00.am',Mtg_End:'09.00.am','First Name':'Teacher'},i+2,term).normalized))};
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);window.history.replaceState(null,'','/');window.localStorage.clear();});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('defaults to Deerwood and remembers changes across mounts and browser history', async()=>{
 const view=render(<Dashboard data={data}/>);
 const selector=screen.getByLabelText('Campus or center') as HTMLSelectElement;
 expect(selector.value).toBe('deerwood');
 fireEvent.change(selector,{target:{value:'kent'}});
 expect(window.location.search).toBe('?campus=kent');expect(localStorage.getItem(CAMPUS_STORAGE_KEY)).toBe('kent');
 view.unmount();window.history.replaceState(null,'','/');render(<Dashboard data={data}/>);
 expect((screen.getByLabelText('Campus or center') as HTMLSelectElement).value).toBe('kent');
 window.history.replaceState(null,'','/?campus=north');fireEvent.popState(window);
 await waitFor(()=>expect((screen.getByLabelText('Campus or center') as HTMLSelectElement).value).toBe('north'));
});
it('honors URL over saved preference and preserves campus/term during reset',()=>{
 localStorage.setItem(CAMPUS_STORAGE_KEY,'north');window.history.replaceState(null,'','/?campus=kent');render(<Dashboard data={data}/>);
 expect((screen.getByLabelText('Campus or center') as HTMLSelectElement).value).toBe('kent');
 fireEvent.change(screen.getByRole('combobox',{name:'Term'}),{target:{value:'spring'}});
 fireEvent.change(screen.getByLabelText('Search classes'),{target:{value:'nothing matches'}});
 fireEvent.click(screen.getAllByRole('button',{name:'Clear filters'})[1]);
 expect((screen.getByRole('combobox',{name:'Term'}) as HTMLSelectElement).value).toBe('spring');
 expect((screen.getByLabelText('Campus or center') as HTMLSelectElement).value).toBe('kent');
 expect(screen.getByRole('heading',{name:'1 matching schedule record'})).toBeTruthy();
});
it('works when storage is blocked and URL is invalid',()=>{
 vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw new Error('blocked')});vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('blocked')});window.history.replaceState(null,'','/?campus=bad');render(<Dashboard data={data}/>);
 expect((screen.getByLabelText('Campus or center') as HTMLSelectElement).value).toBe('deerwood');
 fireEvent.change(screen.getByLabelText('Campus or center'),{target:{value:'all'}});
 expect(screen.getByRole('heading',{name:'3 matching schedule records'})).toBeTruthy();
});
it('scopes chart totals, room options, cards, and print context to campus',()=>{
 window.history.replaceState(null,'','/?campus=kent');render(<Dashboard data={data}/>);
 expect(screen.queryByText('NORTH composition')).toBeNull();expect(screen.getByText('KENT composition')).toBeTruthy();
 expect(screen.getByRole('button',{name:/^Mon\s*1\s*schedule records$/})).toBeTruthy();
 expect(screen.getByRole('option',{name:'Kent · TBA'})).toBeTruthy();expect(screen.queryByRole('option',{name:'North · TBA'})).toBeNull();
 expect(screen.getByText(/Fall 2026 · Kent · 1 matching schedule record/)).toBeTruthy();
});

it('does not overwrite a saved campus with the server default during hydration',async()=>{
 const container=document.createElement('div');document.body.appendChild(container);
 localStorage.setItem(CAMPUS_STORAGE_KEY,'kent');
 container.innerHTML=renderToString(<Dashboard data={data}/>);
 let root:ReturnType<typeof hydrateRoot>;
 await act(async()=>{root=hydrateRoot(container,<Dashboard data={data}/>);});
 expect((container.querySelector('.campus-selector select') as HTMLSelectElement).value).toBe('kent');
 expect(localStorage.getItem(CAMPUS_STORAGE_KEY)).toBe('kent');
 await act(async()=>root.unmount());container.remove();
});

it('explains unavailable campus data and hides charts without conflating it with search filters',()=>{
 window.history.replaceState(null,'','/?campus=cecil');render(<Dashboard data={data}/>);
 expect(screen.getByRole('status').textContent).toContain('No schedule records are available for Cecil for Fall 2026. Try selecting another campus or academic term.');
 expect(screen.queryByRole('region',{name:'Classes by day'})).toBeNull();
 expect(screen.queryByRole('region',{name:'Classes by start time'})).toBeNull();
 fireEvent.change(screen.getByLabelText('Search classes'),{target:{value:'no match'}});
 expect(screen.getByRole('status').textContent).toContain('No schedule records are available for Cecil for Fall 2026.');
 expect(screen.queryByRole('heading',{name:'No schedule records match those filters'})).toBeNull();
});
it('distinguishes a filtered empty result from unavailable campus data',()=>{
 render(<Dashboard data={data}/>);
 fireEvent.change(screen.getByLabelText('Search classes'),{target:{value:'no match'}});
 expect(screen.getByRole('heading',{name:'No schedule records match those filters'})).toBeTruthy();
 expect(screen.queryByText(/No schedule records are available/)).toBeNull();
 expect(screen.getByRole('region',{name:'Classes by day'})).toBeTruthy();
 fireEvent.click(screen.getAllByRole('button',{name:'Clear filters'})[1]);
 expect(screen.getByRole('heading',{name:'1 matching schedule record'})).toBeTruthy();
});
it('uses FSCJ branding, preserves the tagline, and places campus before Weekly Overview',()=>{
 const view=render(<Dashboard data={data}/>);
 expect(screen.getByRole('link',{name:/^FSCJ\s*Class Dashboard$/})).toBeTruthy();
 expect(screen.getByRole('heading',{name:/^Find the right class,\s*right now\.$/})).toBeTruthy();
 expect(view.container.querySelector('.hero .eyebrow')?.textContent).toBe('FSCJ');
 expect(view.container.querySelector('.print-heading h1')?.textContent).toBe('FSCJ Class Dashboard');
 expect(view.container.querySelector('.campus-selector')?.nextElementSibling?.classList.contains('weekly-overview')).toBe(true);
});
