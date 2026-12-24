'use client';

import {useEffect, useRef, useState, type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import type {DocumentType, PublicDocument, Knowledge} from '@/lib/public-documents';
import type {Collection} from '@/lib/document-collections';
import {saveDocument} from '@/lib/admin-document-actions';
import {uploadContentImage} from '@/lib/admin-image-upload';
import {isoToKarachiDate, karachiDateToIso, slugFromName} from '@/lib/machine-editor-helpers.mjs';
import {SafeMarkdown} from '@/components/SafeMarkdown';

/* eslint-disable @next/next/no-img-element */
type Media = Knowledge['media'][number];
type Photo = {id: string; item?: Media; file?: File; preview?: string};
type Fact = {label_en: string; label_ur: string; value: string};
type Faq = {q_en: string; a_en: string; q_ur: string; a_ur: string};
type Fields = {
  slug: string; status: 'draft' | 'published'; name_en: string; name_ur: string;
  summary_en: string; summary_ur: string; body_en: string; body_ur: string;
  category: Knowledge['category']; related: string[]; location: string; year: string;
  customer_name: string; customer_permission: boolean; facts: Fact[]; faq: Faq[];
};

export function DocumentEditor({type, collection, initial, machines}: {
  type: DocumentType; collection: Collection; initial?: PublicDocument; machines: Array<{slug: string; name: string}>
}) {
  const router = useRouter();
  const [fields, setFields] = useState<Fields>(() => ({
    slug: initial?.slug ?? '', status: initial?.status ?? 'draft',
    name_en: initial ? ('title_en' in initial ? initial.title_en : initial.name_en) : '',
    name_ur: initial ? ('title_ur' in initial ? initial.title_ur : initial.name_ur) : '',
    summary_en: initial?.summary_en ?? '', summary_ur: initial?.summary_ur ?? '',
    body_en: initial?.body_en ?? '', body_ur: initial?.body_ur ?? '',
    category: initial && 'category' in initial ? initial.category : 'explainer',
    related: initial ? ('machines_used' in initial ? initial.machines_used : initial.related_machines) : [],
    location: initial && 'location' in initial ? initial.location : '',
    year: initial && 'year' in initial && initial.year ? String(initial.year) : '',
    customer_name: initial && 'customer_name' in initial ? initial.customer_name ?? '' : '',
    customer_permission: initial && 'customer_permission' in initial ? initial.customer_permission : false,
    facts: initial && 'facts' in initial ? initial.facts : [],
    faq: initial && 'faq' in initial ? initial.faq : []
  }));
  const [photos, setPhotos] = useState<Photo[]>(() => {
    const items = initial?.media?.length ? initial.media : initial && 'cover' in initial && initial.cover ? [initial.cover] : [];
    return items.map((item, index) => ({id: String(index), item}));
  });
  const [date, setDate] = useState(isoToKarachiDate(initial?.published_at));
  const [slugEdited, setSlugEdited] = useState(Boolean(initial));
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const current = urls.current;
    return () => { for (const url of current) URL.revokeObjectURL(url); };
  }, []);
  function field<K extends keyof Fields>(key: K, value: Fields[K]) {
    setFields((current) => ({...current, [key]: value}));
  }
  function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    const selected = Array.from(files);
    if (selected.some((file) => !file.type.startsWith('image/')) || photos.length + selected.length > 12) {
      setError('Choose image files only, up to 12 per item.'); return;
    }
    setError('');
    setPhotos((current) => [...current, ...selected.map((file) => {
      const preview = URL.createObjectURL(file);
      urls.current.add(preview);
      return {id: crypto.randomUUID(), file, preview};
    })]);
  }
  function move(index: number, offset: number) {
    setPhotos((current) => {
      const next = [...current];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
  }
  function remove(photo: Photo) {
    if (photo.preview) { URL.revokeObjectURL(photo.preview); urls.current.delete(photo.preview); }
    setPhotos((current) => current.filter((item) => item.id !== photo.id));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fields.slug)) { setError('Enter a valid slug in Advanced.'); return; }
    if (fields.year && !/^\d{4}$/.test(fields.year)) { setError('Enter a four-digit year or leave it empty.'); return; }
    setBusy(true);
    try {
      const media: Media[] = [];
      for (const [index, photo] of photos.entries()) {
        if (photo.file) {
          const image = await uploadContentImage(photo.file, collection, fields.slug, index);
          const item: Media = {...image, alt_en: fields.name_en, alt_ur: fields.name_ur, kind: 'photo'};
          media.push(item);
          setPhotos((current) => current.map((entry) => entry.id === photo.id ? {id: entry.id, item} : entry));
        } else if (photo.item) media.push(photo.item);
      }
      const {name_en, name_ur, related, year, ...rest} = fields;
      const published_at = date && date === isoToKarachiDate(initial?.published_at)
        ? initial?.published_at : karachiDateToIso(date);
      const common = {...rest, published_at: published_at ?? null, media,
        faq: fields.faq.filter((entry) => entry.q_en.trim() && entry.a_en.trim()),
        facts: fields.facts.filter((entry) => entry.value.trim())};
      const input = type === 'knowledge' ? {...common, title_en: name_en, title_ur: name_ur, related_machines: related} :
        type === 'industries' ? {...common, name_en, name_ur, related_machines: related} :
          {...common, name_en, name_ur, machines_used: related, year: year ? Number(year) : undefined};
      const result = await saveDocument(type, initial?.slug ?? null, input);
      if (!result.ok) { setError(result.error ?? 'Could not save content.'); return; }
      router.replace('/admin/' + collection + '/' + encodeURIComponent(fields.slug) + '/edit');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not upload or save content.');
    } finally { setBusy(false); }
  }
  return <form className="admin-editor" onSubmit={submit}>
    <p className="admin-notice">Only write true facts. Do not invent numbers, awards or customer names.</p>
    <p>Urdu is optional. If empty, the Urdu page shows English.</p>
    {error && <p role="alert" className="admin-error">{error}</p>}
    <div className="admin-editor__grid">
      <label>{type === 'knowledge' ? 'Title' : 'Name'} (English)<input required value={fields.name_en} onChange={(event) => {
        const name_en = event.target.value;
        setFields((current) => ({...current, name_en, slug: slugEdited ? current.slug : slugFromName(name_en)}));
      }} /></label>
      <label>Status<select value={fields.status} onChange={(event) => field('status', event.target.value as Fields['status'])}>
        <option value="draft">Draft</option><option value="published">Published</option>
      </select></label>
      <label>Summary (English)<textarea value={fields.summary_en} onChange={(event) => field('summary_en', event.target.value)} /></label>
      {type === 'knowledge' && <label>Category<select value={fields.category} onChange={(event) => field('category', event.target.value as Fields['category'])}>
        {(['explainer', 'guide', 'glossary', 'news'] as const).map((category) => <option key={category}>{category}</option>)}
      </select></label>}
    </div>
    <fieldset className="admin-editor__section"><legend>Body (English, Markdown)</legend>
      <div className="admin-actions">
        <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>Write</button>
        <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>Preview</button>
      </div>
      {preview ? <SafeMarkdown text={fields.body_en} contentsLabel="Contents" /> :
        <label>Markdown text<textarea rows={14} value={fields.body_en} onChange={(event) => field('body_en', event.target.value)} /></label>}
    </fieldset>
    <fieldset className="admin-editor__section"><legend>{type === 'projects' ? 'Photos' : 'Cover and photos'}</legend>
      <label>Add photos (up to 12)<input type="file" accept="image/*" multiple disabled={busy || photos.length >= 12}
        onChange={(event) => { addPhotos(event.target.files); event.target.value = ''; }} /></label>
      {photos.map((photo, index) => {
        const src = photo.preview ?? (photo.item && 'url' in photo.item ? photo.item.url :
          photo.item && 'file' in photo.item ? '/media/' + type + '/' + fields.slug + '/' + photo.item.file : '');
        return <div className="admin-editor__row" key={photo.id}>
          {src && <img className="admin-photo-preview" src={src} alt={'Photo ' + (index + 1)} />}
          <div className="admin-actions">
            <button type="button" disabled={index === 0 || busy} onClick={() => move(index, -1)}>Move up</button>
            <button type="button" disabled={index === photos.length - 1 || busy} onClick={() => move(index, 1)}>Move down</button>
            <button type="button" disabled={busy} onClick={() => remove(photo)}>Remove</button>
          </div>
        </div>;
      })}
    </fieldset>
    <fieldset className="admin-editor__section"><legend>{type === 'projects' ? 'Machines used' : 'Related machines'}</legend>
      <label>Select machines (optional)<select multiple value={fields.related} onChange={(event) =>
        field('related', Array.from(event.target.selectedOptions, (option) => option.value))}>
        {machines.map((machine) => <option key={machine.slug} value={machine.slug}>{machine.name}</option>)}
      </select></label>
    </fieldset>
    {type === 'projects' && <fieldset className="admin-editor__section"><legend>Project details</legend>
      <p>Only real numbers. Get customer permission before naming them.</p>
      <div className="admin-editor__grid">
        <label>Location<input value={fields.location} onChange={(event) => field('location', event.target.value)} /></label>
        <label>Year (optional)<input inputMode="numeric" value={fields.year} onChange={(event) => field('year', event.target.value)} /></label>
        <label>Customer name (optional)<input value={fields.customer_name} onChange={(event) => field('customer_name', event.target.value)} /></label>
      </div>
      <label className="admin-checkbox"><input type="checkbox" checked={fields.customer_permission} onChange={(event) =>
        field('customer_permission', event.target.checked)} />I have the customer&apos;s permission to show their name and photos</label>
      <h2>Facts</h2>
      {fields.facts.map((fact, index) => <div className="admin-editor__row" key={index}>
        {(['label_en', 'label_ur', 'value'] as const).map((key) => <label key={key}>{key === 'label_en' ? 'Label (English)' : key === 'label_ur' ? 'Label (Urdu)' : 'Value'}
          <input dir={key === 'label_ur' ? 'rtl' : undefined} value={fact[key]} onChange={(event) =>
            field('facts', fields.facts.map((entry, i) => i === index ? {...entry, [key]: event.target.value} : entry))} /></label>)}
        <button type="button" onClick={() => field('facts', fields.facts.filter((_, i) => i !== index))}>Remove</button>
      </div>)}
      <button type="button" onClick={() => field('facts', [...fields.facts, {label_en: '', label_ur: '', value: ''}])}>Add fact</button>
    </fieldset>}
    <details className="admin-editor__section"><summary>Urdu text (optional)</summary>
      <div className="admin-editor__grid">
        {(['name_ur', 'summary_ur', 'body_ur'] as const).map((key) => <label key={key}>
          {key === 'name_ur' ? 'Title or name (Urdu)' : key === 'summary_ur' ? 'Summary (Urdu)' : 'Body (Urdu)'}
          <textarea dir="rtl" value={fields[key]} onChange={(event) => field(key, event.target.value)} />
        </label>)}
      </div>
    </details>
    <details className="admin-editor__section"><summary>FAQ</summary>
      {fields.faq.map((faq, index) => <div className="admin-editor__row" key={index}>
        {(['q_en', 'a_en', 'q_ur', 'a_ur'] as const).map((key) => <label key={key}>{({q_en: 'Question (English)', a_en: 'Answer (English)', q_ur: 'Question (Urdu)', a_ur: 'Answer (Urdu)'})[key]}
          <textarea dir={key.endsWith('_ur') ? 'rtl' : undefined} value={faq[key]} onChange={(event) =>
            field('faq', fields.faq.map((entry, i) => i === index ? {...entry, [key]: event.target.value} : entry))} /></label>)}
        <button type="button" onClick={() => field('faq', fields.faq.filter((_, i) => i !== index))}>Remove</button>
      </div>)}
      <button type="button" onClick={() => field('faq', [...fields.faq, {q_en: '', a_en: '', q_ur: '', a_ur: ''}])}>Add FAQ</button>
    </details>
    <details className="admin-editor__section"><summary>Advanced (slug, publish date)</summary>
      <div className="admin-editor__grid">
        <label>Slug<input disabled={Boolean(initial)} value={fields.slug} onChange={(event) => { setSlugEdited(true); field('slug', event.target.value); }} /></label>
        <label>Publish date (optional, empty = publish now)<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      </div>
    </details>
    <button className="admin-button admin-button--primary" disabled={busy} type="submit">{busy ? 'Working…' : 'Save content'}</button>
  </form>;
}
