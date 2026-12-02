import {readFile} from 'node:fs/promises';

const migrationPath = new URL('../supabase/migrations/001_init.sql', import.meta.url);
const sql = await readFile(migrationPath, 'utf8');
const createdTables = [...sql.matchAll(/create\s+table\s+if\s+not\s+exists\s+([a-z0-9_."]+)/gi)]
  .map((match) => match[1].replaceAll('"', '').split('.').at(-1));
const missingRls = createdTables.filter((table) => {
  const tablePattern = table.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return !new RegExp(`alter\\s+table\\s+(?:public\\.)?"?${tablePattern}"?\\s+enable\\s+row\\s+level\\s+security`, 'i').test(sql);
});
const prohibitedCredentialName = ['service', 'role'].join('_');

if (createdTables.length === 0) throw new Error('No CREATE TABLE statements found in 001_init.sql.');
if (missingRls.length > 0) throw new Error(`RLS is not enabled for: ${missingRls.join(', ')}`);
if (sql.toLowerCase().includes(prohibitedCredentialName)) throw new Error('The migration contains a prohibited credential name.');

console.log(`SQL check passed (${createdTables.length} tables have RLS enabled).`);
