// STATIC checks of the SQL file and of secrets. These do NOT execute SQL (no PostgreSQL available):
// they only catch typos / forgotten pieces. Real verification needs supabase/tests/manual_db_tests.sql.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { runTests } from './helpers';

const root = path.resolve(import.meta.dirname ?? __dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const strip = (sql: string) => sql.replace(/--[^\n]*/g, '').replace(/'(?:[^']|'')*'/g, "''");

const tests: [string, () => Promise<void>][] = [];
const test = (n: string, f: () => Promise<void>) => tests.push([n, f]);

const sqlFiles = ['supabase/schema.sql', 'supabase/migrations/002_invoice_payment_allocation.sql', 'supabase/tests/manual_db_tests.sql'];

test('SQL: balanced $$ blocks, parentheses, IF/END IF, LOOP/END LOOP', async () => {
  for (const f of sqlFiles) {
    const sql = strip(read(f));
    assert.equal((sql.match(/\$\$/g) || []).length % 2, 0, f + ': $$ pairs');
    assert.equal((sql.match(/\(/g) || []).length, (sql.match(/\)/g) || []).length, f + ': parentheses');
    // "\bif\b" does not match inside "elsif", so only real IF ... THEN openers are counted here
    const ifs = (sql.match(/\bif\b[^;]*?\bthen\b/gi) || []).length;
    const endifs = (sql.match(/\bend if\b/gi) || []).length;
    assert.equal(ifs, endifs, `${f}: if(${ifs}) != end if(${endifs})`);
    assert.equal((sql.match(/\bend loop\b/gi) || []).length * 2, (sql.match(/\bloop\b/gi) || []).length, f + ': loop / end loop');
  }
});

test('SQL: every table has Row Level Security enabled and a read-own policy; no write grants to clients', async () => {
  const sql = read('supabase/schema.sql');
  const tables = [...sql.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);
  assert.ok(tables.length >= 9);
  const rlsList = sql.match(/foreach t in array array\[([^\]]+)\]\s*\n\s*loop\s*\n\s*execute format\('alter table public\.%I enable row level security'/);
  assert.ok(rlsList, 'RLS loop found');
  for (const t of tables) assert.ok(rlsList![1].includes(`'${t}'`), `table ${t} missing from the RLS loop`);
  assert.match(sql, /revoke insert, update, delete, truncate on public\.%I from authenticated/);
  assert.match(sql, /revoke all on public\.%I from anon/);
  assert.ok(!/grant\s+(insert|update|delete|all)[^;]*to\s+(anon|authenticated)/i.test(strip(sql).replace(/revoke[^;]*;/gi, '')), 'no write grants');
  assert.ok(!/create policy[^;]*for (insert|update|delete|all)[^;]*public\./i.test(sql), 'no write policies on public tables');
});

test('SQL: apply_op is SECURITY DEFINER with fixed search_path, rejects anonymous, uses auth.uid(), is granted only to authenticated', async () => {
  const sql = read('supabase/schema.sql');
  const fn = sql.slice(sql.indexOf('create or replace function public.apply_op'));
  assert.match(fn, /security definer/);
  assert.match(fn, /set search_path = public, pg_temp/);
  assert.match(fn, /v_uid\s+uuid := auth\.uid\(\)/);
  assert.match(fn, /if v_uid is null then[\s\S]*not authenticated/);
  assert.match(sql, /revoke all on function public\.apply_op\(jsonb\) from public, anon;/);
  assert.match(sql, /grant execute on function public\.apply_op\(jsonb\) to authenticated;/);
  assert.match(sql, /revoke all on function public\._allocate_payment\([^)]*\) from public, anon, authenticated;/);
  // every data statement inside apply_op must be scoped to the caller
  const body = fn.slice(0, fn.indexOf('revoke all on function public.apply_op'));
  const stmts = body.match(/\b(update|delete from)\s+\w+[\s\S]*?;/gi) || [];
  for (const st of stmts) if (!/\bset\b/i.test(st) || /where/i.test(st)) assert.match(st, /shop_id\s*=\s*v_uid/i, 'unscoped statement: ' + st.slice(0, 80));
  assert.ok(!/delete from/i.test(body), 'apply_op never deletes rows');
});

test('SQL: ops_log makes operation ids unique per shop and is checked before any change', async () => {
  const sql = read('supabase/schema.sql');
  assert.match(sql, /create table if not exists public\.ops_log[\s\S]*primary key \(shop_id, op_id\)/);
  const fn = sql.slice(sql.indexOf('create or replace function public.apply_op'));
  assert.ok(fn.indexOf('insert into ops_log') < fn.indexOf("if v_type = 'product_create'"));
});

test('SQL parity: every operation type of the app (ops.ts) has a branch in apply_op', async () => {
  const ops = read('src/lib/ops.ts');
  const types = [...ops.matchAll(/\{ type: '(\w+)';/g)].map((m) => m[1]).filter((t) => t !== 'image_upload');
  assert.ok(types.length >= 14, 'found op types: ' + types.join(','));
  const sql = read('supabase/schema.sql');
  for (const t of types) assert.ok(sql.includes(`v_type = '${t}'`), `apply_op has no branch for ${t}`);
});

test("storage: bucket is private and policies are limited to the caller's own folder", async () => {
  const sql = read('supabase/schema.sql');
  assert.match(sql, /'product-images', 'product-images', false/);
  const pol = sql.match(/create policy "product images:[^;]+;/g) || [];
  assert.equal(pol.length, 4);
  for (const p of pol) assert.match(p, /\(storage\.foldername\(name\)\)\[1\] = \(select auth\.uid\(\)\)::text/);
});

test('secrets: no service_role key / JWT / private key anywhere in the project files', async () => {
  const bad: string[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (['node_modules', 'dist', '.git'].includes(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|tsx|js|json|md|sql|html|toml|example|svg|webmanifest)$/.test(e.name) || e.name.startsWith('.env')) {
        const txt = fs.readFileSync(p, 'utf8');
        for (const m of txt.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.([A-Za-z0-9_-]{10,})\./g)) {
          try { const payload = JSON.parse(Buffer.from(m[1], 'base64url').toString()); bad.push(`${p}: JWT with role ${payload.role}`); } catch { bad.push(p + ': JWT-like string'); }
        }
        if (/sb_secret_[A-Za-z0-9_-]{10,}/.test(txt)) bad.push(p + ': sb_secret key');
        if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(txt)) bad.push(p + ': private key');
      }
    }
  };
  walk(root);
  assert.deepEqual(bad, []);
  assert.ok(!fs.existsSync(path.join(root, '.env')), 'no .env file shipped');
  const frontend = ['src/lib/supabase.ts', 'src/lib/backend.ts', 'src/lib/auth.ts'].map(read).join('\n');
  assert.ok(!/SERVICE_ROLE|service_role_key/i.test(frontend.replace(/\/\/[^\n]*/g, '')), 'frontend code must not reference a service-role key');
  assert.match(read('src/lib/supabase.ts'), /VITE_SUPABASE_ANON_KEY/);
});

runTests(tests);
