import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {createMachineSchema} from '../src/lib/machine-content.mjs';

const directory = path.join(process.cwd(), 'content', 'machines');
const machineSchema = createMachineSchema(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '');

const files = (await readdir(directory)).filter((filename) => filename.endsWith('.json')).sort();
const errors = [];
for (const filename of files) {
  try {
    const data = JSON.parse(await readFile(path.join(directory, filename), 'utf8'));
    const parsed = machineSchema.safeParse(data);
    if (!parsed.success) {
      errors.push(`${filename}: ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`);
    } else if (parsed.data.slug !== path.basename(filename, '.json')) {
      errors.push(`${filename}: slug must match the filename`);
    }
  } catch (error) {
    errors.push(`${filename}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Content check passed (${files.length} machine file${files.length === 1 ? '' : 's'}).`);
}
