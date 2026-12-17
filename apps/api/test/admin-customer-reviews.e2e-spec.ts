import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface ReviewResponse {
  data: {
    id: string;
    plan_id: string;
    name: string;
    rating: number;
    review: string;
    plan: { id: string; name: string };
  };
}

interface ReviewListResponse {
  data: {
    data: ReviewResponse['data'][];
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin customer-review contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  let planId: string;
  const stamp = `review-${Date.now()}`;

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
    planId = (
      await prisma.plan.findUniqueOrThrow({
        where: { slug: 'homebuyer-essentials' },
        select: { id: true },
      })
    ).id;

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
    const fixtures = await prisma.customerReview.findMany({
      where: { name: { startsWith: stamp } },
      select: { id: true },
    });
    const ids = fixtures.map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.customerReview.deleteMany({ where: { id: { in: ids } } });
    }
    await app.close();
  });

  it('supports source-compatible CRUD, plan relation, search, trash, and restore', async () => {
    const created = await request(server)
      .post('/api/admin/customer-reviews')
      .set(adminBearer)
      .send({
        plan_id: planId,
        name: `${stamp} customer`,
        rating: 5,
        review: `${stamp} guided buying experience`,
      })
      .expect(201);
    const createdBody = json<ReviewResponse>(created.text).data;
    expect(createdBody).toMatchObject({
      plan_id: planId,
      name: `${stamp} customer`,
      rating: 5,
      plan: { id: planId, name: 'Homebuyer Essentials' },
    });

    const listed = await request(server)
      .post('/api/admin/customer-reviews/all')
      .set(adminBearer)
      .send({ page: 1, length: 5, search: stamp, trashed: '' })
      .expect(201);
    const listBody = json<ReviewListResponse>(listed.text);
    expect(listBody.data.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: createdBody.id, rating: 5 }),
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
      .put(`/api/admin/customer-reviews/${createdBody.id}`)
      .set(adminBearer)
      .send({
        plan_id: planId,
        name: `${stamp} customer updated`,
        rating: 4,
        review: `${stamp} updated review`,
      })
      .expect(200);
    expect(json<ReviewResponse>(updated.text).data).toMatchObject({
      id: createdBody.id,
      rating: 4,
      review: `${stamp} updated review`,
    });

    await request(server)
      .delete(`/api/admin/customer-reviews/${createdBody.id}`)
      .set(adminBearer)
      .expect(200);
    const trashed = await request(server)
      .post('/api/admin/customer-reviews/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: stamp, trashed: 'only' })
      .expect(201);
    expect(json<ReviewListResponse>(trashed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: createdBody.id })]),
    );
    await request(server)
      .post(`/api/admin/customer-reviews/restore/${createdBody.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('rejects invalid ratings and missing plans', async () => {
    await request(server)
      .post('/api/admin/customer-reviews')
      .set(adminBearer)
      .send({
        plan_id: planId,
        name: `${stamp} invalid rating`,
        rating: 6,
        review: 'Invalid rating fixture',
      })
      .expect(400);
    await request(server)
      .post('/api/admin/customer-reviews')
      .set(adminBearer)
      .send({
        plan_id: 'missing-plan',
        name: `${stamp} invalid plan`,
        rating: 5,
        review: 'Missing plan fixture',
      })
      .expect(404);
  });

  it('rejects citizen access', async () => {
    await request(server)
      .post('/api/admin/customer-reviews/all')
      .set(citizenBearer)
      .send({ page: 1, length: 10 })
      .expect(403);
  });
});
