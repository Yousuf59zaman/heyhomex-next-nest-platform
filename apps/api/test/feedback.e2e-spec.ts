import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface FeedbackItem {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  images: Array<{ id: string; url: string; sort_order: number }>;
}

interface ItemResponse {
  data: FeedbackItem;
}

interface ListResponse {
  data: {
    data: FeedbackItem[];
    meta: { current_page: number; per_page: number; total: number };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Feedback submission and admin-review contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const stamp = `Feedback ${Date.now()}`;
  const email = `feedback-${Date.now()}@heyhomex.example`;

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
    await prisma.feedback.deleteMany({ where: { email } });
    await app.close();
  });

  it('accepts public image feedback and exposes complete admin detail', async () => {
    const created = await request(server)
      .post('/api/feedback')
      .send({
        name: `${stamp} reviewer`,
        email,
        subject: `${stamp} map experience`,
        message: 'Search feedback with an emoji 😊 and reproducible context.',
        images: ['/images/logo.png', 'data:image/png;base64,iVBORw0KGgo='],
      })
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      name: `${stamp} reviewer`,
      email,
      subject: `${stamp} map experience`,
    });
    expect(item.images.map(({ url }) => url)).toEqual([
      '/images/logo.png',
      'data:image/png;base64,iVBORw0KGgo=',
    ]);
    expect(item.images.map(({ sort_order }) => sort_order)).toEqual([0, 1]);

    const searched = await request(server)
      .get('/api/admin/feedback/list')
      .query({ page: 1, length: 10, search: 'reproducible context' })
      .set(adminBearer)
      .expect(200);
    expect(json<ListResponse>(searched.text).data.data).toEqual([
      expect.objectContaining({ id: item.id, email }),
    ]);
  });

  it('rejects invalid public payloads and citizen admin access', async () => {
    await request(server)
      .post('/api/feedback')
      .send({
        name: `${stamp} invalid`,
        email: 'invalid-email',
        subject: 'Invalid feedback',
        message: 'Invalid email should be rejected.',
      })
      .expect(400);
    await request(server)
      .post('/api/feedback')
      .send({
        name: `${stamp} invalid media`,
        email,
        subject: 'Invalid media',
        message: 'Unsafe media should be rejected.',
        images: ['javascript:alert(1)'],
      })
      .expect(400);
    await request(server)
      .get('/api/admin/feedback/list')
      .set(citizenBearer)
      .expect(403);
  });
});
