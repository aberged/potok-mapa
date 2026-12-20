import { describe, expect, it } from 'vitest';
import fixtures from './feed-creator-posts.json';
import { translator } from './i18n';
import type { PotokTemplate } from './potok';
import {
  builtInTemplates,
  cleanedValues,
  customTemplate,
  emptyValues,
  encodeBuiltIn,
  missingFields,
  nameField,
  startingValues,
  type FieldValues,
} from './templates';

const t = translator('sr');
const templates = builtInTemplates(t);
const byId = new Map(templates.map((template) => [template.id, template]));

describe('built-in templates', () => {
  it('write the same descriptions as FeedCreator and Potok', () => {
    const posts = fixtures.posts as unknown as {
      template: string;
      fields: FieldValues;
      description: string;
    }[];

    for (const post of posts) {
      const template = byId.get(post.template)!;
      expect(template, post.template).toBeTruthy();

      const { description, descriptionFormat } = encodeBuiltIn(template, post.fields, t);
      expect(descriptionFormat, post.template).toBe('html');
      expect(description, `${post.template} ${JSON.stringify(post.fields)}`).toBe(post.description);
    }
  });

  it('are the ten of Potok, those of pictures first', () => {
    expect(templates.map((template) => template.id)).toEqual([
      'gallery',
      'photo',
      'article',
      'quote',
      'event',
      'list',
      'link',
      'notice',
      'question',
      'text',
    ]);
  });

  it('keeps a picture the form sent from the device, as Potok stores it', () => {
    const photo = byId.get('photo')!;
    const { description, descriptionFormat } = encodeBuiltIn(
      photo,
      { ...emptyValues(photo), title: 'Jutro', image: '/pictures/i/42' },
      t,
    );

    expect(descriptionFormat).toBe('html');
    expect(description).toContain('<img src="/pictures/i/42" alt="Jutro">');
  });

  it('write free text as Markdown without a marker', () => {
    const text = byId.get('text')!;
    expect(encodeBuiltIn(text, { source: '**Sve**' }, t)).toEqual({
      description: '**Sve**',
      descriptionFormat: 'markdown',
    });
  });

  it('name the required fields still empty', () => {
    const article = byId.get('article')!;
    const values = emptyValues(article);

    expect(missingFields(article, values)).toEqual(['Naslov']);
    expect(missingFields(article, { ...values, title: 'Naslov' })).toEqual([]);
  });

  it('clean values for rendering, dropping empty rows and pairing captions with pictures', () => {
    const gallery = byId.get('gallery')!;
    const values = {
      ...emptyValues(gallery),
      title: ' Dan ',
      pictures: ['', ' https://a.rs/1.jpg ', ''],
      captions: ['x', ' Prva ', 'y'],
    };

    expect(cleanedValues(gallery, values)).toEqual({
      title: 'Dan',
      look: 'slides',
      pictures: ['https://a.rs/1.jpg'],
      captions: ['Prva'],
    });
  });

  it("takes a group's own template as Potok lists it", () => {
    const listed: PotokTemplate = {
      id: 'custom:7',
      name: 'Prijava',
      purpose: 'Rupa i slika.',
      rev: 2,
      own: false,
      owner: 'Kraj',
      thumbnail: '<p>Prijava</p>',
      fields: [
        { key: 'opis', label: 'Opis', kind: 'textarea', required: true, hint: '', options: [] },
        {
          key: 'vrsta',
          label: 'Vrsta',
          kind: 'choice',
          required: false,
          hint: '',
          options: ['rupa', 'svetlo'],
        },
        {
          key: 'slike',
          label: 'Slike',
          kind: 'pictures',
          required: false,
          hint: '',
          options: [],
          captions: 'slike_captions',
        },
      ],
    };

    const template = customTemplate(listed);

    expect(template.builtIn).toBe(false);
    expect(template.owner).toBe('Kraj');
    expect(template.fields.map((field) => field.key)).toEqual(['opis', 'vrsta', 'slike']);
    expect(template.fields[1].options).toEqual([
      { value: 'rupa', label: 'rupa' },
      { value: 'svetlo', label: 'svetlo' },
    ]);
    expect(template.fields[2].captions).toBe('slike_captions');
    expect(template.fields[2].max).toBe(20);
    expect(emptyValues(template)).toEqual({
      opis: '',
      vrsta: 'rupa',
      slike: [],
      slike_captions: [],
    });
  });
});

describe("a new place's name in its template", () => {
  const custom = (fields: Pick<PotokTemplate['fields'][number], 'key' | 'kind' | 'required'>[]) =>
    customTemplate({
      id: 'custom:7',
      name: 'Prijava',
      purpose: '',
      rev: 1,
      own: true,
      owner: null,
      thumbnail: '',
      fields: fields.map((field) => ({ ...field, label: field.key, hint: '', options: [] })),
    });

  it('goes into the title, the name or the question of a built-in one', () => {
    expect(templates.map((template) => [template.id, nameField(template)?.label])).toEqual([
      ['gallery', 'Naslov'],
      ['photo', 'Naslov'],
      ['article', 'Naslov'],
      ['quote', undefined],
      ['event', 'Naziv'],
      ['list', 'Naslov'],
      ['link', 'Naslov'],
      ['notice', 'Naslov'],
      ['question', 'Pitanje'],
      ['text', undefined],
    ]);
  });

  it('fills only that field, trimmed, which is then no longer missing', () => {
    const notice = byId.get('notice')!;
    const values = startingValues(notice, ' Rupa kod škole ');

    expect(values).toEqual({ ...emptyValues(notice), title: 'Rupa kod škole' });
    expect(missingFields(notice, values)).toEqual([]);

    const quote = byId.get('quote')!;
    expect(startingValues(quote, 'Rupa kod škole')).toEqual(emptyValues(quote));
  });

  it("goes into the first required short text of a group's own", () => {
    const template = custom([
      { key: 'nadnaslov', kind: 'text', required: false },
      { key: 'question', kind: 'textarea', required: true },
      { key: 'lokal', kind: 'text', required: true },
      { key: 'adresa', kind: 'text', required: true },
    ]);

    expect(startingValues(template, 'Kod Mike')).toEqual({
      nadnaslov: '',
      question: '',
      lokal: 'Kod Mike',
      adresa: '',
    });
  });

  it("goes nowhere in a group's own without one", () => {
    const template = custom([
      { key: 'naslov', kind: 'text', required: false },
      { key: 'opis', kind: 'textarea', required: true },
    ]);

    expect(startingValues(template, 'Kod Mike')).toEqual(emptyValues(template));
  });
});
