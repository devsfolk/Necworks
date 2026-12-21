'use client';

import {useRouter} from 'next/navigation';
import {useState, type FormEvent} from 'react';
import type {MachineContent} from '@/lib/content';
import {saveMachine} from '@/lib/admin-machine-actions';
import {uploadMachineImage} from '@/lib/admin-image-upload';

type MediaItem = MachineContent['media'][number];
const emptyMachine: MachineContent = {
  slug: '', status: 'draft', name_en: '', name_ur: '', category: '',
  summary_en: '', summary_ur: '', specs: [], parts: [], faq: [], media: []
};
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function MachineEditor({initial}: {initial?: MachineContent}) {
  const router = useRouter();
  const [machine, setMachine] = useState<MachineContent>(initial ?? emptyMachine);
  const [date, setDate] = useState(initial?.published_at?.slice(0, 10) ?? '');
  const [lockedSlug, setLockedSlug] = useState(Boolean(initial));
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  function field<K extends keyof MachineContent>(key: K, value: MachineContent[K]) {
    setMachine((current) => ({...current, [key]: value}));
  }
  function updateMedia(index: number, changes: Partial<MediaItem>) {
    setMachine((current) => ({...current, media: current.media.map((item, i) => i === index ? {...item, ...changes} as MediaItem : item)}));
  }
  function moveMedia(index: number, direction: number) {
    const media = [...machine.media];
    [media[index], media[index + direction]] = [media[index + direction], media[index]];
    field('media', media);
  }
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    if (!slugPattern.test(machine.slug)) { setError('Enter a valid slug before uploading.'); return; }
    const selected = Array.from(files);
    if (selected.length + machine.media.length > 12) { setError('A machine can have at most 12 images or media items.'); return; }
    setBusy(true);
    setLockedSlug(true);
    try {
      for (const [index, file] of selected.entries()) {
        setProgress(`Processing and uploading ${index + 1} of ${selected.length}…`);
        const uploaded = await uploadMachineImage(file, machine.slug, index);
        setMachine((current) => ({...current, media: [...current.media, {
          ...uploaded, alt_en: '', alt_ur: '', kind: 'photo'
        }]}));
      }
      setProgress('Upload complete. Add alt text before saving.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Upload failed.');
      setProgress('');
    } finally {
      setBusy(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const originalDate = initial?.published_at?.slice(0, 10) ?? '';
    const published_at = date ? (date === originalDate ? initial?.published_at : new Date(`${date}T00:00:00Z`).toISOString()) : undefined;
    try {
      const result = await saveMachine(initial?.slug ?? null, {...machine, published_at});
      if (!result.ok) { setError(result.error ?? 'Could not save.'); return; }
      router.push('/admin/machines');
      router.refresh();
    } catch {
      setError('Could not save the machine. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return <form className="admin-editor" onSubmit={submit}>
    <p className="admin-notice">Only write true specifications. Do not invent numbers, awards or customer names.</p>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <div className="admin-editor__grid">
      <label>Slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" disabled={lockedSlug} value={machine.slug} onChange={(event) => field('slug', event.target.value)} /></label>
      <label>Status<select value={machine.status} onChange={(event) => field('status', event.target.value as MachineContent['status'])}>
        <option value="draft">Draft</option><option value="published">Published</option>
      </select></label>
      <label>Name (English)<input required value={machine.name_en} onChange={(event) => field('name_en', event.target.value)} /></label>
      <label>Name (Urdu)<input required dir="rtl" value={machine.name_ur} onChange={(event) => field('name_ur', event.target.value)} /></label>
      <label>Category<input value={machine.category} onChange={(event) => field('category', event.target.value)} /></label>
      <label>Publish date (optional)<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <label>Summary (English)<textarea value={machine.summary_en} onChange={(event) => field('summary_en', event.target.value)} /></label>
      <label>Summary (Urdu)<textarea dir="rtl" value={machine.summary_ur} onChange={(event) => field('summary_ur', event.target.value)} /></label>
    </div>
    <fieldset className="admin-editor__section"><legend>Specifications</legend>
      {machine.specs.map((spec, index) => <div className="admin-editor__row" key={index}>
        {(['label_en', 'label_ur', 'value'] as const).map((key) => <label key={key}>{({label_en: 'Label (English)', label_ur: 'Label (Urdu)', value: 'Value'})[key]}
          <input dir={key === 'label_ur' ? 'rtl' : undefined} value={spec[key]} onChange={(event) => field('specs', machine.specs.map((item, i) => i === index ? {...item, [key]: event.target.value} : item))} />
        </label>)}
        <button type="button" onClick={() => field('specs', machine.specs.filter((_, i) => i !== index))}>Remove</button>
      </div>)}
      <button type="button" onClick={() => field('specs', [...machine.specs, {label_en: '', label_ur: '', value: ''}])}>Add specification</button>
    </fieldset>
    <fieldset className="admin-editor__section"><legend>FAQ</legend>
      {machine.faq.map((faq, index) => <div className="admin-editor__row" key={index}>
        {(['q_en', 'a_en', 'q_ur', 'a_ur'] as const).map((key) => <label key={key}>{({q_en: 'Question (English)', a_en: 'Answer (English)', q_ur: 'Question (Urdu)', a_ur: 'Answer (Urdu)'})[key]}
          <textarea dir={key.endsWith('_ur') ? 'rtl' : undefined} value={faq[key]} onChange={(event) => field('faq', machine.faq.map((item, i) => i === index ? {...item, [key]: event.target.value} : item))} />
        </label>)}
        <button type="button" onClick={() => field('faq', machine.faq.filter((_, i) => i !== index))}>Remove</button>
      </div>)}
      <button type="button" onClick={() => field('faq', [...machine.faq, {q_en: '', a_en: '', q_ur: '', a_ur: ''}])}>Add FAQ</button>
    </fieldset>
    <fieldset className="admin-editor__section"><legend>Media</legend>
      <label>Upload images (up to 12)<input type="file" accept="image/*" multiple disabled={busy || machine.media.length >= 12}
        onChange={(event) => { void upload(event.target.files); event.target.value = ''; }} /></label>
      {progress && <p role="status">{progress} {busy && <progress aria-label="Upload in progress" />}</p>}
      {machine.media.map((item, index) => <div className="admin-editor__row" key={index}>
        <p>{'url' in item ? item.url.split('/').at(-1) : item.file}</p>
        <label>Alt text (English)<input required value={item.alt_en} onChange={(event) => updateMedia(index, {alt_en: event.target.value})} /></label>
        <label>Alt text (Urdu)<input required dir="rtl" value={item.alt_ur} onChange={(event) => updateMedia(index, {alt_ur: event.target.value})} /></label>
        <label>Kind<select value={item.kind} onChange={(event) => updateMedia(index, {kind: event.target.value as MediaItem['kind']})}>
          <option value="photo">Photo</option><option value="illustration">Illustration</option><option value="video">Video</option>
        </select></label>
        {item.kind === 'video' && <label>YouTube ID (optional)<input value={item.youtube_id ?? ''}
          onChange={(event) => updateMedia(index, {youtube_id: event.target.value || undefined})} /></label>}
        <div className="admin-actions">
          <button type="button" disabled={index === 0} onClick={() => moveMedia(index, -1)}>Move up</button>
          <button type="button" disabled={index === machine.media.length - 1} onClick={() => moveMedia(index, 1)}>Move down</button>
          <button type="button" onClick={() => field('media', machine.media.filter((_, i) => i !== index))}>Remove</button>
        </div>
      </div>)}
    </fieldset>
    <button className="admin-button admin-button--primary" disabled={busy} type="submit">{busy ? 'Working…' : 'Save machine'}</button>
  </form>;
}
