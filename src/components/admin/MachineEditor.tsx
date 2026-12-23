'use client';

import {useEffect, useRef, useState, type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import type {MachineContent} from '@/lib/content';
import {saveMachine} from '@/lib/admin-machine-actions';
import {uploadMachineImage} from '@/lib/admin-image-upload';
import {isoToKarachiDate, karachiDateToIso, slugFromName} from '@/lib/machine-editor-helpers.mjs';

/* eslint-disable @next/next/no-img-element */
type MediaItem = MachineContent['media'][number];
type Upload = Awaited<ReturnType<typeof uploadMachineImage>>;
type Photo = {
  id: string;
  item?: MediaItem;
  file?: File;
  preview?: string;
  uploaded?: {slug: string; image: Upload};
  alt_en: string;
  alt_ur: string;
  kind: MediaItem['kind'];
};

const categories = [
  'Plastic Recycling', 'Shopping Bag Machines', 'Conveyors', 'Circular Looms and Tapeline',
  'Crushers and Shredders', 'Washing Plants', 'Vacuum Forming', 'Strainers and Grading', 'Parts and Other'
];
const standardSpecs = [
  ['Motor power', 'موٹر کی طاقت'], ['Screw diameter', 'سکرو کا قطر'],
  ['Gearbox', 'گیئر باکس'], ['Output capacity', 'پیداواری صلاحیت'],
  ['Power supply', 'بجلی کی سپلائی'], ['Heating', 'ہیٹنگ'],
  ['Dimensions', 'سائز (ابعاد)'], ['Weight', 'وزن']
];
const emptyMachine: MachineContent = {
  slug: '', status: 'draft', name_en: '', name_ur: '', category: '',
  summary_en: '', summary_ur: '', specs: [], parts: [], faq: [], media: []
};

export function MachineEditor({initial}: {initial?: MachineContent}) {
  const router = useRouter();
  const [machine, setMachine] = useState<MachineContent>(initial ?? emptyMachine);
  const [date, setDate] = useState(isoToKarachiDate(initial?.published_at));
  const [slugEdited, setSlugEdited] = useState(Boolean(initial));
  const [photos, setPhotos] = useState<Photo[]>((initial?.media ?? []).map((item, index) => ({
    id: String(index), item, alt_en: item.alt_en, alt_ur: item.alt_ur, kind: item.kind
  })));
  const objectUrls = useRef(new Set<string>());
  const advanced = useRef<HTMLDetailsElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const urls = objectUrls.current;
    return () => { for (const url of urls) URL.revokeObjectURL(url); };
  }, []);

  function field<K extends keyof MachineContent>(key: K, value: MachineContent[K]) {
    setMachine((current) => ({...current, [key]: value}));
  }
  function changePhoto(id: string, changes: Partial<Photo>) {
    setPhotos((current) => current.map((photo) => photo.id === id ? {...photo, ...changes} : photo));
  }
  function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    const selected = Array.from(files);
    if (selected.some((file) => !file.type.startsWith('image/'))) {
      setError('Choose image files only.'); return;
    }
    if (selected.length + photos.length > 12) {
      setError('A machine can have at most 12 photos or media items.'); return;
    }
    setError('');
    const additions = selected.map((file) => {
      const preview = URL.createObjectURL(file);
      objectUrls.current.add(preview);
      return {id: crypto.randomUUID(), file, preview, alt_en: '', alt_ur: '', kind: 'photo' as const};
    });
    setPhotos((current) => [...current, ...additions]);
  }
  function movePhoto(index: number, direction: number) {
    setPhotos((current) => {
      const next = [...current];
      [next[index], next[index + direction]] = [next[index + direction], next[index]];
      return next;
    });
  }
  function removePhoto(photo: Photo) {
    if (photo.preview) {
      URL.revokeObjectURL(photo.preview);
      objectUrls.current.delete(photo.preview);
    }
    setPhotos((current) => current.filter((entry) => entry.id !== photo.id));
  }
  function addStandardRows() {
    const existing = new Set(machine.specs.map((spec) => spec.label_en));
    field('specs', [...machine.specs, ...standardSpecs.filter(([label]) => !existing.has(label))
      .map(([label_en, label_ur]) => ({label_en, label_ur, value: ''}))]);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(machine.slug)) {
      if (advanced.current) advanced.current.open = true;
      setError('Enter a slug using lowercase ASCII letters, numbers and hyphens.');
      return;
    }
    setBusy(true);
    try {
      const originalDate = isoToKarachiDate(initial?.published_at);
      const published_at = date && date === originalDate ? initial?.published_at : karachiDateToIso(date);
      const media: MediaItem[] = [];
      for (const [index, photo] of photos.entries()) {
        let item = photo.item;
        if (photo.file) {
          setProgress('Uploading photo ' + (index + 1) + ' of ' + photos.length + '…');
          const image = photo.uploaded?.slug === machine.slug ? photo.uploaded.image :
            await uploadMachineImage(photo.file, machine.slug, index);
          changePhoto(photo.id, {uploaded: {slug: machine.slug, image}});
          item = {...image, alt_en: photo.alt_en.trim() || machine.name_en, alt_ur: photo.alt_ur, kind: photo.kind};
        }
        if (item) media.push({...item, alt_en: photo.alt_en.trim() || machine.name_en, alt_ur: photo.alt_ur, kind: photo.kind});
      }
      setProgress('Saving…');
      const result = await saveMachine(initial?.slug ?? null, {...machine, media, published_at});
      if (!result.ok) { setError(result.error ?? 'Could not save the machine.'); return; }
      router.push('/admin/machines');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not upload or save the machine. Please try again.');
    } finally {
      setBusy(false);
      setProgress('');
    }
  }

  return <form className="admin-editor" onSubmit={submit}>
    <p className="admin-notice">Only write true specifications. Do not invent numbers, awards or customer names.</p>
    <p>Urdu is optional. If empty, the Urdu page shows English.</p>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <div className="admin-editor__grid">
      <label>Name (English)<input required value={machine.name_en} onChange={(event) => {
        const name_en = event.target.value;
        setMachine((current) => ({...current, name_en, slug: slugEdited ? current.slug : slugFromName(name_en)}));
      }} /></label>
      <label>Category<select value={machine.category} onChange={(event) => field('category', event.target.value)}>
        <option value="">Select a category</option>
        {machine.category && !categories.includes(machine.category) && <option value={machine.category}>{machine.category}</option>}
        {categories.map((category) => <option key={category} value={category}>{category}</option>)}
      </select></label>
      <label>Summary (English)<textarea value={machine.summary_en} onChange={(event) => field('summary_en', event.target.value)} /></label>
      <label>Status<select value={machine.status} onChange={(event) => field('status', event.target.value as MachineContent['status'])}>
        <option value="draft">Draft</option><option value="published">Published</option>
      </select></label>
    </div>
    {machine.status === 'draft' && <p>Drafts are hidden from the public machine list. Use Preview to see them.</p>}
    <fieldset className="admin-editor__section"><legend>Photos</legend>
      <label>Add photos (up to 12)<input type="file" accept="image/*" multiple disabled={busy || photos.length >= 12}
        onChange={(event) => { addPhotos(event.target.files); event.target.value = ''; }} /></label>
      {photos.map((photo, index) => {
        const src = photo.preview ?? (photo.item && 'url' in photo.item ? photo.item.url :
          photo.item && 'file' in photo.item ? '/media/machines/' + machine.slug + '/' + photo.item.file : '');
        return <div className="admin-editor__row" key={photo.id}>
          {src && <img className="admin-photo-preview" src={src} alt={photo.alt_en || 'Machine photo preview'} />}
          <label>Alt text (English, optional)<input value={photo.alt_en} onChange={(event) => changePhoto(photo.id, {alt_en: event.target.value})} /></label>
          <label>Kind<select value={photo.kind} onChange={(event) => changePhoto(photo.id, {kind: event.target.value as Photo['kind']})}>
            <option value="photo">Photo</option><option value="illustration">Illustration</option>
            {photo.kind === 'video' && <option value="video">Video</option>}
          </select></label>
          <div className="admin-actions">
            <button type="button" disabled={index === 0 || busy} onClick={() => movePhoto(index, -1)}>Move up</button>
            <button type="button" disabled={index === photos.length - 1 || busy} onClick={() => movePhoto(index, 1)}>Move down</button>
            <button type="button" disabled={busy} onClick={() => removePhoto(photo)}>Remove</button>
          </div>
        </div>;
      })}
    </fieldset>
    <details className="admin-editor__section"><summary>Urdu text (optional)</summary>
      <div className="admin-editor__grid">
        <label>Name (Urdu)<input dir="rtl" value={machine.name_ur} onChange={(event) => field('name_ur', event.target.value)} /></label>
        <label>Summary (Urdu)<textarea dir="rtl" value={machine.summary_ur} onChange={(event) => field('summary_ur', event.target.value)} /></label>
        {photos.map((photo, index) => <label key={photo.id}>Photo {index + 1} alt text (Urdu)
          <input dir="rtl" value={photo.alt_ur} onChange={(event) => changePhoto(photo.id, {alt_ur: event.target.value})} />
        </label>)}
      </div>
    </details>
    <details className="admin-editor__section"><summary>Specifications</summary>
      <button type="button" onClick={addStandardRows}>Add standard rows</button>
      {machine.specs.map((spec, index) => <div className="admin-editor__row" key={index}>
        {(['label_en', 'label_ur', 'value'] as const).map((key) => <label key={key}>
          {({label_en: 'Label (English)', label_ur: 'Label (Urdu)', value: 'Value'})[key]}
          <input dir={key === 'label_ur' ? 'rtl' : undefined} value={spec[key]} onChange={(event) =>
            field('specs', machine.specs.map((item, i) => i === index ? {...item, [key]: event.target.value} : item))} />
        </label>)}
        <button type="button" onClick={() => field('specs', machine.specs.filter((_, i) => i !== index))}>Remove</button>
      </div>)}
      <button type="button" onClick={() => field('specs', [...machine.specs, {label_en: '', label_ur: '', value: ''}])}>Add specification</button>
    </details>
    <details className="admin-editor__section"><summary>FAQ</summary>
      {machine.faq.map((faq, index) => <div className="admin-editor__row" key={index}>
        {(['q_en', 'a_en', 'q_ur', 'a_ur'] as const).map((key) => <label key={key}>
          {({q_en: 'Question (English)', a_en: 'Answer (English)', q_ur: 'Question (Urdu)', a_ur: 'Answer (Urdu)'})[key]}
          <textarea dir={key.endsWith('_ur') ? 'rtl' : undefined} value={faq[key]} onChange={(event) =>
            field('faq', machine.faq.map((item, i) => i === index ? {...item, [key]: event.target.value} : item))} />
        </label>)}
        <button type="button" onClick={() => field('faq', machine.faq.filter((_, i) => i !== index))}>Remove</button>
      </div>)}
      <button type="button" onClick={() => field('faq', [...machine.faq, {q_en: '', a_en: '', q_ur: '', a_ur: ''}])}>Add FAQ</button>
    </details>
    <details ref={advanced} className="admin-editor__section"><summary>Advanced (slug, publish date)</summary>
      <div className="admin-editor__grid">
        <label>Slug<input disabled={Boolean(initial)} value={machine.slug}
          onChange={(event) => { setSlugEdited(true); field('slug', event.target.value); }} /></label>
        <label>Publish date (optional, empty = publish now)<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      </div>
    </details>
    {progress && <p role="status">{progress} <progress aria-label="Save in progress" /></p>}
    <button className="admin-button admin-button--primary" disabled={busy} type="submit">{busy ? 'Working…' : 'Save machine'}</button>
  </form>;
}
