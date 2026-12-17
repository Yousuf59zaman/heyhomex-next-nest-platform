import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { ReviewerLoginDto } from './dto/reviewer-login.dto';
import { SwitchRoleDto } from './dto/switch-role.dto';
import {
  BeginEmailChallengeDto,
  CompleteOnboardingDto,
  CompletePasswordResetDto,
  GoogleAuthorizationQueryDto,
  GoogleCallbackDto,
  RegisterCitizenDto,
  VerifyEmailChallengeDto,
} from './dto/public-auth-workflow.dto';
import type { AuthenticatedUser } from './types/authenticated-user';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Public()
  @Post('reviewer')
  reviewer(@Body() dto: ReviewerLoginDto) {
    return this.auth.reviewerLogin(dto.role);
  }

  @Public()
  @Post('register/request')
  beginRegistration(@Body() dto: BeginEmailChallengeDto) {
    return this.auth.beginRegistration(dto.email);
  }

  @Public()
  @Post('register/verify')
  verifyRegistration(@Body() dto: VerifyEmailChallengeDto) {
    return this.auth.verifyRegistration(dto);
  }

  @Public()
  @Post('register')
  register(@Body() dto: RegisterCitizenDto) {
    return this.auth.registerCitizen(dto);
  }

  @Public()
  @Post('password/forgot')
  beginPasswordReset(@Body() dto: BeginEmailChallengeDto) {
    return this.auth.beginPasswordReset(dto.email);
  }

  @Public()
  @Post('password/verify')
  verifyPasswordReset(@Body() dto: VerifyEmailChallengeDto) {
    return this.auth.verifyPasswordReset(dto);
  }

  @Public()
  @Post('password/reset')
  resetPassword(@Body() dto: CompletePasswordResetDto) {
    return this.auth.completePasswordReset(dto);
  }

  @Public()
  @Get('social/providers')
  socialProviders() {
    return this.auth.socialProviders();
  }

  @Public()
  @Get('google/url')
  googleUrl(@Query() query: GoogleAuthorizationQueryDto) {
    return this.auth.googleAuthorizationUrl(query.role);
  }

  @Public()
  @Post('google/callback')
  googleCallback(@Body() dto: GoogleCallbackDto) {
    return this.auth.googleCallback(dto);
  }

  @ApiBearerAuth()
  @Get('me')
  async me(@CurrentUser() user: AuthenticatedUser) {
    return { status: true, data: await this.auth.me(user.id) };
  }

  @ApiBearerAuth()
  @Get('onboarding/questions')
  onboardingQuestions(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.onboardingQuestions(user);
  }

  @ApiBearerAuth()
  @Post('onboarding')
  completeOnboarding(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CompleteOnboardingDto,
  ) {
    return this.auth.completeOnboarding(user, dto);
  }

  @ApiBearerAuth()
  @Post('switch-role')
  switchRole(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SwitchRoleDto,
  ) {
    return this.auth.switchRole(user, dto.role);
  }

  @ApiBearerAuth()
  @Post('logout')
  logout() {
    return { status: true, message: 'Session closed' };
  }
}

@ApiTags('Legacy authentication aliases')
@Controller('admin')
export class LegacyAdminAuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @ApiBearerAuth()
  @Post('user')
  async me(@CurrentUser() user: AuthenticatedUser) {
    return { status: true, data: await this.auth.me(user.id) };
  }

  @ApiBearerAuth()
  @Post('logout')
  logout() {
    return { status: true, message: 'Session closed' };
  }

  @ApiBearerAuth()
  @Post('switch-role')
  switchRole(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SwitchRoleDto,
  ) {
    return this.auth.switchRole(user, dto.role);
  }
}
