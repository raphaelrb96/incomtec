import { NextResponse } from 'next/server';
import {
  generateBulkProductsWithAi,
  type BulkGenerateInput,
} from '@/lib/catalog/aiBulkGenerateServer';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as BulkGenerateInput;
    const products = await generateBulkProductsWithAi(body);
    return NextResponse.json({ products });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao gerar lote com IA';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
