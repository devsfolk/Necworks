'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {site} from '@/lib/site';

export function PartsRequestForm() {
  const t = useTranslations('PublicPages');
  const [type, setType] = useState('catalog');
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [message, setMessage] = useState('');
  const text = [
    `${t('requestType')}: ${t(type)}`,
    `${t('machineOrPart')}: ${name}`,
    `${t('quantity')}: ${quantity}`,
    `${t('message')}: ${message}`
  ].join('\n');
  const whatsapp = new URL(site.whatsapp);
  whatsapp.searchParams.set('text', text);
  const email = `mailto:${site.email}?subject=${encodeURIComponent(t('partsRequest'))}&body=${encodeURIComponent(text)}`;
  return <form className="public-form" onSubmit={(event) => event.preventDefault()}>
    <label>{t('requestType')}<select value={type} onChange={(event) => setType(event.target.value)}>
      {['catalog', 'custom', 'repair'].map((option) => <option value={option} key={option}>{t(option)}</option>)}
    </select></label>
    <label>{t('machineOrPart')}<input value={name} onChange={(event) => setName(event.target.value)} /></label>
    <label>{t('quantity')}<input type="number" min="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
    <label>{t('message')}<textarea value={message} onChange={(event) => setMessage(event.target.value)} /></label>
    <div className="public-actions">
      <a className="button button--primary" data-track="quote_click" href={whatsapp.toString()} target="_blank" rel="noopener noreferrer">{t('sendWhatsapp')}</a>
      <a className="button" data-track="quote_click" href={email}>{t('sendEmail')}</a>
    </div>
    <p>{t('photoNote')}</p>
  </form>;
}
