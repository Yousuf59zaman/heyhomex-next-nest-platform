import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';

interface AuthResponse {
  data: { token: string };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Google Calendar connection contracts', () => {
  let app: INestApplication;
  let server: Server;
  let agentBearer: { Authorization: string };
  let advertiserBearer: { Authorization: string };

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
    const agent = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'AGENT' })
      .expect(201);
    const advertiser = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'ADVERTISER' })
      .expect(201);
    agentBearer = {
      Authorization: `Bearer ${json<AuthResponse>(agent.text).data.token}`,
    };
    advertiserBearer = {
      Authorization: `Bearer ${json<AuthResponse>(advertiser.text).data.token}`,
    };
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports a reviewer-safe disabled state without credentials', async () => {
    const response = await request(server)
      .get('/api/agent/calendar/google/status')
      .set(agentBearer)
      .expect(200);
    expect(
      json<{ data: { configured: boolean; connected: boolean } }>(response.text)
        .data,
    ).toEqual(expect.objectContaining({ configured: false, connected: false }));
    await request(server)
      .post('/api/agent/calendar/google/auth')
      .set(agentBearer)
      .expect(503);
  });

  it('enforces Agent role and callback input validation', async () => {
    await request(server)
      .get('/api/agent/calendar/google/status')
      .set(advertiserBearer)
      .expect(403);
    await request(server)
      .post('/api/agent/calendar/google/connect')
      .set(agentBearer)
      .send({ code: '', state: '' })
      .expect(400);
  });
});
