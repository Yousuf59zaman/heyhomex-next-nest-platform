import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface ItemResponse {
  data: {
    id: string;
    name: string;
    slug: string;
    serials: number;
    status: number;
  };
}

interface ListResponse {
  data: {
    data: Array<{
      id: string;
      name: string;
      slug: string;
      serials: number;
      status: number;
    }>;
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin frontend-menu-position contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const stamp = `Menu position ${Date.now()}`;
  const slugStamp = `menu-position-${Date.now()}`;

  beforeAll(async () => {
    const fixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = fixture.createNestApplication();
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
    const admin = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'ADMIN' })
      .expect(201);
    const citizen = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'KAMAINA' })
      .expect(201);
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(admin.text).data.token}`,
    };
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizen.text).data.token}`,
    };
  });

  afterAll(async () => {
    const items = await prisma.frontendMenuPosition.findMany({
      where: { name: { startsWith: stamp } },
      select: { id: true },
    });
    const ids = items.map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.frontendMenuPosition.deleteMany({
        where: { id: { in: ids } },
      });
    }
    await app.close();
  });

  it('supports source-compatible position CRUD, filters, trash, and restore', async () => {
    const created = await request(server)
      .post('/api/admin/positions')
      .set(adminBearer)
      .send({
        name: `${stamp} header`,
        slug: `${slugStamp}-header`,
        serials: 9,
        status: 1,
      })
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      name: `${stamp} header`,
      slug: `${slugStamp}-header`,
      serials: 9,
      status: 1,
    });
    await request(server)
      .put(`/api/admin/positions/${item.id}`)
      .set(adminBearer)
      .send({
        name: `${stamp} header updated`,
        slug: `${slugStamp}-header-updated`,
        serials: 4,
        status: 0,
      })
      .expect(200);
    const listed = await request(server)
      .post('/api/admin/positions/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: 'header updated', status: 0 })
      .expect(201);
    const listBody = json<ListResponse>(listed.text);
    expect(listBody.data.permissions).toEqual({
      add: true,
      edit: true,
      delete: true,
    });
    expect(listBody.data.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: item.id, serials: 4, status: 0 }),
      ]),
    );
    await request(server)
      .delete(`/api/admin/positions/${item.id}`)
      .set(adminBearer)
      .expect(200);
    const trashed = await request(server)
      .post('/api/admin/positions/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: stamp, trashed: 'only' })
      .expect(201);
    expect(json<ListResponse>(trashed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    await request(server)
      .post(`/api/admin/positions/restore/${item.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('rejects invalid, duplicate, and citizen requests', async () => {
    await request(server)
      .post('/api/admin/positions')
      .set(adminBearer)
      .send({ name: `${stamp} invalid`, slug: 'Invalid Slug', serials: 0 })
      .expect(400);
    await request(server)
      .post('/api/admin/positions')
      .set(adminBearer)
      .send({
        name: `${stamp} duplicate`,
        slug: 'primary-navigation',
        serials: 2,
        status: 1,
      })
      .expect(409);
    await request(server)
      .post('/api/admin/positions/all')
      .set(citizenBearer)
      .send({ page: 1, length: 10 })
      .expect(403);
  });
});
