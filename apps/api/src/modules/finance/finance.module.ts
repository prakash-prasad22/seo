import { Module } from '@nestjs/common';
import { InvoicesController, InvoicesService } from './invoices';
import { LedgerService } from './ledger.service';
import { PaymentsController, PaymentsService, WebhookIngestService, WebhooksController } from './payments';
import { PayoutsController, PayoutsService } from './payouts';
import { RazorpayProvider } from './providers/razorpay.provider';
import { StripeProvider } from './providers/stripe.provider';
import { WebhookProcessorService } from './webhook-processor';

@Module({
  controllers: [InvoicesController, PaymentsController, WebhooksController, PayoutsController],
  providers: [InvoicesService, LedgerService, PaymentsService, WebhookIngestService, WebhookProcessorService, PayoutsService, RazorpayProvider, StripeProvider],
  exports: [InvoicesService, PaymentsService, WebhookProcessorService],
})
export class FinanceModule {}
