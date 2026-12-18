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

  it('are the ten of Potok, in its order', () => {
    expect(templates.map((template) => template.id)).toEqual([
      'article',
      'photo',
      'quote',
      'event',
      'list',
      'link',
      'notice',
      'question',
      'gallery',
      'text',
    ]);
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
