import { after } from 'next/server';
import { checkoutSelection, orderInput } from '@/lib/commerce-model';
import { review, submitOrder } from '@/lib/commerce';
import { bodyJson, checkOrigin, errorResponse, limit } from '@/lib/security';
import { deliverOrderMail } from '@/lib/order-mail';

async function handle(request: Request, submit: boolean) {
  try {
    checkOrigin(request);
    await limit(
      request,
      submit ? 'checkout-submit' : 'checkout-review',
      submit ? 35 : 120,
      900,
    );
    const raw = await bodyJson(request, 40000);
    if (!submit)
      return Response.json(await review(checkoutSelection.parse(raw)));
    const input = orderInput.parse(raw);
    await limit(request, 'checkout-email', 8, 900, input.email.toLowerCase());
    const result = await submitOrder(input);
    after(() => deliverOrderMail(input.id).catch(() => undefined));
    return Response.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
export const POST = (request: Request) => handle(request, true);
export const PUT = (request: Request) => handle(request, false);
