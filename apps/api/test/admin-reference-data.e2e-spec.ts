import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface ReferenceResponse {
  data: { id: string; status: number } & Record<string, string | number>;
}

interface ReferenceListResponse {
  data: {
    data: Array<{ id: string; status: number } & Record<string, unknown>>;
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin reference-data contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const stamp = `r${Date.now()}`;
  const countryCodeSeed = Date.now() % 676;
  const alpha2 = `${String.fromCharCode(65 + Math.floor(countryCodeSeed / 26))}${String.fromCharCode(65 + (countryCodeSeed % 26))}`;
  const alpha3 = `Q${alpha2}`;
  const numericCode = 100 + (Date.now() % 800);
  const currencyCode = `Q${stamp.slice(-5).toUpperCase()}`;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
    server = app.getHttpServer() as Server;
    prisma = app.get(PrismaService);

    const adminLogin = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'ADMIN' })
      .expect(201);
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(adminLogin.text).data.token}`,
    };

    const citizenLogin = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'KAMAINA' })
      .expect(201);
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizenLogin.text).data.token}`,
    };
  });

  afterAll(async () => {
    const [countries, currencies] = await Promise.all([
      prisma.country.findMany({
        where: { enShortName: { startsWith: stamp } },
        select: { id: true },
      }),
      prisma.currency.findMany({
        where: { name: { startsWith: stamp } },
        select: { id: true },
      }),
    ]);
    const ids = [...countries, ...currencies].map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.country.deleteMany({
        where: { id: { in: countries.map(({ id }) => id) } },
      });
      await prisma.currency.deleteMany({
        where: { id: { in: currencies.map(({ id }) => id) } },
      });
    }
    await app.close();
  });

  it('supports source-compatible country CRUD, filters, trash, and restore', async () => {
    const created = await request(server)
      .post('/api/admin/countries')
      .set(adminBearer)
      .send({
        num_code: numericCode,
        alpha_2_code: alpha2.toLowerCase(),
        alpha_3_code: alpha3.toLowerCase(),
        en_short_name: `${stamp} country`,
        nationality: `${stamp} nationality`,
        status: 1,
      })
      .expect(201);
    const createdBody = json<ReferenceResponse>(created.text).data;
    expect(createdBody).toMatchObject({
      num_code: numericCode,
      alpha_2_code: alpha2,
      alpha_3_code: alpha3,
      status: 1,
    });

    const listed = await request(server)
      .post('/api/admin/countries/all')
      .set(adminBearer)
      .send({
        paginate: true,
        page: 1,
        length: 5,
        search: alpha2,
        status: 1,
        trashed: '',
      })
      .expect(201);
    const listBody = json<ReferenceListResponse>(listed.text);
    expect(listBody.data.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: createdBody.id, status: 1 }),
      ]),
    );
    expect(listBody.data.meta).toMatchObject({
      current_page: 1,
      per_page: 5,
    });
    expect(listBody.data.permissions).toEqual({
      add: true,
      edit: true,
      delete: true,
    });

    const updated = await request(server)
      .put(`/api/admin/countries/${createdBody.id}`)
      .set(adminBearer)
      .send({
        num_code: numericCode,
        alpha_2_code: alpha2,
        alpha_3_code: alpha3,
        en_short_name: `${stamp} country updated`,
        nationality: `${stamp} nationality updated`,
        status: 0,
      })
      .expect(200);
    expect(json<ReferenceResponse>(updated.text).data).toMatchObject({
      id: createdBody.id,
      en_short_name: `${stamp} country updated`,
      status: 0,
    });

    await request(server)
      .delete(`/api/admin/countries/${createdBody.id}`)
      .set(adminBearer)
      .expect(200);
    const trashed = await request(server)
      .post('/api/admin/countries/all')
      .set(adminBearer)
      .send({
        page: 1,
        length: 10,
        search: `${stamp} country updated`,
        trashed: 'only',
      })
      .expect(201);
    expect(json<ReferenceListResponse>(trashed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: createdBody.id })]),
    );
    await request(server)
      .post(`/api/admin/countries/restore/${createdBody.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('supports source-compatible currency CRUD, filters, trash, and restore', async () => {
    const created = await request(server)
      .post('/api/admin/currencies')
      .set(adminBearer)
      .send({
        name: `${stamp} currency`,
        code: currencyCode.toLowerCase(),
        exchange_rate: 1.234567,
        status: 1,
      })
      .expect(201);
    const createdBody = json<ReferenceResponse>(created.text).data;
    expect(createdBody).toMatchObject({
      name: `${stamp} currency`,
      code: currencyCode,
      exchange_rate: 1.234567,
      status: 1,
    });

    const listed = await request(server)
      .post('/api/admin/currencies/all')
      .set(adminBearer)
      .send({
        page: 1,
        length: 5,
        search: currencyCode,
        status: 1,
      })
      .expect(201);
    expect(json<ReferenceListResponse>(listed.text).data.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: createdBody.id, status: 1 }),
      ]),
    );

    await request(server)
      .put(`/api/admin/currencies/${createdBody.id}`)
      .set(adminBearer)
      .send({
        name: `${stamp} currency updated`,
        code: currencyCode,
        exchange_rate: 2.5,
        status: 0,
      })
      .expect(200);
    await request(server)
      .delete(`/api/admin/currencies/${createdBody.id}`)
      .set(adminBearer)
      .expect(200);
    const trashed = await request(server)
      .post('/api/admin/currencies/all')
      .set(adminBearer)
      .send({
        page: 1,
        length: 10,
        search: currencyCode,
        trashed: 'only',
      })
      .expect(201);
    expect(json<ReferenceListResponse>(trashed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: createdBody.id })]),
    );
    await request(server)
      .post(`/api/admin/currencies/restore/${createdBody.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('rejects incomplete reference records and non-admin access', async () => {
    await request(server)
      .post('/api/admin/countries')
      .set(adminBearer)
      .send({ en_short_name: `${stamp} incomplete`, status: 1 })
      .expect(400);
    await request(server)
      .post('/api/admin/currencies/all')
      .set(citizenBearer)
      .send({ page: 1, length: 10 })
      .expect(403);
  });
});
