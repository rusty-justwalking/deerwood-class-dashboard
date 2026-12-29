import { afterEach, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({configured:vi.fn(),client:vi.fn()}));
vi.mock('@/lib/supabase',()=>({hasSupabaseConfig:mocks.configured,createAdminClient:mocks.client}));
import { getScheduleData } from './data';
afterEach(()=>vi.unstubAllEnvs());
it('keeps the local bundled demo when no database is configured',async()=>{
 vi.stubEnv('LOCAL_SPRING_PREVIEW','false');mocks.configured.mockReturnValue(false);
 expect((await getScheduleData()).classes).toHaveLength(203);
});
it('never resurrects bundled Fall after a configured current schedule fails to load',async()=>{
 vi.stubEnv('LOCAL_SPRING_PREVIEW','false');mocks.configured.mockReturnValue(true);mocks.client.mockImplementation(()=>{throw new Error('Database unavailable')});
 await expect(getScheduleData()).rejects.toThrow('current schedule is temporarily unavailable');
});
