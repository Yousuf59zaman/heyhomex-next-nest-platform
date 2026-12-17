import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface SubscriberItem {
  id: string;
  email: string;
  subscribed_at: string;
  expires_at: string | null;
  is_active: 0 | 1;
}

interface ListResponse {
  data: {
    data: SubscriberItem[];
    meta: { current_page: number; per_page: number; total: number };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin subscriber-list contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const email = `inactive-${Date.now()}@heyhomex.example`;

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
    await prisma.emailSubscriber.create({
      data: {
        email,
        subscribedAt: new Date('2026-06-01T12:00:00.000Z'),
        expiresAt: new Date('2026-07-01T12:00:00.000Z'),
        active: false,
      },
    });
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
    await prisma.emailSubscriber.deleteMany({ where: { email } });
    await app.close();
  });

  it('lists and filters subscriber lifecycle dates and status', async () => {
    const inactive = await request(server)
      .post('/api/admin/subscribes/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: email, status: 0 })
      .expect(201);
    expect(json<ListResponse>(inactive.text).data.data).toEqual([
      expect.objectContaining({
        email,
        is_active: 0,
        subscribed_at: '2026-06-01T12:00:00.000Z',
        expires_at: '2026-07-01T12:00:00.000Z',
      }),
    ]);

    const active = await request(server)
      .post('/api/admin/subscribes/all')
      .set(adminBearer)
      .send({
        page: 1,
        length: 10,
        search: 'reviewer@heyhomex.example',
        status: 1,
      })
      .expect(201);
    expect(json<ListResponse>(active.text).data.data).toEqual([
      expect.objectContaining({
        email: 'reviewer@heyhomex.example',
        is_active: 1,
      }),
    ]);
  });

  it('rejects citizen access', async () => {
    await request(server)
      .post('/api/admin/subscribes/all')
      .set(citizenBearer)
      .send({ page: 1, length: 10 })
      .expect(403);
  });
});
