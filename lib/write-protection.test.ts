import { afterEach, expect, it, vi } from 'vitest';
import { assertScheduleWritesAllowed } from './write-protection';
import { assertDatabaseTargetAllowed } from './supabase';
afterEach(()=>vi.unstubAllEnvs());
it('defaults to writes disabled, including production',()=>{
 vi.stubEnv('SCHEDULE_WRITES_ENABLED','');expect(assertScheduleWritesAllowed).toThrow('disabled');
});
it('prevents Development and Preview from connecting to production',()=>{
 vi.stubEnv('SCHEDULE_WRITES_ENABLED','true');vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','https://mwjppmmhsddaixqkoyxc.supabase.co');
 for(const env of ['development','preview']){vi.stubEnv('VERCEL_ENV',env);expect(assertScheduleWritesAllowed).toThrow('production');expect(()=>assertDatabaseTargetAllowed('https://mwjppmmhsddaixqkoyxc.supabase.co')).toThrow('isolated');}
});
it('permits local isolated database and rejects unrelated hosts',()=>{
 vi.stubEnv('VERCEL_ENV','development');vi.stubEnv('DEVELOPMENT_SUPABASE_PROJECT_REF','');
 expect(()=>assertDatabaseTargetAllowed('http://127.0.0.1:54321')).not.toThrow();
 expect(()=>assertDatabaseTargetAllowed('https://unrelated.supabase.co')).toThrow();
});
