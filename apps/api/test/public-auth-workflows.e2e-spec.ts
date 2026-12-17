import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { RoleSlug } from '@prisma/client';
import { hash } from 'bcryptjs';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface ChallengeResponse {
  status: boolean;
  message: string;
  data: { expires_in: number; reviewer_code?: string };
}

interface FlowTokenResponse {
  status: boolean;
  data: { registration_token?: string; reset_token?: string };
}

interface SessionResponse {
  status: boolean;
  data: {
    token: string;
    user: {
      id: string;
      email: string;
      user_onboard_profile_status: number;
      current_user_type: { id: RoleSlug; slug: string };
    };
  };
}

interface QuestionsResponse {
  status: boolean;
  data: Array<{
    id: string;
    question: string;
    answers: Array<{ id: string; answer: string }>;
  }>;
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Public authentication and onboarding workflows', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let accountId = '';
  let bearer: { Authorization: string };

  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `public-auth-${stamp}@example.test`;
  const unverifiedEmail = `unverified-${stamp}@example.test`;
  const originalPassword = 'PublicAuth123!';
  const nextPassword = 'PublicAuth456!';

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
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({
      where: { email: { in: [email, unverifiedEmail] } },
      select: { id: true },
    });
    const ids = users.map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({
        where: {
          OR: [{ userId: { in: ids } }, { entityId: { in: ids } }],
        },
      });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.authChallenge.deleteMany({
      where: { email: { in: [email, unverifiedEmail] } },
    });
    await app.close();
  });

  it('registers a verified citizen and prevents invalid roles or token reuse', async () => {
    const challenge = await request(server)
      .post('/api/auth/register/request')
      .send({ email: `  ${email.toUpperCase()}  ` })
      .expect(201);
    const challengePayload = json<ChallengeResponse>(challenge.text);
    expect(challengePayload.data.expires_in).toBe(600);
    expect(challengePayload.data.reviewer_code).toMatch(/^\d{6}$/);
    const code = challengePayload.data.reviewer_code;
    if (!code) throw new Error('Local reviewer code was not returned');

    await request(server)
      .post('/api/auth/register/verify')
      .send({ email, code: code === '000000' ? '111111' : '000000' })
      .expect(401);

    const verified = await request(server)
      .post('/api/auth/register/verify')
      .send({ email, code })
      .expect(201);
    const registrationToken = json<FlowTokenResponse>(verified.text).data
      .registration_token;
    expect(registrationToken).toEqual(expect.any(String));
    if (!registrationToken) throw new Error('Registration token missing');

    const registration = {
      registration_token: registrationToken,
      first_name: 'Public',
      last_name: 'Auth QA',
      password: originalPassword,
      role: RoleSlug.KAMAINA,
      profession: 'Home buyer',
      country_code: '+1',
      phone: '8085550142',
    };

    await request(server)
      .post('/api/auth/register')
      .send({ ...registration, role: RoleSlug.AGENT })
      .expect(400);

    const created = await request(server)
      .post('/api/auth/register')
      .send(registration)
      .expect(201);
    const session = json<SessionResponse>(created.text).data;
    accountId = session.user.id;
    bearer = { Authorization: `Bearer ${session.token}` };
    expect(session.user).toMatchObject({
      email,
      user_onboard_profile_status: 0,
      current_user_type: { id: RoleSlug.KAMAINA, slug: 'kamaina' },
    });

    const stored = await prisma.user.findUniqueOrThrow({
      where: { id: accountId },
      include: { roles: true },
    });
    expect(stored.emailVerifiedAt).toBeInstanceOf(Date);
    expect(stored.onboardingComplete).toBe(false);
    expect(stored.roles.map(({ role }) => role)).toEqual([RoleSlug.KAMAINA]);

    await request(server)
      .post('/api/auth/register')
      .send(registration)
      .expect(401);

    await request(server)
      .post('/api/auth/login')
      .send({ email, password: originalPassword, role: RoleSlug.AGENT })
      .expect(403);
  });

  it('returns role-specific questions and persists a complete onboarding profile', async () => {
    const questions = await request(server)
      .get('/api/auth/onboarding/questions')
      .set(bearer)
      .expect(200);
    const payload = json<QuestionsResponse>(questions.text);
    expect(payload.data.length).toBeGreaterThan(0);

    const answers = payload.data.map((question) =>
      question.answers[0]
        ? { question_id: question.id, answer_id: question.answers[0].id }
        : { question_id: question.id, answer_text: 'Flexible preference' },
    );
    await request(server)
      .post('/api/auth/onboarding')
      .set(bearer)
      .send({ answers: answers.slice(0, -1) })
      .expect(400);

    const completed = await request(server)
      .post('/api/auth/onboarding')
      .set(bearer)
      .send({ answers })
      .expect(201);
    expect(
      json<{ data: { user_onboard_profile_status: number } }>(completed.text)
        .data.user_onboard_profile_status,
    ).toBe(1);

    const stored = await prisma.user.findUniqueOrThrow({
      where: { id: accountId },
      include: { onboardingAnswers: true },
    });
    expect(stored.onboardingComplete).toBe(true);
    expect(stored.onboardingAnswers).toHaveLength(payload.data.length);
    expect(
      new Set(stored.onboardingAnswers.map(({ questionId }) => questionId))
        .size,
    ).toBe(payload.data.length);
  });

  it('uses generic reset requests and changes the password with a one-use token', async () => {
    const generic = await request(server)
      .post('/api/auth/password/forgot')
      .send({ email: `missing-${stamp}@example.test` })
      .expect(201);
    expect(
      json<ChallengeResponse>(generic.text).data.reviewer_code,
    ).toBeUndefined();

    const requested = await request(server)
      .post('/api/auth/password/forgot')
      .send({ email })
      .expect(201);
    const code = json<ChallengeResponse>(requested.text).data.reviewer_code;
    expect(code).toMatch(/^\d{6}$/);
    if (!code) throw new Error('Password-reset reviewer code missing');

    const verified = await request(server)
      .post('/api/auth/password/verify')
      .send({ email, code })
      .expect(201);
    const resetToken = json<FlowTokenResponse>(verified.text).data.reset_token;
    if (!resetToken) throw new Error('Password-reset token missing');

    await request(server)
      .post('/api/auth/password/reset')
      .send({ reset_token: resetToken, password: originalPassword })
      .expect(400);

    await request(server)
      .post('/api/auth/password/reset')
      .send({ reset_token: resetToken, password: nextPassword })
      .expect(201);

    await request(server)
      .post('/api/auth/password/reset')
      .send({ reset_token: resetToken, password: 'PublicAuth789!' })
      .expect(401);

    await request(server)
      .post('/api/auth/login')
      .send({ email, password: originalPassword })
      .expect(401);
    const signedIn = await request(server)
      .post('/api/auth/login')
      .send({ email, password: nextPassword })
      .expect(201);
    expect(json<SessionResponse>(signedIn.text).data.user).toMatchObject({
      id: accountId,
      user_onboard_profile_status: 1,
    });
  });

  it('blocks unverified credentials and reports honest social-provider availability', async () => {
    const password = 'Unverified123!';
    await prisma.user.create({
      data: {
        email: unverifiedEmail,
        passwordHash: await hash(password, 4),
        firstName: 'Unverified',
        lastName: 'QA',
        status: 'ACTIVE',
        currentRole: RoleSlug.KAMAINA,
        roles: { create: { role: RoleSlug.KAMAINA } },
      },
    });
    await request(server)
      .post('/api/auth/login')
      .send({ email: unverifiedEmail, password })
      .expect(403);

    const providers = await request(server)
      .get('/api/auth/social/providers')
      .expect(200);
    const providerState = json<{
      data: {
        google: { enabled: boolean };
        apple: { enabled: boolean };
        facebook: { enabled: boolean };
      };
    }>(providers.text).data;
    expect(providerState.google.enabled).toBe(false);
    expect(providerState.apple.enabled).toBe(false);
    expect(providerState.facebook.enabled).toBe(false);
    await request(server).get('/api/auth/google/url?role=KAMAINA').expect(503);
    await request(server).get('/api/auth/google/url?role=AGENT').expect(400);
  });
});
