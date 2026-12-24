import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {createMachineSchema} from '../src/lib/machine-content.mjs';
import {createPublicSchemas} from '../src/lib/public-content.mjs';

const storage = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
const schemas = {machines: createMachineSchema(storage), ...createPublicSchemas(storage)};
const errors = [];
let count = 0;
for (const [type, schema] of Object.entries(schemas)) {
  const directory = path.join(process.cwd(), 'content', type);
  const files = (await readdir(directory)).filter((filename) => filename.endsWith('.json')).sort();
  count += files.length;
  for (const filename of files) {
    try {
      const data = JSON.parse(await readFile(path.join(directory, filename), 'utf8'));
      const parsed = schema.safeParse(data);
      const expected = type === 'projects' && filename === '_example-project.json' ? 'example-project' : path.basename(filename, '.json');
      if (!parsed.success) {
        errors.push(`${type}/${filename}: ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`);
      } else if (parsed.data.slug !== expected) {
        errors.push(`${type}/${filename}: slug must match the filename`);
      }
    } catch (error) {
      errors.push(`${type}/${filename}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Content check passed (${count} files).`);
}
