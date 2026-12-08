import { NextResponse } from 'next/server';
import { z } from 'genkit';
import { ai } from '@/lib/genkit';
import { googleAI } from '@genkit-ai/googleai';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  fetchAiIntegrationsConfig,
  resolveDefaultAiModel,
} from '@/lib/ai-telemetry/modelResolver';

const ProductSchema = z.object({
  title: z.string().describe('Título técnico em PT-BR claro para catálogo B2B'),
  mpn: z.string().describe('Part Number real do fabricante (ex: E2B-M12KS04-M1-B1)'),
  manufacturer: z.string().describe('Nome do fabricante real (ex: Omron, Siemens, Mean Well, Schneider)'),
  description: z.string().describe('Descrição técnica objetiva em PT-BR'),
  price: z.number().optional().describe('Preço médio estimado de mercado em BRL'),
  specs: z.record(z.string(), z.string()).describe('Mapa chave-valor dos atributos técnicos padronizados'),
});

const OutputSchema = z.object({
  products: z.array(ProductSchema),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      departmentName = 'Automação Industrial',
      categoryName = 'Sensores',
      attributeTemplates = [],
      count = 15,
      existingMpns = [],
      model: requestedModel,
    } = body as {
      departmentName?: string;
      categoryName?: string;
      attributeTemplates?: Array<{ code: string; name: string; unit?: string }>;
      count?: number;
      existingMpns?: string[];
      model?: string;
    };

    const safeCount = Math.min(Math.max(Number(count) || 10, 1), 30);
    const attrDesc = attributeTemplates.length
      ? attributeTemplates.map((a) => `- ${a.code} (${a.name}${a.unit ? `, unidade: ${a.unit}` : ''})`).join('\n')
      : '- tensao_operacao (Tensão de Operação, V)\n- encapsulamento (Encapsulamento)';

    const avoidList = existingMpns.slice(0, 50).join(', ');

    const startedAt = Date.now();
    const integrations = await fetchAiIntegrationsConfig();
    const modelName =
      requestedModel?.trim() ||
      resolveDefaultAiModel(
        integrations,
        'gemini',
        'products',
        'gemini-3.5-flash-lite'
      );
    const response = await ai.generate({
      model: googleAI.model(modelName),
      output: { schema: OutputSchema },
      prompt: `Você é um engenheiro especialista em catálogo B2B industrial e eletrônico (INCOMTEC).
Gere uma lista de ${safeCount} produtos REAIS e comerciais de mercado para:
- Departamento: ${departmentName}
- Categoria: ${categoryName}

Regras obrigatórias:
1. Use APENAS Part Numbers (MPN) e fabricantes reais líderes de mercado no Brasil (ex: Siemens, Schneider Electric, WEG, Omron, Sick, Mean Well, Phoenix Contact, Allen-Bradley, Delta, Texas Instruments, STMicroelectronics).
2. Título e descrição devem estar em português técnico (PT-BR).
3. Preencha o objeto "specs" usando exatamente as chaves abaixo e suas unidades padrão:
${attrDesc}
4. NÃO repita nenhum destes MPNs já existentes: ${avoidList || 'nenhum'}.`,
    });

    const products = response.output?.products || [];
    const usage = response.usage;

    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'products',
      feature: 'bulk_product_enrichment',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: {
        input: usage?.inputTokens ?? 0,
        output: usage?.outputTokens ?? 0,
        thinking: usage?.thoughtsTokens ?? 0,
        cached: usage?.cachedContentTokens ?? 0,
        total: usage?.totalTokens ?? 0,
      },
      inputSummary: `Gerar ${safeCount} produtos para ${departmentName} > ${categoryName}`,
      outputSummary: `${products.length} produtos gerados com especificações técnicas.`,
      inputPayload: { departmentName, categoryName, count: safeCount },
      outputPayload: { generatedCount: products.length },
    });

    return NextResponse.json({ products });
  } catch (err) {
    console.error('Erro em ai-bulk-generate:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao gerar lote com IA' },
      { status: 500 }
    );
  }
}
