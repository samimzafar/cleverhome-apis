import { IStripeService } from '../../domain/services/IStripe.service';
import { prisma } from '../../../../config/Prisma/prisma';

export interface ListInvoicesRequest {
  userId: string;
  limit?: number;
}

export interface InvoiceResponse {
  id: string;
  number: string;
  amountDue: number;
  amountPaid: number;
  currency: string;
  status: string;
  pdfUrl: string | null;
  hostedInvoiceUrl: string | null;
  createdAt: Date;
  periodStart: Date | null;
  periodEnd: Date | null;
}

export class ListInvoicesUseCase {
  constructor(private stripeService: IStripeService) {}

  async execute(request: ListInvoicesRequest): Promise<InvoiceResponse[]> {
    const user = await prisma.user.findUnique({
      where: { id: request.userId }
    });

    if (!user) {
      throw new Error('User not found');
    }

    if (!user.stripeCustomerId) {
      return [];
    }

    const invoices = await this.stripeService.listCustomerInvoices(
      user.stripeCustomerId,
      request.limit || 10
    );

    return invoices.data
      .filter((invoice) => !!invoice.id) // filter out invoices without id
      .map((invoice) => ({
        id: invoice.id ?? 'unknown-id', // fallback to string
        number: invoice.number ?? '',
        amountDue: invoice.amount_due,
        amountPaid: invoice.amount_paid,
        currency: invoice.currency,
        status: invoice.status ?? 'unknown',
        pdfUrl: invoice.invoice_pdf ?? null,
        hostedInvoiceUrl: invoice.hosted_invoice_url ?? null,
        createdAt: new Date((invoice.created ?? 0) * 1000),
        periodStart: invoice.period_start
          ? new Date(invoice.period_start * 1000)
          : null,
        periodEnd: invoice.period_end
          ? new Date(invoice.period_end * 1000)
          : null
      }));
  }
}
