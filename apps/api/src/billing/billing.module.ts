import { Module } from '@nestjs/common';
import {
  AdminPaymentGatewaysController,
  AdminPaymentsController,
  AdminPlansController,
  AvailablePaymentGatewaysController,
} from './billing.controller';
import { BillingService } from './billing.service';

@Module({
  controllers: [
    AdminPlansController,
    AdminPaymentsController,
    AdminPaymentGatewaysController,
    AvailablePaymentGatewaysController,
  ],
  providers: [BillingService],
})
export class BillingModule {}
