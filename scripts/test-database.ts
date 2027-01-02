import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { parseWorkbook } from "../lib/workbook";
import seed from "../data/fall-2026.json";
import type { ScheduleClass } from "../lib/types";
import { createHmac, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { fetchAllRows } from "../lib/pagination";
import { getScheduleData } from "../lib/data";
import { dbClass } from "../lib/schedule-write";
import expectedRooms from "../lib/fixtures/spring-2027-room-mapping.json";

// Disposable, socket-only PostgreSQL. No environment credentials or hosted targets are used.
const bin = process.env.DEERWOOD_POSTGRES_BIN ?? "/Applications/Postgres.app/Contents/Versions/17/bin";
const root = mkdtempSync(path.join(tmpdir(), "deerwood-db-test-"));
const cluster = path.join(root, "cluster"), socket = path.join(root, "socket");
mkdirSync(socket, { mode: 0o700 });
function run(command: string, args: string[], input?: string) {
  const result = spawnSync(path.join(bin, command), args, { encoding: "utf8", input, env: { PATH: process.env.PATH, LC_ALL: "C", HOME: root, NODE_ENV: "test" }, timeout: 60_000, maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${command}: ${result.error?.message ?? result.stderr}`);
  return result.stdout;
}
const psql = ["-h", socket, "-p", "55439", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-X"];
let started = false;
let api: ReturnType<typeof spawn> | undefined;
const originalFetch = globalThis.fetch;
async function main() {
try {
  run("initdb", ["-D", cluster, "-U", "postgres", "-A", "trust", "--no-locale"]);
  run("pg_ctl", ["-D", cluster, "-l", path.join(root, "postgres.log"), "-o", `-k ${socket} -h '' -p 55439`, "-w", "start"]);
  started = true;
  run("psql", psql, "create role anon; create role authenticated; create role service_role bypassrls;");
  for (const migration of readdirSync("supabase/migrations").filter((name) => name.endsWith(".sql")).sort()) {
    run("psql", psql, readFileSync(path.join("supabase/migrations", migration), "utf8"));
  }
  run("psql", psql, readFileSync("supabase/tests/atomic_schedule.sql", "utf8"));
  const bytes = readFileSync("data/FSCJ_Spring_2027_Class_Schedule.xlsx");
  const parsed = parseWorkbook(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, "spring-2027");
  const literal = (value: string) => "'" + value.replaceAll("'", "''") + "'";
  const fallRows = literal(JSON.stringify((seed.classes as ScheduleClass[]).map((c) => dbClass(c, "", ""))));
  run("psql", psql, `set role service_role;
    select public.replace_schedule('Fall 2026','fall-2026','fall-fixture.xlsx','Sheet1',${fallRows}::jsonb,'[]'::jsonb,true);
    reset role;`);
  const rows = literal(JSON.stringify(parsed.classes.map((c) => dbClass(c, "", ""))));
  const warnings = literal(JSON.stringify(parsed.warnings));
  run("psql", psql, `set role service_role; select public.replace_schedule('Spring 2027','spring-2027','local-test.xlsx','All - Sessions',${rows}::jsonb,${warnings}::jsonb,true); reset role;
    do $$ begin
      if (select count(*) from public.schedule_classes) <> 1618 then raise exception 'Workbook row count'; end if;
      if (select count(distinct class_number) from public.schedule_classes) <> 1407 then raise exception 'Workbook class count'; end if;
      if not exists(select 1 from public.academic_terms where slug='spring-2027' and is_published and is_default) then raise exception 'Spring activation'; end if;
      if exists(select 1 from public.schedule_classes c join public.academic_terms t on t.id=c.term_id where t.slug<>'spring-2027') then raise exception 'Old semester records retained'; end if;
      if not exists(select 1 from public.academic_terms where slug='fall-2026' and not is_default and not is_published) then raise exception 'Old term still active'; end if;
      if not exists(select 1 from public.schedule_imports i join public.academic_terms t on t.id=i.term_id where t.slug='fall-2026') then raise exception 'Fall audit lost'; end if;
    end $$;`);
  // Rehearse a real logical backup and restore in a second disposable database.
  const backup = path.join(root, "recovery.dump");
  run("pg_dump", ["-h",socket,"-p","55439","-U","postgres","-d","postgres","-Fc","-n","public","-f",backup]);
  run("createdb", ["-h",socket,"-p","55439","-U","postgres","restore_check"]);
  run("pg_restore", ["-h",socket,"-p","55439","-U","postgres","-d","restore_check","--clean","--if-exists",backup]);
  const auditQuery = "select jsonb_build_object('terms',(select jsonb_agg(to_jsonb(t) order by id) from public.academic_terms t),'rows',(select jsonb_agg(to_jsonb(c) order by id) from public.schedule_classes c),'imports',(select jsonb_agg(to_jsonb(i) order by id) from public.schedule_imports i),'warnings',(select jsonb_agg(to_jsonb(w) order by id) from public.import_warnings w));";
  const original = run("psql", [...psql,"-t","-A"], auditQuery).trim();
  const restoreArgs=[...psql];restoreArgs[restoreArgs.indexOf("-d")+1]="restore_check";
  if (original !== run("psql", [...restoreArgs,"-t","-A"], auditQuery).trim()) throw new Error("Backup restore content mismatch");
  console.log("PASS: exact live-baseline replay, atomic activation/rollback, one current default, retained audit, Spring 1618/1407, logical backup/restore equality.");

  const apiBin = process.env.DEERWOOD_POSTGREST_BIN;
  if (!apiBin || !existsSync(apiBin)) throw new Error("Set DEERWOOD_POSTGREST_BIN to the local PostgREST binary for API rehearsal.");
  run("psql", psql, "create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;");
  const jwtSecret = randomBytes(48).toString("hex");
  const encoded = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encoded({alg:"HS256",typ:"JWT"})}.${encoded({role:"service_role",exp:Math.floor(Date.now()/1000)+300})}`;
  const token = `${unsigned}.${createHmac("sha256",jwtSecret).update(unsigned).digest("base64url")}`;
  const config = path.join(root,"postgrest.conf");
  writeFileSync(config, `db-uri = "postgresql://authenticator@localhost/postgres?host=${encodeURIComponent(socket)}&port=55439"\ndb-schemas = "public"\ndb-anon-role = "anon"\ndb-max-rows = 1000\nserver-host = "127.0.0.1"\nserver-port = 3115\njwt-secret = "${jwtSecret}"\nlog-level = "crit"\n`,{mode:0o600});
  api = spawn(apiBin,[config],{stdio:"ignore",env:{PATH:process.env.PATH,HOME:root,NODE_ENV:"test",DYLD_LIBRARY_PATH:path.resolve(bin,"../lib")}});
  let ready=false;
  for(let attempt=0;attempt<100;attempt++) {
    try { const response=await originalFetch("http://127.0.0.1:3115/academic_terms?select=id"); if(response.ok){ready=true;break;} } catch {}
    await new Promise(resolve=>setTimeout(resolve,50));
  }
  if(!ready) throw new Error("Local PostgREST failed to start");
  const capped=await originalFetch("http://127.0.0.1:3115/schedule_classes?select=id&order=id");
  if((await capped.json()).length!==1000) throw new Error("API row cap was not enforced");
  const denied=await originalFetch("http://127.0.0.1:3115/rpc/replace_schedule",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({p_name:"Denied",p_slug:"denied",p_filename:"x.xlsx",p_sheet:"Sheet1",p_classes:[],p_warnings:[],p_approved:true})});
  if(denied.ok) throw new Error("Anonymous activation was allowed");
  const localFetch: typeof fetch = (input,init) => {
    const url=new URL(String(input));
    if(url.hostname!=="127.0.0.1"||url.port!=="3115") throw new Error("Nonlocal API target refused");
    url.pathname=url.pathname.replace(/^\/rest\/v1/,"");return originalFetch(url,init);
  };
  const client=createClient("http://127.0.0.1:3115",token,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:localFetch}});
  const all=await fetchAllRows<{id:string}>(async(from,to)=>await client.from("schedule_classes").select("id",{count:"exact"}).order("id").range(from,to));
  if(all.length!==1618) throw new Error("Paginated API omitted records");
  const payload={p_name:"Spring 2027",p_slug:"spring-2027",p_filename:"api-rehearsal.xlsx",p_sheet:parsed.sheetName,p_classes:parsed.classes.map(c=>dbClass(c,"","")),p_warnings:parsed.warnings,p_approved:true};
  const {error:rejected}=await client.rpc("replace_schedule",{...payload,p_classes:[{...payload.p_classes[0],start_date:"not-a-date"}]});
  if(!rejected) throw new Error("Bad API replacement succeeded");
  const countAfterFailure=await client.from("schedule_classes").select("id",{count:"exact",head:true});
  if(countAfterFailure.count!==1618) throw new Error("API failure destroyed current schedule");
  const {data:receipt,error:activationError}=await client.rpc("replace_schedule",payload);
  if(activationError||receipt?.active!==true) throw new Error("Approved API replacement failed");
  // Simulate pre-enhancement stored displays in this disposable database only.
  run("psql", psql, "update public.schedule_classes set room_display=room_raw where location_raw<>'DEERWOOD' and room_raw<>'TBA';");
  const beforeRoomRead = run("psql", [...psql,"-t","-A"], auditQuery).trim();
  // Exercise the actual application loader; route only its local /rest/v1 prefix to PostgREST.
  globalThis.fetch=localFetch;
  process.env.NEXT_PUBLIC_SUPABASE_URL="http://127.0.0.1:3115";
  process.env.SUPABASE_SECRET_KEY=token;process.env.LOCAL_SPRING_PREVIEW="false";process.env.VERCEL_ENV="development";
  const schedule=await getScheduleData();
  if(schedule.classes.length!==1618||schedule.terms.length!==1||schedule.terms[0].slug!=="spring-2027"||!schedule.terms[0].isDefault) throw new Error("Application reader returned an incomplete or old schedule");
  const expectedCampus={CECIL:70,DEERWOOD:191,DOWNTOWN:251,KENT:221,NASSAU:76,NORTH:456,SOUTH:353};
  for(const [campus,count] of Object.entries(expectedCampus)) if(schedule.classes.filter(c=>c.locationRaw===campus).length!==count) throw new Error("API campus total mismatch");
  for (const item of schedule.classes) if (item.roomDisplay !== expectedRooms[item.roomRaw as keyof typeof expectedRooms]) throw new Error("Existing stored room did not translate correctly");
  if (beforeRoomRead !== run("psql", [...psql,"-t","-A"], auditQuery).trim()) throw new Error("Room read modified stored schedule or audit records");
  console.log("PASS: all 1618 legacy stored room displays translated on read; database rows/raw identifiers/audit unchanged; no backfill or reimport required.");
  console.log("PASS: real PostgREST API cap 1000, server-only RPC, failed replacement recovery, approved activation, same-term replacement, application loader 1618 records / all campus totals / one active default.");
} finally {
  globalThis.fetch=originalFetch;
  if(api) api.kill("SIGTERM");
  if (started) run("pg_ctl", ["-D", cluster, "-m", "immediate", "-w", "stop"]);
  rmSync(root, { recursive: true, force: true });
}

}
main().catch(error=>{console.error(error instanceof Error?error.message:"Local rehearsal failed");process.exitCode=1;});
