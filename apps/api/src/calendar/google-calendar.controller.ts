import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { GoogleCalendarConnectDto } from './dto/google-calendar-connect.dto';
import { GoogleCalendarEventDto } from './dto/google-calendar-event.dto';
import { GoogleCalendarService } from './google-calendar.service';

@ApiTags('Agent Google Calendar')
@ApiBearerAuth()
@Roles(RoleSlug.AGENT)
@Controller('agent/calendar/google')
export class GoogleCalendarController {
  constructor(private readonly calendar: GoogleCalendarService) {}

  @Get('status')
  status(@CurrentUser() user: AuthenticatedUser) {
    return this.calendar.status(user.id);
  }

  @Post('auth')
  auth(@CurrentUser() user: AuthenticatedUser) {
    return this.calendar.authorizationUrl(user.id);
  }

  @Post('connect')
  connect(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GoogleCalendarConnectDto,
  ) {
    return this.calendar.connect(user.id, dto);
  }

  @Delete('disconnect')
  disconnect(@CurrentUser() user: AuthenticatedUser) {
    return this.calendar.disconnect(user.id);
  }
}

@ApiTags('Agent appointment calendar')
@ApiBearerAuth()
@Roles(RoleSlug.AGENT)
@Controller('agent/v1/calendar')
export class AgentCalendarController {
  constructor(private readonly calendar: GoogleCalendarService) {}

  @Post('add/event')
  addEvent(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GoogleCalendarEventDto,
  ) {
    return this.calendar.createEvent(user.id, dto);
  }

  @Delete('delete/event/:eventId')
  deleteEvent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('eventId') eventId: string,
  ) {
    return this.calendar.deleteEvent(user.id, eventId);
  }
}
