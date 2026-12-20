import type { Translate } from './i18n';
import type { PotokContentFormat, PotokTemplate } from './potok';

// The built-in templates of a description, as FeedCreator and Potok write
// them, so a new place's description opens in Potok's editor with its form;
// and the templates a group makes itself (`listTemplates`), which Potok
// renders (`renderTemplate`). The words a template writes go through `t`,
// while the field names and the HTML stay the same as in FeedCreator.

export type FieldKind =
  | 'text'
  | 'textarea'
  | 'url'
  | 'date'
  | 'time'
  | 'choice'
  | 'level'
  | 'items'
  | 'image'
  | 'pictures'
  | 'video';

export type FieldOption = { value: string; label: string };

export type TemplateField = {
  key: string;
  label: string;
  kind: FieldKind;
  required: boolean;
  hint?: string;
  placeholder?: string;
  options?: FieldOption[];
  /** For `pictures`: the key their captions go under, one for each. */
  captions?: string;
  max?: number;
};

export type FieldValue = string | string[];
export type FieldValues = Record<string, FieldValue>;

/** A description template: one of the built-in ones or a group's own. */
export type Template = {
  id: string;
  name: string;
  purpose: string;
  fields: TemplateField[];
  /** Built-in templates are written here; a group's own come from Potok. */
  builtIn: boolean;
  /** For a group's own: the group it comes from, when the viewer sees it. */
  owner?: string | null;
  /** For a group's own: its HTML with samples, sanitized by Potok. */
  thumbnail?: string;
};

/** Where sample pictures stand in a template's sample. */
export const WAITING_IMAGE = 'https://potok.invalid/picture-on-its-way';

type Key = Parameters<Translate>[0];

const LOOKS = ['slides', 'cards', 'cinema', 'polaroid'];

export const MAX_ITEMS = 10;
export const MAX_CUSTOM_ITEMS = 30;
export const MAX_PICTURES = 20;

export function lookOptions(t: Translate): FieldOption[] {
  return [
    { value: 'slides', label: t('lookSlides') },
    { value: 'cards', label: t('lookCards') },
    { value: 'cinema', label: t('lookCinema') },
    { value: 'polaroid', label: t('lookPolaroid') },
  ];
}

export function levelOptions(t: Translate): FieldOption[] {
  return [
    { value: 'info', label: t('levelInfo') },
    { value: 'important', label: t('levelImportant') },
    { value: 'urgent', label: t('levelUrgent') },
  ];
}

const MONTHS: Key[] = [
  'monthJan',
  'monthFeb',
  'monthMar',
  'monthApr',
  'monthMay',
  'monthJun',
  'monthJul',
  'monthAug',
  'monthSep',
  'monthOct',
  'monthNov',
  'monthDec',
];

const WEEKDAYS: Key[] = [
  'weekdaySun',
  'weekdayMon',
  'weekdayTue',
  'weekdayWed',
  'weekdayThu',
  'weekdayFri',
  'weekdaySat',
];

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function lowerScheme(address: string): string {
  return address.replace(/^[a-z]+:/i, (scheme) => scheme.toLowerCase());
}

/** A web address a template may link to: http, https, mailto, or a bare host made https. */
export function webAddress(value: string): string {
  const text = value.trim();
  if (/\s/.test(text)) return '';
  if (/^(https?:\/\/|mailto:)./i.test(text)) return lowerScheme(text);
  if (/^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+([/?#].*)?$/u.test(text)) return `https://${text}`;
  return '';
}

/** A picture address a template may show: http, https, the group's avatar, or a picture of a description here. */
export function imageAddress(value: string): string {
  const text = value.trim();
  if (/^https?:\/\/\S+$/i.test(text)) return lowerScheme(text);
  if (/^\/avatar\/group\/\d+(\?\w+=\w+)?$/.test(text)) return text;
  if (/^\/pictures\/i\/[1-9]\d*$/.test(text)) return text;
  return '';
}

export function hostOf(address: string): string {
  try {
    return new URL(address).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function anchor(address: string, text: string): string {
  return `<a href="${escapeHtml(address)}" target="_blank" rel="noopener">${escapeHtml(text)}</a>`;
}

const INLINE =
  /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|(https?:\/\/[^\s<>]+)/g;

/** `**bold**`, `*italic*`, `[text](address)` and bare links, escaped, as a template shows them. */
export function inline(text: string, { links = true }: { links?: boolean } = {}): string {
  let out = '';
  let last = 0;

  for (const match of text.matchAll(INLINE)) {
    const [whole, linkText, linkUrl, strong, em, bare] = match;
    const at = match.index ?? 0;
    out += escapeHtml(text.slice(last, at));
    last = at + whole.length;

    if (strong !== undefined) {
      out += `<strong>${escapeHtml(strong)}</strong>`;
    } else if (em !== undefined) {
      out += `<em>${escapeHtml(em)}</em>`;
    } else if (linkText !== undefined && linkUrl !== undefined) {
      const address = webAddress(linkUrl);
      out += address ? (links ? anchor(address, linkText) : escapeHtml(linkText)) : escapeHtml(whole);
    } else if (bare !== undefined) {
      const trailing = bare.match(/[.,;:!?)]+$/)?.[0] ?? '';
      const url = bare.slice(0, bare.length - trailing.length);
      out += (links ? anchor(url, url) : escapeHtml(url)) + escapeHtml(trailing);
    }
  }

  return out + escapeHtml(text.slice(last));
}

/** Paragraphs separated by an empty line, with `style` on each. */
export function paragraphs(text: string, style = '', options: { links?: boolean } = {}): string {
  const open = style ? `<p style="${style}">` : '<p>';

  return text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .map((part) => `${open}${inline(part, options).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** A card's plain summary, at most `max` characters, with an ellipsis. */
export function summarize(text: string, max = 200): string {
  const plain = text
    .replace(
      INLINE,
      (
        whole,
        linkText: string | undefined,
        _url: string | undefined,
        strong: string | undefined,
        em: string | undefined,
        bare: string | undefined,
      ) => strong ?? em ?? linkText ?? bare ?? whole,
    )
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,;:]+$/, '')}…`;
}

/** One line, at most `max` characters. */
export function shortTitle(text: string, max = 120): string {
  const plain = text.replace(/\s+/g, ' ').trim();
  return plain.length <= max ? plain : `${plain.slice(0, max - 1).trimEnd()}…`;
}

/** FNV-1a of the description's HTML, as Potok and FeedCreator hash it. */
export function fnv1a(html: string): string {
  let hash = 0x811c9dc5;

  for (const unit of html.replace(/\r/g, '').trim()) {
    hash ^= unit.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193);
  }

  return (hash >>> 0).toString(16).padStart(8, '0');
}

function markerText(json: string): string {
  return json.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/--/g, '-\\u002d');
}

function metaDescription(card: string): string {
  const text = summarize(card);
  return text ? `<meta name="description" content="${escapeHtml(text)}">` : '';
}

function textOf(fields: FieldValues, key: string): string {
  const value = fields[key];
  return typeof value === 'string' ? value.trim() : '';
}

function listOf(fields: FieldValues, key: string): string[] {
  const value = fields[key];
  return Array.isArray(value) ? value.map((item) => item.trim()).filter((item) => item !== '') : [];
}

type DateParts = { day: number; month: string; weekday: string; year: number };

function dateParts(value: string, t: Translate): DateParts | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime()) || date.getMonth() !== month - 1) return null;

  return { day, month: t(MONTHS[month - 1]), weekday: t(WEEKDAYS[date.getDay()]), year };
}

function eventWhen(fields: FieldValues, t: Translate): string {
  const parts = dateParts(textOf(fields, 'date'), t);
  const time = textOf(fields, 'time');

  return [
    parts
      ? t('tplDateLine', {
          weekday: parts.weekday,
          day: parts.day,
          month: parts.month,
          year: parts.year,
        })
      : '',
    time ? t('tplAtTime', { n: time }) : '',
  ]
    .filter(Boolean)
    .join(' ');
}

type Level = { label: string; background: string; text: string; line: string };

function levelStyle(level: string, t: Translate): Level {
  if (level === 'important') {
    return { label: t('levelImportant'), background: '#fef3c7', text: '#78350f', line: '#f59e0b' };
  }
  if (level === 'urgent') {
    return { label: t('levelUrgent'), background: '#fee2e2', text: '#7f1d1d', line: '#dc2626' };
  }
  return { label: t('levelInfo'), background: '#dbeafe', text: '#1e3a8a', line: '#2563eb' };
}

const levelOf = (fields: FieldValues, t: Translate): Level => levelStyle(textOf(fields, 'level'), t);

const HEADING = 'border: none; padding: 0;';

function pictureOf(fields: FieldValues, alt: string): string {
  const address = imageAddress(textOf(fields, 'image'));
  return address ? `<img src="${escapeHtml(address)}" alt="${escapeHtml(alt)}">` : '';
}

function figureOf(fields: FieldValues, alt: string, caption: string): string {
  const picture = pictureOf(fields, alt);
  if (!picture) return '';
  return `<figure style="margin: 16px 0 0;">${picture}${caption ? `<figcaption>${inline(caption)}</figcaption>` : ''}</figure>`;
}

function renderArticle(fields: FieldValues): string {
  const kicker = textOf(fields, 'kicker');
  const title = textOf(fields, 'title');
  const lead = textOf(fields, 'lead');

  return [
    '<article>',
    kicker &&
      `<p style="margin: 0 0 10px;"><span style="background-color: #1e3a8a; color: #ffffff; font-size: 13px; font-weight: bold; padding: 3px 10px; border-radius: 99px;">${escapeHtml(kicker)}</span></p>`,
    `<h1 style="${HEADING} font-size: 32px; line-height: 1.15; margin: 0;">${escapeHtml(title)}</h1>`,
    lead && `<p style="font-size: 19px; line-height: 1.45; font-weight: bold; margin: 12px 0 0;">${inline(lead)}</p>`,
    figureOf(fields, title, textOf(fields, 'caption')),
    paragraphs(textOf(fields, 'body'), 'margin: 14px 0 0;'),
    '</article>',
  ].join('');
}

function renderPhoto(fields: FieldValues): string {
  const title = textOf(fields, 'title');
  const about = textOf(fields, 'about');

  return [
    `<figure style="margin: 0;">${pictureOf(fields, title)}</figure>`,
    `<h2 style="${HEADING} font-size: 24px; line-height: 1.2; margin: 12px 0 0;">${escapeHtml(title)}</h2>`,
    paragraphs(about, 'font-size: 17px; margin: 6px 0 0;'),
  ].join('');
}

function renderQuote(fields: FieldValues): string {
  const by = [textOf(fields, 'author'), textOf(fields, 'source')].filter(Boolean).join(', ');

  return [
    '<blockquote style="background-color: #1e3a8a; color: #ffffff; border: none; border-radius: 20px; padding: 28px 24px; margin: 0;">',
    '<p style="color: #93c5fd; font-size: 60px; font-weight: bold; line-height: 0.8; margin: 0;">“</p>',
    paragraphs(textOf(fields, 'quote'), 'font-size: 25px; font-weight: bold; line-height: 1.3; margin: 0 0 10px;', {
      links: false,
    }),
    by && `<p style="color: #bfdbfe; font-size: 16px; margin: 16px 0 0;">${escapeHtml(by)}</p>`,
    '</blockquote>',
  ].join('');
}

function renderEvent(fields: FieldValues, t: Translate): string {
  const date = dateParts(textOf(fields, 'date'), t);
  const place = textOf(fields, 'place');
  const more = webAddress(textOf(fields, 'more'));
  const when = eventWhen(fields, t);

  return [
    '<table style="display: block; margin: 0; width: 100%;"><tbody><tr>',
    date
      ? `<td style="border: none; padding: 0; vertical-align: middle; width: 76px;"><div style="background-color: #1e3a8a; color: #ffffff; border-radius: 16px; padding: 12px 8px; text-align: center;"><span style="display: block; font-size: 32px; font-weight: bold; line-height: 1;">${date.day}</span><span style="display: block; font-size: 14px; margin-top: 4px;">${date.month.slice(0, 3)}</span></div></td>`
      : '',
    `<td style="border: none; padding: 0 0 0 ${date ? 16 : 0}px; vertical-align: middle;">`,
    `<h1 style="${HEADING} font-size: 25px; line-height: 1.2; margin: 0;">${escapeHtml(textOf(fields, 'title'))}</h1>`,
    when && `<p style="font-weight: bold; margin: 6px 0 0;">${escapeHtml(when)}</p>`,
    place && `<p style="margin: 2px 0 0;">${escapeHtml(place)}</p>`,
    '</td></tr></tbody></table>',
    paragraphs(textOf(fields, 'about'), 'margin: 16px 0 0;'),
    more &&
      `<p style="margin: 14px 0 0;"><a href="${escapeHtml(more)}" target="_blank" rel="noopener">${t('tplMoreAboutEvent')}</a></p>`,
  ].join('');
}

function renderList(fields: FieldValues): string {
  const rows = listOf(fields, 'items')
    .slice(0, MAX_ITEMS)
    .map(
      (item, index) =>
        `<tr><td style="background-color: transparent; border: none; color: #3b82f6; font-size: 30px; font-weight: bold; line-height: 1.1; padding: 8px 14px 8px 0; text-align: right; vertical-align: top; width: 44px;">${index + 1}</td><td style="background-color: transparent; border: none; font-size: 18px; line-height: 1.4; padding: 10px 0; vertical-align: top;">${inline(item)}</td></tr>`,
    )
    .join('');

  return [
    `<h1 style="${HEADING} font-size: 28px; line-height: 1.2; margin: 0;">${escapeHtml(textOf(fields, 'title'))}</h1>`,
    paragraphs(textOf(fields, 'intro'), 'margin: 10px 0 0;'),
    rows && `<table style="display: block; margin: 10px 0 0; width: 100%;"><tbody>${rows}</tbody></table>`,
  ].join('');
}

function renderLink(fields: FieldValues, t: Translate): string {
  const address = webAddress(textOf(fields, 'address'));
  const host = hostOf(address);
  const title = textOf(fields, 'title');
  const picture = pictureOf(fields, title);

  return [
    '<div style="border: 1px solid #9ca3af; border-radius: 18px; padding: 16px;">',
    picture && `<p style="margin: 0 0 12px;">${picture}</p>`,
    host && `<p style="font-size: 14px; font-weight: bold; margin: 0 0 4px;">${escapeHtml(host)}</p>`,
    `<h2 style="${HEADING} font-size: 24px; line-height: 1.2; margin: 0;">${escapeHtml(title)}</h2>`,
    paragraphs(textOf(fields, 'about'), 'margin: 8px 0 0;'),
    address &&
      `<p style="font-weight: bold; margin: 12px 0 0;"><a href="${escapeHtml(address)}" target="_blank" rel="noopener">${t('tplReadMore')}</a></p>`,
    '</div>',
  ].join('');
}

function renderNotice(fields: FieldValues, t: Translate): string {
  const level = levelOf(fields, t);

  return [
    `<section style="background-color: ${level.background}; color: ${level.text}; border-left: 6px solid ${level.line}; border-radius: 14px; padding: 20px;">`,
    `<p style="font-size: 14px; font-weight: bold; margin: 0;">${level.label}</p>`,
    `<h1 style="${HEADING} font-size: 25px; line-height: 1.2; margin: 4px 0 0;">${escapeHtml(textOf(fields, 'title'))}</h1>`,
    paragraphs(textOf(fields, 'body'), 'margin: 10px 0 0;', { links: false }),
    '</section>',
  ].join('');
}

function renderQuestion(fields: FieldValues, t: Translate): string {
  return [
    '<div style="background-color: #134e4a; color: #ffffff; border-radius: 20px; padding: 32px 24px; text-align: center;">',
    `<h1 style="${HEADING} font-size: 29px; line-height: 1.25; margin: 0;">${escapeHtml(textOf(fields, 'question'))}</h1>`,
    paragraphs(textOf(fields, 'about'), 'color: #ccfbf1; font-size: 17px; margin: 12px 0 0;', { links: false }),
    `<p style="color: #99f6e4; font-size: 15px; font-weight: bold; margin: 20px 0 0;">${t('tplAnswerInChat')}</p>`,
    '</div>',
  ].join('');
}

function galleryPictures(fields: FieldValues): { address: string; caption: string }[] {
  const pictures = Array.isArray(fields.pictures) ? fields.pictures : [];
  const captions = Array.isArray(fields.captions) ? fields.captions : [];

  return pictures
    .map((picture, index) => ({
      address: imageAddress(typeof picture === 'string' ? picture.trim() : ''),
      caption: typeof captions[index] === 'string' ? captions[index].trim() : '',
    }))
    .filter(({ address }) => address !== '')
    .slice(0, MAX_PICTURES);
}

function galleryLook(fields: FieldValues): string {
  const look = textOf(fields, 'look');
  return LOOKS.some((value) => value === look) ? look : LOOKS[0];
}

function renderGallery(fields: FieldValues): string {
  const title = textOf(fields, 'title');
  const pictures = galleryPictures(fields)
    .map(({ address, caption }) => {
      const note = caption ? `<figcaption>${inline(caption)}</figcaption>` : '';
      return `<figure><img src="${escapeHtml(address)}" alt="${escapeHtml(caption || title)}">${note}</figure>`;
    })
    .join('');

  return [
    `<h2 style="${HEADING} font-size: 26px; line-height: 1.2; margin: 0;">${escapeHtml(title)}</h2>`,
    paragraphs(textOf(fields, 'about'), 'margin: 8px 0 0;'),
    pictures &&
      `<div data-potok-gallery="${galleryLook(fields)}" style="margin: 14px 0 0;"><div>${pictures}</div></div>`,
  ].join('');
}

/**
 * The ten built-in templates, with words in the viewer's language: the two of
 * pictures first, as a place is mostly shown, then the rest in Potok's order.
 */
export function builtInTemplates(t: Translate): Template[] {
  const field = (
    key: string,
    label: Key,
    kind: FieldKind,
    options: Partial<TemplateField> = {},
  ): TemplateField => ({ key, label: t(label), kind, required: false, ...options });

  return [
    {
      id: 'gallery',
      name: t('tplGallery'),
      purpose: t('tplGalleryPurpose'),
      builtIn: true,
      fields: [
        field('title', 'fTitle', 'text', { required: true }),
        field('about', 'fAbout', 'textarea'),
        field('look', 'fLook', 'choice', { options: lookOptions(t) }),
        field('pictures', 'fPictures', 'pictures', {
          required: true,
          captions: 'captions',
          max: MAX_PICTURES,
        }),
      ],
    },
    {
      id: 'photo',
      name: t('tplPhoto'),
      purpose: t('tplPhotoPurpose'),
      builtIn: true,
      fields: [
        field('image', 'fImage', 'image', { required: true }),
        field('title', 'fTitle', 'text', { required: true }),
        field('about', 'fAbout', 'textarea'),
      ],
    },
    {
      id: 'article',
      name: t('tplArticle'),
      purpose: t('tplArticlePurpose'),
      builtIn: true,
      fields: [
        field('kicker', 'fKicker', 'text', { placeholder: t('placeholderKicker') }),
        field('title', 'fTitle', 'text', { required: true }),
        field('lead', 'fLead', 'textarea', { hint: t('hintLead') }),
        field('image', 'fImage', 'image'),
        field('caption', 'fCaption', 'text'),
        field('body', 'fBody', 'textarea', { hint: t('hintBody') }),
      ],
    },
    {
      id: 'quote',
      name: t('tplQuote'),
      purpose: t('tplQuotePurpose'),
      builtIn: true,
      fields: [
        field('quote', 'fQuote', 'textarea', { required: true }),
        field('author', 'fAuthor', 'text'),
        field('source', 'fSource', 'text'),
      ],
    },
    {
      id: 'event',
      name: t('tplEvent'),
      purpose: t('tplEventPurpose'),
      builtIn: true,
      fields: [
        field('title', 'fName', 'text', { required: true }),
        field('date', 'fDate', 'date'),
        field('time', 'fTime', 'time'),
        field('place', 'fPlace', 'text'),
        field('about', 'fAbout', 'textarea'),
        field('more', 'fMore', 'url'),
      ],
    },
    {
      id: 'list',
      name: t('tplList'),
      purpose: t('tplListPurpose'),
      builtIn: true,
      fields: [
        field('title', 'fTitle', 'text', { required: true }),
        field('intro', 'fIntro', 'textarea'),
        field('items', 'fItems', 'items', { required: true, max: MAX_ITEMS }),
      ],
    },
    {
      id: 'link',
      name: t('tplLink'),
      purpose: t('tplLinkPurpose'),
      builtIn: true,
      fields: [
        field('address', 'fAddress', 'url', { required: true, placeholder: 'https://' }),
        field('title', 'fTitle', 'text', { required: true }),
        field('about', 'fAbout', 'textarea'),
        field('image', 'fImage', 'image'),
      ],
    },
    {
      id: 'notice',
      name: t('tplNotice'),
      purpose: t('tplNoticePurpose'),
      builtIn: true,
      fields: [
        field('level', 'fLevel', 'level', { options: levelOptions(t) }),
        field('title', 'fTitle', 'text', { required: true }),
        field('body', 'fBody', 'textarea'),
      ],
    },
    {
      id: 'question',
      name: t('tplQuestion'),
      purpose: t('tplQuestionPurpose'),
      builtIn: true,
      fields: [
        field('question', 'fQuestion', 'textarea', { required: true }),
        field('about', 'fAddition', 'textarea'),
      ],
    },
    {
      id: 'text',
      name: t('tplText'),
      purpose: t('tplTextPurpose'),
      builtIn: true,
      fields: [field('source', 'fBody', 'textarea', { required: true })],
    },
  ];
}

function renderBuiltIn(id: string, fields: FieldValues, t: Translate): string {
  switch (id) {
    case 'article':
      return renderArticle(fields);
    case 'photo':
      return renderPhoto(fields);
    case 'quote':
      return renderQuote(fields);
    case 'event':
      return renderEvent(fields, t);
    case 'list':
      return renderList(fields);
    case 'link':
      return renderLink(fields, t);
    case 'notice':
      return renderNotice(fields, t);
    case 'question':
      return renderQuestion(fields, t);
    case 'gallery':
      return renderGallery(fields);
    default:
      return textOf(fields, 'source');
  }
}

function builtInCard(id: string, fields: FieldValues, t: Translate): string {
  switch (id) {
    case 'article':
      return textOf(fields, 'lead') || textOf(fields, 'body');
    case 'photo':
      return textOf(fields, 'about');
    case 'quote':
      return [textOf(fields, 'author'), textOf(fields, 'source')].filter(Boolean).join(', ');
    case 'event':
      return [eventWhen(fields, t), textOf(fields, 'place'), textOf(fields, 'about')]
        .filter(Boolean)
        .join(' · ');
    case 'list':
      return textOf(fields, 'intro') || listOf(fields, 'items').slice(0, MAX_ITEMS).join(', ');
    case 'link':
      return textOf(fields, 'about') || hostOf(webAddress(textOf(fields, 'address')));
    case 'notice':
      return [levelOf(fields, t).label, textOf(fields, 'body')].filter(Boolean).join(': ');
    case 'question':
      return textOf(fields, 'about');
    case 'gallery':
      return textOf(fields, 'about');
    default:
      return '';
  }
}

/** A built-in template's description: the marker with a hash, then its HTML, or plain Markdown for free text. */
export function encodeBuiltIn(
  template: Template,
  fields: FieldValues,
  t: Translate,
): { description: string; descriptionFormat: PotokContentFormat } {
  if (template.id === 'text') {
    return { description: textOf(fields, 'source'), descriptionFormat: 'markdown' };
  }

  const html =
    metaDescription(builtInCard(template.id, fields, t)) + renderBuiltIn(template.id, fields, t);
  const hash = fnv1a(html);
  const marker = markerText(JSON.stringify({ v: 1, template: template.id, fields, hash }));

  return { description: `<!--potok-post ${marker}-->\n${html}`, descriptionFormat: 'html' };
}

/** A group's own template as `listTemplates` gives it. */
export function customTemplate(template: PotokTemplate): Template {
  return {
    id: template.id,
    name: template.name,
    purpose: template.purpose,
    builtIn: false,
    owner: template.owner,
    thumbnail: template.thumbnail,
    fields: template.fields.map((field) => ({
      key: field.key,
      label: field.label,
      kind: field.kind as FieldKind,
      required: field.required,
      hint: field.hint || undefined,
      options:
        field.kind === 'choice'
          ? field.options.map((option) => ({ value: option, label: option }))
          : undefined,
      captions: field.captions ?? (field.kind === 'pictures' ? `${field.key}_captions` : undefined),
      max: field.kind === 'items' ? MAX_CUSTOM_ITEMS : field.kind === 'pictures' ? MAX_PICTURES : undefined,
    })),
  };
}

/** Where a template's form starts: choices at their first option, lists empty. */
export function emptyValues(template: Template): FieldValues {
  const values: FieldValues = {};

  for (const field of template.fields) {
    if (field.kind === 'choice' || field.kind === 'level') {
      values[field.key] = field.options?.[0]?.value ?? '';
    } else if (field.kind === 'items' || field.kind === 'pictures') {
      values[field.key] = [];
      if (field.kind === 'pictures' && field.captions) values[field.captions] = [];
    } else {
      values[field.key] = '';
    }
  }

  return values;
}

/**
 * The field that names what a template describes: its first required short
 * text, as Potok names a post, or the question of the built-in template.
 * A quote and free text have none.
 */
export function nameField(template: Template): TemplateField | undefined {
  return template.fields.find(
    (field) =>
      field.required && (field.kind === 'text' || (template.builtIn && field.key === 'question')),
  );
}

/** Where a new place's form starts: empty, but for the place's name as its title. */
export function startingValues(template: Template, name: string): FieldValues {
  const values = emptyValues(template);
  const field = nameField(template);
  if (field) values[field.key] = name.trim();

  return values;
}

function fieldEmpty(field: TemplateField, values: FieldValues): boolean {
  const value = values[field.key];

  if (field.kind === 'items' || field.kind === 'pictures') {
    return !Array.isArray(value) || value.every((item) => item.trim() === '');
  }

  return typeof value !== 'string' || value.trim() === '';
}

/** The labels of a template's required fields still empty. */
export function missingFields(template: Template, values: FieldValues): string[] {
  return template.fields
    .filter((field) => field.required && fieldEmpty(field, values))
    .map((field) => field.label);
}

/** The values a template is rendered with: filled fields only, lists without empty rows. */
export function cleanedValues(template: Template, values: FieldValues): FieldValues {
  const out: FieldValues = {};

  for (const field of template.fields) {
    const value = values[field.key];

    if (field.kind === 'items') {
      const items = (Array.isArray(value) ? value : [])
        .map((item) => item.trim())
        .filter((item) => item !== '')
        .slice(0, field.max ?? MAX_CUSTOM_ITEMS);
      if (items.length > 0) out[field.key] = items;
    } else if (field.kind === 'pictures') {
      const pictures: string[] = [];
      const captions: string[] = [];
      const rows = Array.isArray(value) ? value : [];
      const notes = field.captions && Array.isArray(values[field.captions])
        ? (values[field.captions] as string[])
        : [];

      rows.forEach((picture, index) => {
        const address = typeof picture === 'string' ? picture.trim() : '';
        if (address === '') return;
        pictures.push(address);
        captions.push((notes[index] ?? '').trim());
      });

      const max = field.max ?? MAX_PICTURES;
      if (pictures.length > 0) {
        out[field.key] = pictures.slice(0, max);
        if (field.captions) out[field.captions] = captions.slice(0, max);
      }
    } else if (field.kind === 'choice' || field.kind === 'level') {
      const chosen =
        typeof value === 'string' && value !== '' ? value : (field.options?.[0]?.value ?? '');
      if (chosen !== '') out[field.key] = chosen;
    } else {
      const text = typeof value === 'string' ? value.trim() : '';
      if (text !== '') out[field.key] = text;
    }
  }

  return out;
}
