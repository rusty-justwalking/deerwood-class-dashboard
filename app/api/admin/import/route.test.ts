import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
const mocks=vi.hoisted(()=>({admin:vi.fn(),rpc:vi.fn(),client:vi.fn()}));
vi.mock('@/lib/auth',()=>({isAdmin:mocks.admin}));
vi.mock('@/lib/supabase',()=>({createAdminClient:mocks.client}));
import { POST as importPost } from './route';
beforeEach(()=>{vi.clearAllMocks();mocks.admin.mockResolvedValue(true);mocks.client.mockReturnValue({rpc:mocks.rpc});vi.stubEnv('SCHEDULE_WRITES_ENABLED','true');vi.stubEnv('VERCEL_ENV','development');vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','http://127.0.0.1:54321');});
afterEach(()=>vi.unstubAllEnvs());
it('rejects unauthenticated requests before parsing or database access',async()=>{
 mocks.admin.mockResolvedValue(false);expect((await importPost(new Request('http://localhost',{method:'POST'}))).status).toBe(401);expect(mocks.client).not.toHaveBeenCalled();
});
it('blocks writes against the production target from Development',async()=>{
 vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','https://mwjppmmhsddaixqkoyxc.supabase.co');expect((await importPost(new Request('http://localhost',{method:'POST'}))).status).toBe(403);expect(mocks.client).not.toHaveBeenCalled();
});
it('requires replacement and activation approval before any database call',async()=>{
 const body=new FormData();body.set('termName','Spring 2027');
 expect((await importPost(new Request('http://localhost',{method:'POST',body}))).status).toBe(400);expect(mocks.client).not.toHaveBeenCalled();
});
it('rejects old client JSON that attempted import-and-publish',async()=>{
 const response=await importPost(new Request('http://localhost',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({publish:true,classes:[{}]})}));
 expect(response.status).toBe(500);expect(mocks.client).not.toHaveBeenCalled();
});
it('parses source workbook on the server and calls only the atomic import RPC',async()=>{
 const body=new FormData();body.set('termName','Spring 2027');body.set('confirm','true');body.set('file',new File([XLSX.write({SheetNames:['Schedule'],Sheets:{Schedule:XLSX.utils.json_to_sheet([{Location:'KENT',Session:'A',Subject:'ENC',Catalog:'1101',Descr:'Composition','Class Nbr':123,'Start Date':46398,'End Date':46511,'Facil ID':'TBA',Mtg_Start:'08.00.am',Mtg_End:'09.00.am',Class_Mtg:'MW','First Name':null,Last:null}])}},{type:'array',bookType:'xlsx'})],'spring.xlsx'));
 mocks.rpc.mockResolvedValue({data:{termId:'term',importId:'import',active:true,recordCount:1},error:null});
 const response=await importPost(new Request('http://localhost',{method:'POST',body}));
 expect(response.status).toBe(200);expect((await response.json()).classCount).toBe(1);
 expect(mocks.rpc).toHaveBeenCalledTimes(1);const [name,args]=mocks.rpc.mock.calls[0];expect(name).toBe('replace_schedule');expect(args.p_classes).toHaveLength(1);expect(args.p_warnings).toHaveLength(1);expect(args.p_approved).toBe(true);expect(args).not.toHaveProperty('publish');
});
