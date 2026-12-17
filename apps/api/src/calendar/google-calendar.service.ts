import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  randomUUID,
} from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { GoogleCalendarConnectDto } from './dto/google-calendar-connect.dto';
import type { GoogleCalendarEventDto } from './dto/google-calendar-event.dto';

interface GoogleOAuthState {
  sub: string;
  purpose: string;
  nonce: string;
}

interface GoogleTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

interface GoogleSettings {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  encryptionKey: Buffer;
}

interface GoogleCalendarEventResponse {
  id?: string;
  error?: { message?: string };
}

@Injectable()
export class GoogleCalendarService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
  ) {}

  async status(userId: string) {
    const connection = await this.prisma.googleCalendarConnection.findUnique({
      where: { userId },
      select: { expiresAt: true, scope: true, updatedAt: true },
    });
    return {
      status: true,
      data: {
        configured: Boolean(this.settings(false)),
        connected: Boolean(connection),
        expires_at: connection?.expiresAt ?? null,
        scope: connection?.scope ?? null,
        updated_at: connection?.updatedAt ?? null,
      },
    };
  }

  async authorizationUrl(userId: string) {
    const settings = this.settings(true);
    const state = await this.jwt.signAsync(
      {
        sub: userId,
        purpose: 'google-calendar-oauth',
        nonce: randomUUID(),
      } satisfies GoogleOAuthState,
      { expiresIn: '10m' },
    );
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', settings.clientId);
    url.searchParams.set('redirect_uri', settings.redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set(
      'scope',
      'https://www.googleapis.com/auth/calendar.events',
    );
    url.searchParams.set('access_type', 'offline');
    url.searchParams.set('prompt', 'consent');
    url.searchParams.set('state', state);
    return { status: true, data: { url: url.toString() } };
  }

  async connect(userId: string, dto: GoogleCalendarConnectDto) {
    const settings = this.settings(true);
    let state: GoogleOAuthState;
    try {
      state = await this.jwt.verifyAsync<GoogleOAuthState>(dto.state);
    } catch {
      throw new UnauthorizedException(
        'Google Calendar state is invalid or expired',
      );
    }
    if (
      state.sub !== userId ||
      state.purpose !== 'google-calendar-oauth' ||
      !state.nonce
    ) {
      throw new UnauthorizedException(
        'Google Calendar state does not match this session',
      );
    }

    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: dto.code,
        client_id: settings.clientId,
        client_secret: settings.clientSecret,
        redirect_uri: settings.redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const token = (await response.json()) as GoogleTokenResponse;
    if (!response.ok || !token.access_token || !token.expires_in) {
      throw new BadGatewayException(
        token.error_description ||
          token.error ||
          'Google token exchange failed',
      );
    }

    const previous = await this.prisma.googleCalendarConnection.findUnique({
      where: { userId },
      select: { refreshTokenEncrypted: true },
    });
    const expiresAt = new Date(Date.now() + token.expires_in * 1000);
    const connection = await this.prisma.$transaction(async (transaction) => {
      const record = await transaction.googleCalendarConnection.upsert({
        where: { userId },
        create: {
          userId,
          accessTokenEncrypted: this.encrypt(
            token.access_token!,
            settings.encryptionKey,
          ),
          refreshTokenEncrypted: token.refresh_token
            ? this.encrypt(token.refresh_token, settings.encryptionKey)
            : null,
          expiresAt,
          scope: token.scope ?? null,
          tokenType: token.token_type ?? null,
        },
        update: {
          accessTokenEncrypted: this.encrypt(
            token.access_token!,
            settings.encryptionKey,
          ),
          refreshTokenEncrypted: token.refresh_token
            ? this.encrypt(token.refresh_token, settings.encryptionKey)
            : previous?.refreshTokenEncrypted,
          expiresAt,
          scope: token.scope ?? null,
          tokenType: token.token_type ?? null,
        },
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'connect',
          entityType: 'GoogleCalendarConnection',
          entityId: record.id,
        },
      });
      return record;
    });
    return {
      status: true,
      message: 'Google Calendar connected successfully',
      data: { connected: true, expires_at: connection.expiresAt },
    };
  }

  async disconnect(userId: string) {
    const connection = await this.prisma.googleCalendarConnection.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!connection) {
      throw new BadRequestException('Google Calendar is not connected');
    }
    await this.prisma.$transaction([
      this.prisma.googleCalendarConnection.delete({ where: { userId } }),
      this.prisma.auditLog.create({
        data: {
          userId,
          action: 'disconnect',
          entityType: 'GoogleCalendarConnection',
          entityId: connection.id,
        },
      }),
    ]);
    return { status: true, message: 'Google Calendar disconnected' };
  }

  async createEvent(userId: string, dto: GoogleCalendarEventDto) {
    const lead = await this.prisma.lead.findFirst({
      where: { id: dto.lead_id, agentId: userId },
      include: { requester: true, property: true },
    });
    if (!lead) throw new BadRequestException('Appointment was not found');
    if (lead.googleEventId) {
      throw new BadRequestException(
        'This appointment is already synced to Google Calendar',
      );
    }
    const start = new Date(dto.start);
    const end = new Date(dto.end);
    if (end <= start) {
      throw new BadRequestException('Event end time must be after start time');
    }

    const settings = this.settings(true);
    const accessToken = await this.validAccessToken(userId, settings);
    const response = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          summary: dto.title.trim(),
          description:
            dto.description?.trim() ||
            `Appointment with ${lead.requester.firstName} ${lead.requester.lastName}`,
          start: { dateTime: start.toISOString(), timeZone: dto.timezone },
          end: { dateTime: end.toISOString(), timeZone: dto.timezone },
        }),
      },
    );
    const payload = (await response.json()) as GoogleCalendarEventResponse;
    if (!response.ok || !payload.id) {
      throw new BadGatewayException(
        payload.error?.message || 'Google Calendar event creation failed',
      );
    }

    await this.prisma.$transaction([
      this.prisma.lead.update({
        where: { id: lead.id },
        data: {
          googleEventId: payload.id,
          addToCalendar: true,
          status: 'TOUR_SCHEDULED',
          scheduledAt: start,
          closedAt: null,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          userId,
          action: 'calendar_event_create',
          entityType: 'Lead',
          entityId: lead.id,
        },
      }),
    ]);
    return {
      status: true,
      message: 'Event added to Google Calendar',
      id: payload.id,
      data: { id: payload.id },
    };
  }

  async deleteEvent(userId: string, eventId: string) {
    const lead = await this.prisma.lead.findFirst({
      where: { agentId: userId, googleEventId: eventId },
    });
    if (!lead)
      throw new BadRequestException('Synced appointment was not found');
    const settings = this.settings(true);
    const accessToken = await this.validAccessToken(userId, settings);
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
      {
        method: 'DELETE',
        headers: { authorization: `Bearer ${accessToken}` },
      },
    );
    if (!response.ok && response.status !== 404 && response.status !== 410) {
      const payload = (await response
        .json()
        .catch(() => null)) as GoogleCalendarEventResponse | null;
      throw new BadGatewayException(
        payload?.error?.message || 'Google Calendar event deletion failed',
      );
    }
    await this.prisma.$transaction([
      this.prisma.lead.update({
        where: { id: lead.id },
        data: {
          googleEventId: null,
          addToCalendar: false,
          status: 'QUALIFIED',
          closedAt: null,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          userId,
          action: 'calendar_event_delete',
          entityType: 'Lead',
          entityId: lead.id,
        },
      }),
    ]);
    return { status: true, message: 'Event removed from Google Calendar' };
  }

  private settings(required: true): GoogleSettings;
  private settings(required: false): GoogleSettings | null;
  private settings(required: boolean): GoogleSettings | null {
    const clientId = this.config.get<string>('GOOGLE_CALENDAR_CLIENT_ID', '');
    const clientSecret = this.config.get<string>(
      'GOOGLE_CALENDAR_CLIENT_SECRET',
      '',
    );
    const redirectUri = this.config.get<string>(
      'GOOGLE_CALENDAR_REDIRECT_URI',
      '',
    );
    const key = this.encryptionKey();
    if (!clientId || !clientSecret || !redirectUri || !key) {
      if (required) {
        throw new ServiceUnavailableException(
          'Google Calendar credentials are not configured',
        );
      }
      return null;
    }
    return { clientId, clientSecret, redirectUri, encryptionKey: key };
  }

  private encryptionKey() {
    const raw = this.config.get<string>('CALENDAR_TOKEN_ENCRYPTION_KEY', '');
    if (!raw) return null;
    const key = /^[A-Fa-f0-9]{64}$/.test(raw)
      ? Buffer.from(raw, 'hex')
      : Buffer.from(raw, 'base64');
    return key.length === 32 ? key : null;
  }

  private encrypt(value: string, key: Buffer) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
  }

  private decrypt(value: string, key: Buffer) {
    const [version, ivRaw, tagRaw, encryptedRaw] = value.split(':');
    if (version !== 'v1' || !ivRaw || !tagRaw || !encryptedRaw) {
      throw new UnauthorizedException(
        'Google Calendar credentials are invalid; reconnect the account',
      );
    }
    try {
      const decipher = createDecipheriv(
        'aes-256-gcm',
        key,
        Buffer.from(ivRaw, 'base64'),
      );
      decipher.setAuthTag(Buffer.from(tagRaw, 'base64'));
      return Buffer.concat([
        decipher.update(Buffer.from(encryptedRaw, 'base64')),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      throw new UnauthorizedException(
        'Google Calendar credentials are invalid; reconnect the account',
      );
    }
  }

  private async validAccessToken(userId: string, settings: GoogleSettings) {
    const connection = await this.prisma.googleCalendarConnection.findUnique({
      where: { userId },
    });
    if (!connection) {
      throw new BadRequestException('Google Calendar is not connected');
    }
    if (connection.expiresAt.getTime() > Date.now() + 60_000) {
      return this.decrypt(
        connection.accessTokenEncrypted,
        settings.encryptionKey,
      );
    }
    if (!connection.refreshTokenEncrypted) {
      throw new UnauthorizedException(
        'Google Calendar access expired; reconnect the account',
      );
    }
    const refreshToken = this.decrypt(
      connection.refreshTokenEncrypted,
      settings.encryptionKey,
    );
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: settings.clientId,
        client_secret: settings.clientSecret,
        grant_type: 'refresh_token',
      }),
    });
    const token = (await response.json()) as GoogleTokenResponse;
    if (!response.ok || !token.access_token || !token.expires_in) {
      throw new BadGatewayException(
        token.error_description ||
          token.error ||
          'Google Calendar access refresh failed',
      );
    }
    await this.prisma.googleCalendarConnection.update({
      where: { userId },
      data: {
        accessTokenEncrypted: this.encrypt(
          token.access_token,
          settings.encryptionKey,
        ),
        expiresAt: new Date(Date.now() + token.expires_in * 1000),
        scope: token.scope ?? connection.scope,
        tokenType: token.token_type ?? connection.tokenType,
      },
    });
    return token.access_token;
  }
}
