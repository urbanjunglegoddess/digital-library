import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("revision policies isolate two users and reject duplicate versions", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const a = "10000000-0000-0000-0000-000000000001",
    b = "10000000-0000-0000-0000-000000000002";
  await db.exec(`create schema auth;
create role authenticated;
create role anon;
create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'), ('${b}');
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;`);
  await db.exec(
    await readFile("supabase/migrations/0004_project_revisions.sql", "utf8"),
  );
  const insert =
    "insert into public.project_revisions(project_id,version,snapshot) values ('test',1,'{\"id\":\"test\"}')";
  const read = async () =>
    (await db.query("select owner_id from public.project_revisions")).rows;
  await db.exec("set role anon");
  await assert.rejects(read, /permission denied/);
  await db.exec(`set role authenticated;set test.uid='${a}'`);
  await db.exec(insert);
  await assert.rejects(db.exec(insert), /duplicate/);
  await assert.rejects(
    db.exec("update public.project_revisions set version=2"),
    /permission denied/,
  );
  await db.exec(`set test.uid='${b}'`);
  assert.deepEqual(await read(), []);
  await db.exec(insert);
  assert.deepEqual(await read(), [{ owner_id: b }]);
  await db.exec("delete from public.project_revisions");
  assert.deepEqual(await read(), []);
  await db.exec(`set test.uid='${a}'`);
  assert.deepEqual(await read(), [{ owner_id: a }]);
});
