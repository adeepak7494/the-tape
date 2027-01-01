import 'reflect-metadata';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Client } from 'pg';
import request from 'supertest';
import { AppModule } from './app.module';
import { ImportService } from './content/import.service';
import { MailService } from './mail/mail.service';
import { DatabaseService } from './db/database.service';

describe('API', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const admin = new Client({ connectionString: 'postgres://tape:tape@localhost:5434/tape' });
    await admin.connect();
    const found = await admin.query(`SELECT 1 FROM pg_database WHERE datname = 'tape_test'`);
    if (!found.rowCount) await admin.query('CREATE DATABASE tape_test');
    await admin.end();

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
    await app.init();
    await app.get(DatabaseService).migrate();
    await reset();
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('keeps editor routes to the writer role', async () => {
    const http = app.getHttpServer();
    const reader = await request(http).post('/api/trial').send({ email: 'role-check@example.com', password: 'trial-pass-1', source: 'role-test' }).expect(201);
    await request(http).get('/api/editor/posts').expect(401);
    await request(http).get('/api/editor/posts').set('Authorization', `Bearer ${reader.body.token}`).expect(403);
  });

  it('starts an emailed trial only from the link, and resets a password once', async () => {
    const http = app.getHttpServer();
    const mail = app.get(MailService);
    const sent: string[] = [];
    const on = jest.spyOn(mail, 'enabled').mockReturnValue(true);
    const send = jest.spyOn(mail, 'send').mockImplementation(async (_to, _subject, text) => { sent.push(text); });
    const lastToken = () => decodeURIComponent(/token=([^\s]+)/.exec(sent[sent.length - 1])![1]);
    const email = 'owner@example.com';

    const asked = await request(http).post('/api/trial').send({ email, password: 'attacker-pass', source: 'test' }).expect(201);
    expect(asked.body).toEqual({ pending: true });
    await request(http).post('/api/login').send({ email, password: 'attacker-pass' }).expect(401);

    const welcome = lastToken();
    await request(http).get('/api/editor/posts').set('Authorization', `Bearer ${welcome}`).expect(401);
    const started = await request(http).post('/api/password').send({ token: welcome, password: 'owner-pass-1' }).expect(201);
    expect(started.body.entitled).toBe(true);
    await request(http).post('/api/password').send({ token: welcome, password: 'owner-pass-2' }).expect(400);

    await request(http).post('/api/password/forgot').send({ email }).expect(201);
    await request(http).post('/api/password').send({ token: lastToken(), password: 'owner-pass-3' }).expect(201);
    await request(http).post('/api/login').send({ email, password: 'owner-pass-3' }).expect(201);
    const before = sent.length;
    await request(http).post('/api/password/forgot').send({ email: 'nobody@example.com' }).expect(201);
    expect(sent.length).toBe(before);

    on.mockRestore();
    send.mockRestore();
  });

  it('hides paid text, paid charts, and drafts from anonymous readers', async () => {
    const writer = await writerToken();
    await request(app.getHttpServer()).post('/api/editor/charts').set('Authorization', writer).send({
      id: 'secret-chart', title: 'Secret paid chart', isSample: true, source: 'sample', x: ['1'], series: [{ name: 'Hidden', values: [1] }],
    }).expect(201);
    await request(app.getHttpServer()).post('/api/editor/posts').set('Authorization', writer).send(postBody({
      slug: 'hidden-draft', status: 'draft', publishedAt: null, access: 'free', body: 'Not live yet.',
    })).expect(201);
    await request(app.getHttpServer()).post('/api/editor/posts').set('Authorization', writer).send(postBody({
      slug: 'paid-with-secret-chart',
      access: 'paid',
      status: 'published',
      body: 'Public lead.\n\n<!--more-->\n\nSecret section.\n\n{{chart:secret-chart}}',
    })).expect(201);
    await request(app.getHttpServer()).post('/api/editor/posts').set('Authorization', writer).send(postBody({
      slug: 'open-note',
      access: 'free',
      status: 'published',
      body: 'Anyone can read this.\n\n<!--more-->\n\nAnd this too.',
    })).expect(201);

    const anon = await request(app.getHttpServer()).get('/api/posts/position-size-that-decides').expect(200);
    expect(JSON.stringify(anon.body)).not.toContain('subscriber-only');
    expect(anon.body.paidMd).toBeUndefined();
    expect(anon.body.body).toBeUndefined();
    expect(anon.body.locked).toBe(true);
    expect(anon.body.previewMd).toContain('survivable');
    expect(anon.headers['cache-control']).toContain('no-store');

    const secret = await request(app.getHttpServer()).get('/api/posts/paid-with-secret-chart').expect(200);
    expect(JSON.stringify(secret.body)).not.toContain('Secret paid chart');
    expect(JSON.stringify(secret.body)).not.toContain('Secret section');

    const free = await request(app.getHttpServer()).get('/api/posts/open-note').expect(200);
    expect(free.body.previewMd).toContain('And this too.');
    expect(free.body.paidMd).toBeUndefined();
    expect(free.body.locked).toBe(false);

    const list = await request(app.getHttpServer()).get('/api/posts').expect(200);
    expect(JSON.stringify(list.body)).not.toContain('subscriber-only');
    expect(JSON.stringify(list.body)).not.toContain('hidden-draft');
    expect(list.body.some((post: { slug: string }) => post.slug === 'position-size-that-decides')).toBe(true);

    const missed = await request(app.getHttpServer()).get('/api/posts').query({ q: 'worksheet' }).expect(200);
    expect(missed.body).toEqual([]);
    const found = await request(app.getHttpServer()).get('/api/posts').query({ q: 'survivable' }).expect(200);
    expect(found.body.map((post: { slug: string }) => post.slug)).toContain('position-size-that-decides');

    await request(app.getHttpServer()).get('/api/posts/hidden-draft').expect(404);
    await request(app.getHttpServer()).get('/api/editor/posts').expect(401);

    const writerRead = await request(app.getHttpServer()).get('/api/posts/position-size-that-decides').set('Authorization', writer).expect(200);
    expect(writerRead.body.locked).toBe(false);
    expect(writerRead.body.paidMd).toContain('subscriber-only');
  });

  it('returns paid text to subscribers and the writer only', async () => {
    const trial = await request(app.getHttpServer()).post('/api/trial').send({
      email: 'reader@example.com', password: 'trial-pass', source: 'article:position-size-that-decides',
    }).expect(201);
    const open = await request(app.getHttpServer()).get('/api/posts/position-size-that-decides').set('Authorization', `Bearer ${trial.body.token}`).expect(200);
    expect(open.body.locked).toBe(false);
    expect(open.body.paidMd).toContain('subscriber-only');
    expect(open.body.previewMd).not.toContain('subscriber-only');

    const db = app.get(DatabaseService);
    await db.query(`UPDATE subscriptions SET status = 'trialing', trial_ends_at = now() - interval '1 day' WHERE subscriber_id = (SELECT id FROM subscribers WHERE email = 'reader@example.com')`);
    const later = await request(app.getHttpServer()).get('/api/posts/position-size-that-decides').set('Authorization', `Bearer ${trial.body.token}`).expect(200);
    expect(later.body.locked).toBe(false);
    const writer = await writerToken();
    const asWriter = await request(app.getHttpServer()).get('/api/posts/position-size-that-decides').set('Authorization', writer).expect(200);
    expect(asWriter.body.locked).toBe(false);

    await request(app.getHttpServer()).post('/api/subscribe').send({ email: 'news@example.com', source: 'home' }).expect(201);
    await request(app.getHttpServer()).post('/api/login').send({ email: 'news@example.com', password: 'trial-pass' }).expect(401);
    await request(app.getHttpServer()).get('/api/posts/position-size-that-decides').set('Authorization', 'Bearer not-a-token').expect(200);
  });

  it('exports a post in the markdown format and imports it back', async () => {
    const writer = await writerToken();
    const exported = await request(app.getHttpServer()).get('/api/editor/posts/position-size-that-decides/export').set('Authorization', writer).expect(200);
    expect(exported.headers['content-type']).toContain('text/markdown');
    expect(exported.text).toContain('<!--more-->');
    expect(exported.text).toContain('slug: position-size-that-decides');
    expect(exported.text).toContain('subscriber-only');
    const changed = exported.text.replace('still trading next year', 'still trading next month');
    const imported = await request(app.getHttpServer()).post('/api/editor/import').set('Authorization', writer).send({ markdown: changed }).expect(201);
    expect(imported.body.title).toContain('next month');
    const anon = await request(app.getHttpServer()).get('/api/posts/position-size-that-decides').expect(200);
    expect(anon.body.title).toContain('next month');
    expect(JSON.stringify(anon.body)).not.toContain('subscriber-only');
  });

  async function writerToken(): Promise<string> {
    const response = await request(app.getHttpServer()).post('/api/editor/login').send({
      email: 'editor@thetape.local', password: 'changeme123',
    }).expect(201);
    return `Bearer ${response.body.token}`;
  }

  async function reset(): Promise<void> {
    const db = app.get(DatabaseService);
    const name = await db.query<{ db: string }>(`SELECT current_database() AS db`);
    if (name[0].db !== 'tape_test') throw new Error(`Refusing to wipe ${name[0].db}`);
    await db.query(`TRUNCATE post_tags, posts, charts, subscriptions, subscriber_credentials, subscribers, writer_users, tags, series, authors RESTART IDENTITY CASCADE`);
    const importer = app.get(ImportService);
    await importer.importAll();
    await importer.seedWriter();
  }
});

function postBody(over: Record<string, unknown>) {
  return {
    slug: 'note',
    title: 'A note about sizing',
    dek: 'A short standfirst for the test post.',
    series: 'risk-desk',
    author: 'author-name',
    tags: ['position-sizing'],
    access: 'free',
    status: 'published',
    publishedAt: '2026-10-20T09:00:00+05:30',
    featured: false,
    body: 'Hello.',
    ...over,
  };
}
