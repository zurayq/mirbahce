import { after } from 'next/server';
import {
  bodyJson,
  checkOrigin,
  errorResponse,
  HttpError,
  limit,
} from '@/lib/security';
import { quoteSchema } from '@/lib/model';
import { notify, saveRequest } from '@/lib/requests';
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    await limit(request, 'quote', 30, 900);
    const input = quoteSchema.parse(await bodyJson(request, 25000));
    if (!input.items.length && input.message.length < 5)
      throw new HttpError(400, 'Talebinizi kısaca açıklayın.');
    await limit(request, 'quote-email', 5, 900, input.email.toLowerCase());
    if (await saveRequest(input))
      after(() => notify(input.id).catch(() => undefined));
    return Response.json({ id: input.id }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
