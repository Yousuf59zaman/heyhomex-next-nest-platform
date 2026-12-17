import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthChallengePurpose, RoleSlug } from '@prisma/client';
import { compare, hash } from 'bcryptjs';
import { createHmac, randomInt, randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CompleteOnboardingDto,
  CompletePasswordResetDto,
  GoogleCallbackDto,
  RegisterCitizenDto,
  VerifyEmailChallengeDto,
} from './dto/public-auth-workflow.dto';
import type { LoginDto } from './dto/login.dto';
import type { AuthenticatedUser } from './types/authenticated-user';

const citizenRoles = [
  RoleSlug.KAMAINA,
  RoleSlug.MILITARY,
  RoleSlug.INVESTOR,
] as const;

type CitizenRole = (typeof citizenRoles)[number];

interface FlowToken {
  type: 'registration' | 'password-reset' | 'google';
  challengeId?: string;
  email?: string;
  role?: CitizenRole;
  nonce?: string;
}

interface GoogleTokenResponse {
  id_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenInfo {
  aud?: string;
  email?: string;
  email_verified?: string;
  given_name?: string;
  family_name?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: this.normalizeEmail(dto.email) },
      include: { roles: true },
    });
    if (!user || user.status !== 'ACTIVE' || user.deletedAt) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const passwordMatches = await compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (!user.emailVerifiedAt) {
      throw new ForbiddenException('Verify your email before signing in');
    }

    const roles = user.roles.map(({ role }) => role);
    const selectedRole = dto.role ?? user.currentRole ?? roles[0];
    if (!selectedRole || !roles.includes(selectedRole)) {
      throw new ForbiddenException(
        'The selected role is not assigned to this account',
      );
    }
    return this.issueSession(user.id, selectedRole);
  }

  async reviewerLogin(role: RoleSlug) {
    const reviewerEmail = this.emailForReviewerRole(role);
    const user = await this.prisma.user.findUnique({
      where: { email: reviewerEmail },
      include: { roles: true },
    });
    if (
      !user ||
      user.deletedAt ||
      !user.roles.some((membership) => membership.role === role)
    ) {
      throw new UnauthorizedException('Reviewer account has not been seeded');
    }
    return this.issueSession(user.id, role);
  }

  async beginRegistration(emailValue: string) {
    const email = this.normalizeEmail(emailValue);
    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'An account already exists for this email. Sign in instead.',
      );
    }
    return this.createChallenge(email, AuthChallengePurpose.REGISTER);
  }

  async verifyRegistration(dto: VerifyEmailChallengeDto) {
    const email = this.normalizeEmail(dto.email);
    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('This email is already registered');
    }
    const challenge = await this.verifyChallenge(
      email,
      AuthChallengePurpose.REGISTER,
      dto.code,
    );
    const registrationToken = await this.jwt.signAsync(
      {
        type: 'registration',
        challengeId: challenge.id,
        email,
      } satisfies FlowToken,
      { expiresIn: '15m' as never },
    );
    return {
      status: true,
      message: 'Email verified',
      data: { registration_token: registrationToken },
    };
  }

  async registerCitizen(dto: RegisterCitizenDto) {
    const token = await this.verifyFlowToken(
      dto.registration_token,
      'registration',
    );
    if (!token.challengeId || !token.email) {
      throw new UnauthorizedException('Registration session is invalid');
    }
    const email = this.normalizeEmail(token.email);
    const passwordHash = await hash(dto.password, 12);
    const now = new Date();

    const user = await this.prisma.$transaction(async (transaction) => {
      const challenge = await transaction.authChallenge.findFirst({
        where: {
          id: token.challengeId,
          email,
          purpose: AuthChallengePurpose.REGISTER,
          verifiedAt: { not: null },
          consumedAt: null,
          expiresAt: { gt: now },
        },
      });
      if (!challenge) {
        throw new UnauthorizedException(
          'Registration session is invalid or expired',
        );
      }
      const existing = await transaction.user.findUnique({
        where: { email },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException('This email is already registered');
      }
      const consumed = await transaction.authChallenge.updateMany({
        where: { id: challenge.id, consumedAt: null },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) {
        throw new UnauthorizedException(
          'Registration session has already been used',
        );
      }
      const created = await transaction.user.create({
        data: {
          email,
          passwordHash,
          firstName: dto.first_name.trim(),
          lastName: dto.last_name.trim(),
          profession: dto.profession?.trim() || null,
          countryCode: dto.country_code?.trim() || null,
          phone: dto.phone?.trim() || null,
          status: 'ACTIVE',
          emailVerifiedAt: now,
          currentRole: dto.role,
          onboardingComplete: false,
          roles: { create: { role: dto.role } },
        },
      });
      await transaction.auditLog.create({
        data: {
          userId: created.id,
          action: 'register',
          entityType: 'User',
          entityId: created.id,
          metadata: { role: dto.role, method: 'email' },
        },
      });
      return created;
    });
    return this.issueSession(user.id, dto.role);
  }

  async beginPasswordReset(emailValue: string) {
    const email = this.normalizeEmail(emailValue);
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, status: true, deletedAt: true },
    });
    if (!user || user.status !== 'ACTIVE' || user.deletedAt) {
      return {
        status: true,
        message:
          'If an eligible account exists, a verification code has been sent.',
        data: { expires_in: 600 },
      };
    }
    const result = await this.createChallenge(
      email,
      AuthChallengePurpose.RESET_PASSWORD,
    );
    return {
      ...result,
      message:
        'If an eligible account exists, a verification code has been sent.',
    };
  }

  async verifyPasswordReset(dto: VerifyEmailChallengeDto) {
    const email = this.normalizeEmail(dto.email);
    const challenge = await this.verifyChallenge(
      email,
      AuthChallengePurpose.RESET_PASSWORD,
      dto.code,
    );
    const resetToken = await this.jwt.signAsync(
      {
        type: 'password-reset',
        challengeId: challenge.id,
        email,
      } satisfies FlowToken,
      { expiresIn: '15m' as never },
    );
    return {
      status: true,
      message: 'Verification code accepted',
      data: { reset_token: resetToken },
    };
  }

  async completePasswordReset(dto: CompletePasswordResetDto) {
    const token = await this.verifyFlowToken(dto.reset_token, 'password-reset');
    if (!token.challengeId || !token.email) {
      throw new UnauthorizedException('Password reset session is invalid');
    }
    const email = this.normalizeEmail(token.email);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status !== 'ACTIVE' || user.deletedAt) {
      throw new UnauthorizedException('Password reset session is invalid');
    }
    if (await compare(dto.password, user.passwordHash)) {
      throw new BadRequestException(
        'New password must be different from the current password',
      );
    }
    const passwordHash = await hash(dto.password, 12);
    const now = new Date();
    await this.prisma.$transaction(async (transaction) => {
      const consumed = await transaction.authChallenge.updateMany({
        where: {
          id: token.challengeId,
          email,
          purpose: AuthChallengePurpose.RESET_PASSWORD,
          verifiedAt: { not: null },
          consumedAt: null,
          expiresAt: { gt: now },
        },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) {
        throw new UnauthorizedException(
          'Password reset session is invalid or expired',
        );
      }
      await transaction.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });
      await transaction.auditLog.create({
        data: {
          userId: user.id,
          action: 'reset_password',
          entityType: 'User',
          entityId: user.id,
        },
      });
    });
    return { status: true, message: 'Password updated successfully' };
  }

  async onboardingQuestions(user: AuthenticatedUser) {
    const role = this.requireCitizenRole(user.currentRole);
    const userTypeId = this.sourceUserTypeId(role);
    const questions = await this.prisma.questionBank.findMany({
      where: {
        active: true,
        deletedAt: null,
        displayOrder: { is: { active: true } },
      },
      include: {
        displayOrder: true,
        answers: {
          where: {
            active: true,
            OR: [{ userTypeId: null }, { userTypeId }],
          },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });
    questions.sort(
      (a, b) =>
        (a.displayOrder?.showOrder ?? Number.MAX_SAFE_INTEGER) -
        (b.displayOrder?.showOrder ?? Number.MAX_SAFE_INTEGER),
    );
    return {
      status: true,
      data: questions.map((question) => ({
        id: question.id,
        question: question.questionText,
        show_order: question.displayOrder?.showOrder ?? 0,
        answers: question.answers.map((answer) => ({
          id: answer.id,
          answer: answer.answerText,
          minimum_amount: answer.minimumAmount
            ? Number(answer.minimumAmount)
            : null,
          maximum_amount: answer.maximumAmount
            ? Number(answer.maximumAmount)
            : null,
          area: answer.area,
        })),
      })),
    };
  }

  async completeOnboarding(
    user: AuthenticatedUser,
    dto: CompleteOnboardingDto,
  ) {
    const role = this.requireCitizenRole(user.currentRole);
    const userTypeId = this.sourceUserTypeId(role);
    const uniqueQuestionIds = [
      ...new Set(dto.answers.map(({ question_id }) => question_id)),
    ];
    if (uniqueQuestionIds.length !== dto.answers.length) {
      throw new BadRequestException(
        'Each onboarding question may be answered once',
      );
    }

    const activeQuestions = await this.prisma.questionBank.findMany({
      where: {
        active: true,
        deletedAt: null,
        displayOrder: { is: { active: true } },
      },
      include: {
        answers: {
          where: {
            active: true,
            OR: [{ userTypeId: null }, { userTypeId }],
          },
        },
      },
    });
    if (
      activeQuestions.length !== uniqueQuestionIds.length ||
      activeQuestions.some(
        (question) => !uniqueQuestionIds.includes(question.id),
      )
    ) {
      throw new BadRequestException(
        'Complete every active onboarding question',
      );
    }

    const questionMap = new Map(
      activeQuestions.map((question) => [question.id, question]),
    );
    const values = dto.answers.map((input) => {
      const question = questionMap.get(input.question_id)!;
      const answerText = input.answer_text?.trim() || null;
      if (!input.answer_id && !answerText) {
        throw new BadRequestException(
          'Select or enter an answer for every onboarding question',
        );
      }
      if (
        input.answer_id &&
        !question.answers.some((answer) => answer.id === input.answer_id)
      ) {
        throw new BadRequestException(
          'One or more onboarding answers are unavailable',
        );
      }
      return {
        userId: user.id,
        questionId: question.id,
        answerId: input.answer_id ?? null,
        answerText,
      };
    });

    await this.prisma.$transaction(async (transaction) => {
      await transaction.userOnboardingAnswer.deleteMany({
        where: { userId: user.id },
      });
      await transaction.userOnboardingAnswer.createMany({ data: values });
      await transaction.user.update({
        where: { id: user.id },
        data: { onboardingComplete: true },
      });
      await transaction.auditLog.create({
        data: {
          userId: user.id,
          action: 'complete_onboarding',
          entityType: 'User',
          entityId: user.id,
          metadata: { role, answerCount: values.length },
        },
      });
    });
    return { status: true, data: await this.me(user.id) };
  }

  socialProviders() {
    return {
      status: true,
      data: {
        google: {
          enabled: Boolean(
            this.config.get<string>('GOOGLE_AUTH_CLIENT_ID') &&
            this.config.get<string>('GOOGLE_AUTH_CLIENT_SECRET') &&
            this.config.get<string>('GOOGLE_AUTH_REDIRECT_URI'),
          ),
          label: 'Continue with Google',
        },
        apple: { enabled: false, label: 'Continue with Apple' },
        facebook: { enabled: false, label: 'Continue with Facebook' },
      },
    };
  }

  async googleAuthorizationUrl(roleValue: RoleSlug) {
    const role = this.requireCitizenRole(roleValue);
    const clientId = this.config.get<string>('GOOGLE_AUTH_CLIENT_ID');
    const redirectUri = this.config.get<string>('GOOGLE_AUTH_REDIRECT_URI');
    if (!clientId || !redirectUri) {
      throw new ServiceUnavailableException(
        'Google sign-in is not configured for this environment',
      );
    }
    const state = await this.jwt.signAsync(
      { type: 'google', role, nonce: randomUUID() } satisfies FlowToken,
      { expiresIn: '10m' as never },
    );
    const query = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'select_account',
      state,
    });
    return {
      status: true,
      data: {
        authorization_url: `https://accounts.google.com/o/oauth2/v2/auth?${query}`,
      },
    };
  }

  async googleCallback(dto: GoogleCallbackDto) {
    const state = await this.verifyFlowToken(dto.state, 'google');
    const role = this.requireCitizenRole(state.role);
    const clientId = this.config.get<string>('GOOGLE_AUTH_CLIENT_ID');
    const clientSecret = this.config.get<string>('GOOGLE_AUTH_CLIENT_SECRET');
    const redirectUri = this.config.get<string>('GOOGLE_AUTH_REDIRECT_URI');
    if (!clientId || !clientSecret || !redirectUri) {
      throw new ServiceUnavailableException(
        'Google sign-in is not configured for this environment',
      );
    }

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: dto.code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokenPayload = (await tokenResponse.json()) as GoogleTokenResponse;
    if (!tokenResponse.ok || !tokenPayload.id_token) {
      throw new UnauthorizedException(
        tokenPayload.error_description || 'Google sign-in failed',
      );
    }
    const infoResponse = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokenPayload.id_token)}`,
    );
    const profile = (await infoResponse.json()) as GoogleTokenInfo;
    if (
      !infoResponse.ok ||
      profile.aud !== clientId ||
      profile.email_verified !== 'true' ||
      !profile.email
    ) {
      throw new UnauthorizedException('Google account could not be verified');
    }

    const email = this.normalizeEmail(profile.email);
    let user = await this.prisma.user.findUnique({
      where: { email },
      include: { roles: true },
    });
    if (user?.deletedAt || (user && user.status !== 'ACTIVE')) {
      throw new ForbiddenException('This HeyHomex account is not active');
    }
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email,
          passwordHash: await hash(`${randomUUID()}Aa1!`, 12),
          firstName: profile.given_name?.trim() || 'HeyHomex',
          lastName: profile.family_name?.trim() || 'Member',
          status: 'ACTIVE',
          emailVerifiedAt: new Date(),
          currentRole: role,
          onboardingComplete: false,
          roles: { create: { role } },
        },
        include: { roles: true },
      });
      await this.prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'register',
          entityType: 'User',
          entityId: user.id,
          metadata: { role, method: 'google' },
        },
      });
    } else if (!user.roles.some((membership) => membership.role === role)) {
      await this.prisma.userRole.create({ data: { userId: user.id, role } });
    }
    if (!user.emailVerifiedAt) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { emailVerifiedAt: new Date() },
      });
    }
    return this.issueSession(user.id, role);
  }

  async switchRole(user: AuthenticatedUser, role: RoleSlug) {
    if (!user.roles.includes(role)) {
      throw new ForbiddenException(
        'The selected role is not assigned to this account',
      );
    }
    return this.issueSession(user.id, role);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        avatarUrl: true,
        profession: true,
        onboardingComplete: true,
        emailVerifiedAt: true,
        createdAt: true,
        currentRole: true,
        roles: { select: { role: true } },
      },
    });
    return this.userDto(user);
  }

  private async createChallenge(email: string, purpose: AuthChallengePurpose) {
    const reviewerMode = this.reviewerMode();
    if (
      !reviewerMode &&
      (!this.config.get<string>('RESEND_API_KEY') ||
        !this.config.get<string>('AUTH_FROM_EMAIL'))
    ) {
      throw new ServiceUnavailableException(
        'Email delivery is not configured for this environment',
      );
    }
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const challenge = await this.prisma.$transaction(async (transaction) => {
      await transaction.authChallenge.updateMany({
        where: { email, purpose, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      return transaction.authChallenge.create({
        data: {
          email,
          purpose,
          codeHash: this.challengeHash(email, purpose, code),
          expiresAt,
        },
      });
    });
    if (!reviewerMode) {
      try {
        await this.sendChallengeEmail(email, purpose, code);
      } catch (error) {
        await this.prisma.authChallenge
          .delete({ where: { id: challenge.id } })
          .catch(() => undefined);
        throw error;
      }
    }
    return {
      status: true,
      message: 'Verification code sent',
      data: {
        expires_in: 600,
        ...(reviewerMode ? { reviewer_code: code } : {}),
      },
    };
  }

  private async verifyChallenge(
    email: string,
    purpose: AuthChallengePurpose,
    code: string,
  ) {
    const challenge = await this.prisma.authChallenge.findFirst({
      where: { email, purpose, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    const now = new Date();
    if (
      !challenge ||
      challenge.expiresAt <= now ||
      challenge.attempts >= challenge.maxAttempts
    ) {
      throw new UnauthorizedException(
        'Verification code is invalid or expired',
      );
    }
    if (challenge.codeHash !== this.challengeHash(email, purpose, code)) {
      const attempts = challenge.attempts + 1;
      await this.prisma.authChallenge.update({
        where: { id: challenge.id },
        data: {
          attempts,
          ...(attempts >= challenge.maxAttempts && { consumedAt: now }),
        },
      });
      throw new UnauthorizedException(
        'Verification code is invalid or expired',
      );
    }
    return this.prisma.authChallenge.update({
      where: { id: challenge.id },
      data: { verifiedAt: challenge.verifiedAt ?? now },
    });
  }

  private async verifyFlowToken(
    value: string,
    expectedType: FlowToken['type'],
  ) {
    try {
      const token = await this.jwt.verifyAsync<FlowToken>(value);
      if (token.type !== expectedType) throw new Error('Wrong token purpose');
      return token;
    } catch {
      throw new UnauthorizedException('Authentication session is invalid');
    }
  }

  private async sendChallengeEmail(
    email: string,
    purpose: AuthChallengePurpose,
    code: string,
  ) {
    const apiKey = this.config.getOrThrow<string>('RESEND_API_KEY');
    const from = this.config.getOrThrow<string>('AUTH_FROM_EMAIL');
    const subject =
      purpose === AuthChallengePurpose.REGISTER
        ? 'Verify your HeyHomex email'
        : 'Reset your HeyHomex password';
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject,
        html: `<p>Your HeyHomex verification code is <strong>${code}</strong>.</p><p>This code expires in 10 minutes.</p>`,
      }),
    });
    if (!response.ok) {
      throw new ServiceUnavailableException(
        'Verification email could not be delivered',
      );
    }
  }

  private reviewerMode() {
    return (
      this.config.get<string>('NODE_ENV', 'development') !== 'production' &&
      this.config.get<string>('AUTH_REVIEWER_MODE', 'true') !== 'false'
    );
  }

  private challengeHash(
    email: string,
    purpose: AuthChallengePurpose,
    code: string,
  ) {
    return createHmac('sha256', this.config.getOrThrow<string>('JWT_SECRET'))
      .update(`${purpose}:${email}:${code}`)
      .digest('hex');
  }

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase();
  }

  private requireCitizenRole(role: RoleSlug | undefined): CitizenRole {
    if (!role || !citizenRoles.includes(role as CitizenRole)) {
      throw new ForbiddenException(
        'Citizen onboarding is available to citizen personas only',
      );
    }
    return role as CitizenRole;
  }

  private sourceUserTypeId(role: CitizenRole) {
    return {
      [RoleSlug.KAMAINA]: 1,
      [RoleSlug.INVESTOR]: 2,
      [RoleSlug.MILITARY]: 3,
    }[role];
  }

  private async issueSession(userId: string, role: RoleSlug) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { currentRole: role },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        avatarUrl: true,
        profession: true,
        onboardingComplete: true,
        emailVerifiedAt: true,
        createdAt: true,
        currentRole: true,
        roles: { select: { role: true } },
      },
    });
    const token = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      role,
    });

    return {
      status: true,
      data: { token, user: this.userDto(user) },
    };
  }

  private userDto(user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    avatarUrl: string | null;
    profession: string | null;
    onboardingComplete: boolean;
    emailVerifiedAt: Date | null;
    createdAt: Date;
    currentRole: RoleSlug | null;
    roles: { role: RoleSlug }[];
  }) {
    return {
      id: user.id,
      email: user.email,
      first_name: user.firstName,
      last_name: user.lastName,
      name: `${user.firstName} ${user.lastName}`,
      phone: user.phone,
      created_at: user.createdAt,
      profile_pic: user.avatarUrl,
      profession: user.profession,
      is_verify: Boolean(user.emailVerifiedAt),
      user_onboard_profile_status: user.onboardingComplete ? 1 : 0,
      current_user_type: user.currentRole
        ? this.roleDto(user.currentRole)
        : null,
      user_type: user.roles.map(({ role }) => this.roleDto(role)),
    };
  }

  private roleDto(role: RoleSlug) {
    const sourceSlug: Record<RoleSlug, string> = {
      ADMIN: 'admin',
      CMS_MANAGER: 'cms-manager',
      KAMAINA: 'kamaina',
      MILITARY: 'military',
      INVESTOR: 'investor',
      AGENT: 'agent',
      ADVERTISER: 'advertisers',
    };
    return { id: role, slug: sourceSlug[role], name: role.replace('_', ' ') };
  }

  private emailForReviewerRole(role: RoleSlug) {
    if (role === RoleSlug.ADMIN || role === RoleSlug.CMS_MANAGER) {
      return 'admin.reviewer@heyhomex.local';
    }
    if (role === RoleSlug.ADVERTISER) {
      return 'advertiser.reviewer@heyhomex.local';
    }
    return 'citizen.reviewer@heyhomex.local';
  }
}
