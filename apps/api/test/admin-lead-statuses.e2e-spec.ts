import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface LeadStatusResponse {
  data: {
    id: string;
    name: string;
    status: number;
    created_at: string;
  };
}

interface LeadStatusListResponse {
  data: {
    data: LeadStatusResponse['data'][];
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin lead-status contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const stamp = `Lead status ${Date.now()}`;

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
    const fixtures = await prisma.leadStatusOption.findMany({
      where: { name: { startsWith: stamp } },
      select: { id: true },
    });
    const ids = fixtures.map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.leadStatusOption.deleteMany({
        where: { id: { in: ids } },
      });
    }
    await app.close();
  });

  it('supports source-compatible create, list, update, search, and delete', async () => {
    const created = await request(server)
      .post('/api/admin/lead-statuses/store')
      .set(adminBearer)
      .send({ name: `${stamp} New`, status: 1 })
      .expect(201);
    const createdBody = json<LeadStatusResponse>(created.text).data;
    expect(createdBody).toMatchObject({ name: `${stamp} New`, status: 1 });

    const listed = await request(server)
      .get('/api/admin/lead-statuses/list')
      .query({ page: 1, length: 5, search: stamp, status: 1 })
      .set(adminBearer)
      .expect(200);
    const listBody = json<LeadStatusListResponse>(listed.text);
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
      .post(`/api/admin/lead-statuses/${createdBody.id}/update`)
      .set(adminBearer)
      .send({
        name: `${stamp} Updated`,
        status: 0,
        _method: 'PATCH',
      })
      .expect(201);
    expect(json<LeadStatusResponse>(updated.text).data).toMatchObject({
      id: createdBody.id,
      name: `${stamp} Updated`,
      status: 0,
    });

    await request(server)
      .post(`/api/admin/lead-statuses/${createdBody.id}/delete`)
      .set(adminBearer)
      .send({ _method: 'DELETE' })
      .expect(201);
    const afterDelete = await request(server)
      .get('/api/admin/lead-statuses/list')
      .query({ page: 1, length: 10, search: stamp })
      .set(adminBearer)
      .expect(200);
    expect(json<LeadStatusListResponse>(afterDelete.text).data.data).toEqual(
      [],
    );
  });

  it('rejects blank, duplicate, and invalid status values', async () => {
    await request(server)
      .post('/api/admin/lead-statuses/store')
      .set(adminBearer)
      .send({ name: '   ', status: 1 })
      .expect(400);
    await request(server)
      .post('/api/admin/lead-statuses/store')
      .set(adminBearer)
      .send({ name: 'New', status: 1 })
      .expect(409);
    await request(server)
      .post('/api/admin/lead-statuses/store')
      .set(adminBearer)
      .send({ name: `${stamp} invalid`, status: 2 })
      .expect(400);
  });

  it('rejects citizen access', async () => {
    await request(server)
      .get('/api/admin/lead-statuses/list')
      .set(citizenBearer)
      .expect(403);
  });
});
