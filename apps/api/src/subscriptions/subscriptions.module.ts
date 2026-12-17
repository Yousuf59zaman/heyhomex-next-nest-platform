import { Module } from '@nestjs/common';
import {
  AdminSubscriptionsController,
  PackagesController,
  PaymentsController,
  SubscriptionsController,
} from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';

@Module({
  controllers: [
    AdminSubscriptionsController,
    SubscriptionsController,
    PaymentsController,
    PackagesController,
  ],
  providers: [SubscriptionsService],
})
export class SubscriptionsModule {}
