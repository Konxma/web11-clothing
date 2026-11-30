require('reflect-metadata');
const { randomBytes, randomUUID } = require('node:crypto');
const { Test } = require('@nestjs/testing');
const { DataSource } = require('typeorm');
const request = require('supertest');

jest.setTimeout(20000);

describe('Каталог і OpenAPI', () => {
  let app, db, api, stylistJwt, buyerJwt, collection, otherCollection, dto;
  const emails = [];

  async function register(role) {
    const email = randomUUID() + '@example.com';
    const password = 'DemoPass123!';
    const { body: user } = await api.post('/auth/register').send({ email, password }).expect(201);
    emails.push(email);
    if (role !== 'BUYER') await db.query('UPDATE users SET role = $1 WHERE id = $2', [role, user.id]);
    const { body: session } = await api.post('/auth/login').send({ email, password }).expect(200);
    return session.accessToken;
  }

  beforeAll(async () => {
    if (!/(_test|_verification)$/.test(process.env.TEST_DB_NAME || '')) {
      throw new Error('Set TEST_DB_NAME to a dedicated test database ending in _test or _verification.');
    }
    process.env.DB_NAME = process.env.TEST_DB_NAME;
    process.env.JWT_ACCESS_SECRET = randomBytes(48).toString('hex');
    process.env.JWT_REFRESH_SECRET = randomBytes(48).toString('hex');
    const { AppModule } = require('../dist/app.module');
    const { configureApp } = require('../dist/configure-app');
    const fixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = fixture.createNestApplication({ logger: false });
    configureApp(app);
    db = app.get(DataSource);
    if (db.options.database !== process.env.TEST_DB_NAME) throw new Error('Unexpected database configuration');
    await db.runMigrations();
    await app.listen(0, '127.0.0.1');
    api = request(app.getHttpServer());
    stylistJwt = await register('STYLIST');
    buyerJwt = await register('BUYER');
    const createCollection = async () => (await api.post('/collections').auth(stylistJwt, { type: 'bearer' })
      .send({ name: 'Season ' + randomUUID(), season: 'Зима 2026' }).expect(201)).body;
    collection = await createCollection();
    otherCollection = await createCollection();
    dto = {
      title: 'Сорочка ' + randomUUID(), price: 1299.9, size: 'M', material: 'Льон', color: 'Бежевий',
      collectionId: collection.id, materials: [{ name: 'Льон ' + randomUUID() }],
      care: { washTemperature: 30, ironAllowed: true, instructions: 'Прати навиворіт' },
    };
  });

  afterAll(async () => {
    try {
      if (collection) await db.query('DELETE FROM collections WHERE id = $1', [collection.id]);
      if (otherCollection) await db.query('DELETE FROM collections WHERE id = $1', [otherCollection.id]);
      if (dto) await db.query('DELETE FROM materials WHERE name = $1', [dto.materials[0].name]);
      if (emails.length) await db.query('DELETE FROM users WHERE email = ANY($1)', [emails]);
    } finally {
      await app?.close();
    }
  });

  it('201 створює та зберігає товар у PostgreSQL', async () => {
    const { body: product } = await api.post('/clothes').auth(stylistJwt, { type: 'bearer' }).send(dto).expect(201);
    expect(product).toMatchObject({ id: expect.any(String), title: dto.title, size: 'M' });
    const { body: stored } = await api.get('/clothes/' + product.id).expect(200);
    expect(stored).toMatchObject({ id: product.id, collection: { id: collection.id }, care: dto.care });
  });

  it('400 відхиляє розмір поза enum', async () => {
    const { body } = await api.post('/clothes').auth(stylistJwt, { type: 'bearer' })
      .send({ ...dto, size: 'XXXL' }).expect(400);
    expect(body.message).toEqual(expect.arrayContaining([expect.stringContaining('size')]));
  });

  it('401 без JWT і 403 для BUYER', async () => {
    await api.post('/clothes').send(dto).expect(401);
    await api.post('/clothes').auth(buyerJwt, { type: 'bearer' }).send(dto).expect(403);
  });

  it('404 для відсутнього товару', async () => {
    await api.get('/clothes/' + randomUUID()).expect(404);
  });

  it('віддає Swagger UI та OpenAPI зі схемою Bearer', async () => {
    await api.get('/api/docs').expect(200).expect(/Swagger UI/);
    const { body } = await api.get('/api/docs-json').expect(200);
    expect(body.paths['/clothes'].post.tags).toEqual(['Одяг та взуття']);
    expect(body.paths['/clothes'].post.security).toEqual([{ bearer: [] }]);
    expect(body.components.schemas.CreateClothingDto.properties.size.enum).toContain('M');
  });

});
