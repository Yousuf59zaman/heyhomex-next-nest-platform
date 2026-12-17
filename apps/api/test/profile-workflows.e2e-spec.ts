import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface ProfileResponse {
  data: {
    id: string;
    premium_profile_access: boolean;
    other_pic: Array<{ id: string; url: string }>;
    profile_video: Array<{ id: string; url: string }>;
    user_info: {
      first_name: string;
      broker_id: string | null;
      extension: string | null;
      about: string | null;
    };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Profile workflow contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let agentBearer: { Authorization: string };
  let advertiserBearer: { Authorization: string };
  let agentId: string;
  let original: Awaited<ReturnType<typeof profileSnapshot>>;

  const profileSnapshot = (id: string) =>
    prisma.user.findUniqueOrThrow({
      where: { id },
      select: {
        passwordHash: true,
        firstName: true,
        lastName: true,
        countryCode: true,
        phone: true,
        avatarUrl: true,
        profession: true,
        bio: true,
        coverImageUrl: true,
        otherPictures: true,
        profileVideos: true,
        licenseNumber: true,
        brokerId: true,
        phoneExtension: true,
        presentCity: true,
        presentPostalCode: true,
      },
    });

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
    const agentUser = await prisma.user.findUniqueOrThrow({
      where: { email: 'citizen.reviewer@heyhomex.local' },
      select: { id: true },
    });
    agentId = agentUser.id;
    original = await profileSnapshot(agentId);
  });

  afterAll(async () => {
    await prisma.user.update({
      where: { id: agentId },
      data: {
        ...original,
        otherPictures:
          original.otherPictures === null
            ? Prisma.JsonNull
            : (original.otherPictures as Prisma.InputJsonValue),
        profileVideos:
          original.profileVideos === null
            ? Prisma.JsonNull
            : (original.profileVideos as Prisma.InputJsonValue),
      },
    });
    await prisma.auditLog.deleteMany({
      where: { entityType: 'UserProfile', entityId: agentId },
    });
    await app.close();
  });

  it('returns the owned profile, entitlements, and active professions', async () => {
    const profile = await request(server)
      .get('/api/v1/profile')
      .set(agentBearer)
      .expect(200);
    const payload = json<ProfileResponse>(profile.text);
    expect(payload.data).toMatchObject({
      id: agentId,
      premium_profile_access: true,
    });
    expect(payload.data.user_info.first_name).toBe(original.firstName);

    const professions = await request(server)
      .get('/api/v1/profile/professions')
      .set(agentBearer)
      .expect(200);
    expect(
      json<{ data: Array<{ id: string; name: string }> }>(professions.text).data
        .length,
    ).toBeGreaterThan(0);
  });

  it('updates profile fields and ownership-safe agent media', async () => {
    const image = 'data:image/png;base64,iVBORw0KGgo=';
    const video = 'data:video/mp4;base64,AAAA';
    const updated = await request(server)
      .post('/api/v1/profile/update')
      .set(agentBearer)
      .send({
        first_name: 'QA Avery',
        last_name: original.lastName,
        mobile: '8085550199',
        ccode: '+1',
        pre_city: 'Kailua QA',
        zip_code: '96734',
        occupation: 'QA property advisor',
        license_number: 'QA-LICENSE-1',
        broker_id: 'QA-BROKER-1',
        extension: '42',
        about: 'QA profile biography without contact details.',
        profile_pic: image,
        cover_pic: image,
        other_pic: [image],
        profile_video: [video],
      })
      .expect(201);
    const payload = json<ProfileResponse>(updated.text);
    expect(payload.data.user_info).toMatchObject({
      first_name: 'QA Avery',
      broker_id: 'QA-BROKER-1',
      extension: '42',
      about: 'QA profile biography without contact details.',
    });
    const addedPhoto = payload.data.other_pic.find(
      (item) => item.url === image,
    );
    const addedVideo = payload.data.profile_video.find(
      (item) => item.url === video,
    );
    expect(addedPhoto).toBeDefined();
    expect(addedVideo).toBeDefined();

    await request(server)
      .delete(`/api/v1/profile/media-delete/${addedPhoto!.id}`)
      .set(agentBearer)
      .expect(200);
    const afterDelete = await request(server)
      .get('/api/v1/profile')
      .set(agentBearer)
      .expect(200);
    expect(
      json<ProfileResponse>(afterDelete.text).data.other_pic.some(
        (item) => item.id === addedPhoto!.id,
      ),
    ).toBe(false);
    await request(server)
      .delete('/api/v1/profile/media-delete/not-owned')
      .set(agentBearer)
      .expect(404);
  });

  it('rejects restricted or unsafe profile mutations', async () => {
    await request(server)
      .post('/api/v1/profile/update')
      .set(agentBearer)
      .send({ about: 'Contact me at reviewer@example.com' })
      .expect(400);
    await request(server)
      .post('/api/v1/profile/update')
      .set(agentBearer)
      .send({ about: 'See https://example.com' })
      .expect(400);
    await request(server)
      .post('/api/v1/profile/update')
      .set(advertiserBearer)
      .send({ about: 'Advertiser cannot write agent biography.' })
      .expect(403);
  });

  it('verifies the current password and persists a secure password change', async () => {
    const nextPassword = 'ProfileQA456!';
    await request(server)
      .post('/api/v1/profile/update')
      .set(agentBearer)
      .send({
        old_password: 'WrongPassword1!',
        password: nextPassword,
        password_confirmation: nextPassword,
      })
      .expect(400);

    await request(server)
      .post('/api/v1/profile/update')
      .set(agentBearer)
      .send({
        old_password: 'Reviewer123!',
        password: nextPassword,
        password_confirmation: nextPassword,
      })
      .expect(201);

    await request(server)
      .post('/api/auth/login')
      .send({
        email: 'citizen.reviewer@heyhomex.local',
        password: 'Reviewer123!',
        role: 'AGENT',
      })
      .expect(401);
    await request(server)
      .post('/api/auth/login')
      .send({
        email: 'citizen.reviewer@heyhomex.local',
        password: nextPassword,
        role: 'AGENT',
      })
      .expect(201);
  });
});
