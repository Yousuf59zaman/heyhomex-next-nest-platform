import { Module } from '@nestjs/common';
import { LifestyleReportsController } from './lifestyle-reports.controller';
import { LifestyleReportsService } from './lifestyle-reports.service';

@Module({
  controllers: [LifestyleReportsController],
  providers: [LifestyleReportsService],
})
export class LifestyleReportsModule {}
