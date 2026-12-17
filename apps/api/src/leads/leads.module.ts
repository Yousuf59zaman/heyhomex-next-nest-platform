import { Module } from '@nestjs/common';
import { AgentLeadsController, LeadsController } from './leads.controller';
import { LeadsService } from './leads.service';

@Module({
  controllers: [AgentLeadsController, LeadsController],
  providers: [LeadsService],
})
export class LeadsModule {}
