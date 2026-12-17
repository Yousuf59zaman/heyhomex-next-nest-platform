import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import {
  AgentCalendarController,
  GoogleCalendarController,
} from './google-calendar.controller';
import { GoogleCalendarService } from './google-calendar.service';

@Module({
  imports: [AuthModule],
  controllers: [GoogleCalendarController, AgentCalendarController],
  providers: [GoogleCalendarService],
})
export class CalendarModule {}
