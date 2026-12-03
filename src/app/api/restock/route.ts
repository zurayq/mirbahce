import { bodyJson, checkOrigin, errorResponse, limit } from '@/lib/security';
import { restockInput, subscribeRestock } from '@/lib/restock';

export async function POST(request: Request) {
  try {
    checkOrigin(request);
    await limit(request,'restock-signup',18,1800);
    const input=restockInput.parse(await bodyJson(request,2500));
    await limit(request,'restock-contact',12,3600,input.email ?? input.phone);
    const delivery = await subscribeRestock(input);
    return Response.json({ok:true,delivery}, {status:201});
  } catch (error) {
    return errorResponse(error);
  }
}
