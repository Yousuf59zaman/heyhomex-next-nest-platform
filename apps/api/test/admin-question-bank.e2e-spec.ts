import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface QuestionGroup {
  id: string;
  name: string;
}

interface QuestionItem {
  id: string;
  question_group_id: string;
  question_text: string;
  is_active: boolean;
  question_group: QuestionGroup;
  answers: Array<{
    id: string;
    answer_text: string;
    user_type_id: number | null;
    minimum_amount: number | null;
    maximum_amount: number | null;
    area: string | null;
  }>;
  show_order: number | null;
  order_id: string | null;
  deleted_at: string | null;
}

interface OrderedQuestion {
  id: string;
  question_bank_id: string;
  show_order: number;
  is_active: boolean;
  question_bank: QuestionItem;
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin question-bank and ordered onboarding contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  let areaGroupId = '';
  let priceGroupId = '';
  let questionId = '';
  let assignmentId = '';
  const stamp = `Question bank ${Date.now()}`;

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

    const [adminLogin, citizenLogin] = await Promise.all([
      request(server).post('/api/auth/reviewer').send({ role: 'ADMIN' }),
      request(server).post('/api/auth/reviewer').send({ role: 'KAMAINA' }),
    ]);
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(adminLogin.text).data.token}`,
    };
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizenLogin.text).data.token}`,
    };

    const groups = await request(server)
      .get('/api/admin/question-banks/group/list')
      .set(adminBearer)
      .query({ page: 1, length: 100, status: 1 })
      .expect(200);
    const groupItems = json<{ data: { data: QuestionGroup[] } }>(groups.text)
      .data.data;
    areaGroupId = groupItems.find(({ name }) => name === 'area')!.id;
    priceGroupId = groupItems.find(({ name }) => name === 'price-range')!.id;
  });

  afterAll(async () => {
    const fixtureQuestions = await prisma.questionBank.findMany({
      where: { questionText: { startsWith: stamp } },
      select: { id: true },
    });
    const questionIds = fixtureQuestions.map(({ id }) => id);
    const orderIds = await prisma.questionBankOrder.findMany({
      where: { questionBankId: { in: questionIds } },
      select: { id: true },
    });
    const auditIds = [assignmentId, ...orderIds.map(({ id }) => id)].filter(
      Boolean,
    );
    if (questionIds.length || auditIds.length) {
      await prisma.auditLog.deleteMany({
        where: {
          OR: [
            { entityId: { in: questionIds } },
            { entityId: { in: auditIds } },
          ],
        },
      });
      await prisma.questionBankOrder.deleteMany({
        where: { questionBankId: { in: questionIds } },
      });
      await prisma.questionBank.deleteMany({
        where: { id: { in: questionIds } },
      });
    }
    await app.close();
  });

  it('protects management routes and exposes only active ordered questions publicly', async () => {
    await request(server)
      .get('/api/admin/question-banks/question/list')
      .set(citizenBearer)
      .expect(403);

    const publicResponse = await request(server)
      .get('/api/v1/question-banks/question/show-to-user/list')
      .expect(200);
    const publicItems = json<{ status: 'success'; data: OrderedQuestion[] }>(
      publicResponse.text,
    ).data;
    expect(publicItems.map(({ show_order }) => show_order)).toEqual([1, 2]);
    expect(
      publicItems.map(({ question_bank }) => question_bank.question_text),
    ).toEqual(
      expect.arrayContaining([
        'Which buyer profile best matches you?',
        'What is your preferred home price range?',
      ]),
    );
  });

  it('enforces group-specific answer metadata', async () => {
    await request(server)
      .post('/api/admin/question-banks/question/store')
      .set(adminBearer)
      .send({
        question_group_id: priceGroupId,
        question_text: `${stamp} invalid price range`,
        is_active: 1,
        answers: ['Entry range'],
      })
      .expect(400);

    await request(server)
      .post('/api/admin/question-banks/question/store')
      .set(adminBearer)
      .send({
        question_group_id: priceGroupId,
        question_text: `${stamp} reversed price range`,
        is_active: 1,
        answers: ['Reversed range'],
        minimum_amount: [900000],
        maximum_amount: [500000],
      })
      .expect(400);
  });

  it('creates, lists, and updates a source-shaped dynamic question', async () => {
    const created = await request(server)
      .post('/api/admin/question-banks/question/store')
      .set(adminBearer)
      .send({
        question_group_id: areaGroupId,
        question_text: `${stamp} preferred neighborhood?`,
        is_active: 1,
        answers: ['Urban', 'Leeward', 'Windward'],
        area: ['Honolulu', 'Kapolei', 'Kailua'],
      })
      .expect(201);
    const question = json<{ status: 'success'; data: QuestionItem }>(
      created.text,
    ).data;
    questionId = question.id;
    expect(question.question_group.name).toBe('area');
    expect(question.answers.map(({ area }) => area)).toEqual([
      'Honolulu',
      'Kapolei',
      'Kailua',
    ]);

    const listed = await request(server)
      .get('/api/admin/question-banks/question/list')
      .set(adminBearer)
      .query({ page: 1, length: 10, search: stamp, status: 1 })
      .expect(200);
    const listPayload = json<{
      status: 'success';
      data: {
        data: QuestionItem[];
        meta: { total: number; per_page: number };
        permissions: { add: boolean; edit: boolean; delete: boolean };
      };
    }>(listed.text).data;
    expect(listPayload.data.map(({ id }) => id)).toContain(questionId);
    expect(listPayload.permissions).toEqual({
      add: true,
      edit: true,
      delete: true,
    });

    const updated = await request(server)
      .patch(`/api/admin/question-banks/question/${questionId}/update`)
      .set(adminBearer)
      .send({
        question_group_id: priceGroupId,
        question_text: `${stamp} updated budget?`,
        is_active: 1,
        answers: ['Starter', 'Move-up'],
        minimum_amount: [0, 600000],
        maximum_amount: [599999, 1200000],
      })
      .expect(200);
    const updatedQuestion = json<{ data: QuestionItem }>(updated.text).data;
    expect(updatedQuestion.question_group.name).toBe('price-range');
    expect(updatedQuestion.answers).toHaveLength(2);
    expect(updatedQuestion.answers[1]).toMatchObject({
      minimum_amount: 600000,
      maximum_amount: 1200000,
    });
  });

  it('assigns, reorders, removes, and normalizes the three-question public sequence', async () => {
    const assigned = await request(server)
      .post('/api/admin/question-banks/question/assign')
      .set(adminBearer)
      .send({
        question_bank_id: questionId,
        show_order: 3,
        is_active: 1,
      })
      .expect(201);
    assignmentId = json<{ data: OrderedQuestion }>(assigned.text).data.id;

    const threeItems = await request(server)
      .get('/api/admin/question-banks/question/show-to-user/list')
      .set(adminBearer)
      .expect(200);
    expect(
      json<{ data: OrderedQuestion[] }>(threeItems.text).data.map(
        ({ show_order }) => show_order,
      ),
    ).toEqual([1, 2, 3]);

    await request(server)
      .post('/api/admin/question-banks/question/assign')
      .set(adminBearer)
      .send({
        question_bank_id: questionId,
        show_order: 1,
        is_active: 1,
      })
      .expect(201);
    const reordered = await request(server)
      .get('/api/admin/question-banks/question/show-to-user/list')
      .set(adminBearer)
      .expect(200);
    const reorderedItems = json<{ data: OrderedQuestion[] }>(
      reordered.text,
    ).data;
    expect(reorderedItems[0]).toMatchObject({
      id: assignmentId,
      question_bank_id: questionId,
      show_order: 1,
    });
    expect(reorderedItems.map(({ show_order }) => show_order)).toEqual([
      1, 2, 3,
    ]);

    await request(server)
      .patch(`/api/admin/question-banks/question/${assignmentId}/assign/remove`)
      .set(adminBearer)
      .send({
        question_bank_id: questionId,
        show_order: 1,
        is_active: 1,
      })
      .expect(200);
    const normalized = await request(server)
      .get('/api/v1/question-banks/question/show-to-user/list')
      .expect(200);
    expect(
      json<{ data: OrderedQuestion[] }>(normalized.text).data.map(
        ({ show_order }) => show_order,
      ),
    ).toEqual([1, 2]);
  });

  it('supports soft-delete, trash filtering, and restore', async () => {
    await request(server)
      .delete(`/api/admin/question-banks/question/${questionId}/delete`)
      .set(adminBearer)
      .expect(200);
    const trash = await request(server)
      .get('/api/admin/question-banks/question/list')
      .set(adminBearer)
      .query({ page: 1, length: 10, search: stamp, trashed: 'only' })
      .expect(200);
    expect(
      json<{ data: { data: QuestionItem[] } }>(trash.text).data.data.map(
        ({ id }) => id,
      ),
    ).toContain(questionId);

    const restored = await request(server)
      .post(`/api/admin/question-banks/question/restore/${questionId}`)
      .set(adminBearer)
      .expect(201);
    expect(
      json<{ data: QuestionItem }>(restored.text).data.deleted_at,
    ).toBeNull();
  });
});
