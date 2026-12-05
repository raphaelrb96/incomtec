export type IntegrationCategoryId = 'catalog' | 'payments' | 'ai' | 'marketing' | 'erp';

export interface IntegrationFieldDef {
  key: string;
  label: string;
  type: 'text' | 'password' | 'url';
  placeholder: string;
}

export interface IntegrationProviderMeta {
  id: string;
  category: IntegrationCategoryId;
  name: string;
  shortDescription: string;
  fullDescription: string;
  docsUrl: string;
  pricingSummary: string;
  rateLimits: string[];
  rules: string[];
  quota?: {
    unitLabel: string; // ex: 'requisições / dia'
    defaultLimit: number;
    period: 'daily' | 'monthly';
  };
  fields: IntegrationFieldDef[];
}

export const INTEGRATION_CATEGORIES: Array<{
  id: IntegrationCategoryId;
  label: string;
  description: string;
}> = [
  { id: 'catalog', label: 'Catálogo de Produtos', description: 'Mouser, DigiKey' },
  { id: 'payments', label: 'Pagamentos', description: 'Mercado Pago, Asaas, Stripe' },
  { id: 'ai', label: 'Inteligência Artificial', description: 'Gemini AI, OpenAI' },
  { id: 'marketing', label: 'Marketing & Conversões', description: 'Meta CAPI, Google Ads/GA4' },
  { id: 'erp', label: 'ERP & Logística', description: 'Webhooks, NF-e, Frete' },
];

export const INTEGRATION_PROVIDERS: IntegrationProviderMeta[] = [
  {
    id: 'mouser',
    category: 'catalog',
    name: 'Mouser Electronics',
    shortDescription: 'Busca B2B por Part Number com datasheets PDF, preços e estoque global.',
    fullDescription:
      'API oficial da Mouser Electronics para consulta de componentes eletrônicos e automação industrial por Part Number (MPN) ou palavra-chave, retornando faixas de preço, estoque e links de datasheets.',
    docsUrl: 'https://api.mouser.com/api/docs/ui/index',
    pricingSummary: 'Gratuita para desenvolvedores e distribuidores cadastrados.',
    rateLimits: [
      'Limite padrão: 100 requisições/dia no tier inicial (expansível até 1.000/dia mediante aprovação).',
      'Máximo de 50 registros retornados por chamada.',
      'Recomendado cachear resultados no Firestore para economizar cota.',
    ],
    rules: [
      'Exige MOUSER_API_KEY gerada no portal MyMouser.',
      'Part Numbers são consultados em tempo real no catálogo norte-americano/global.',
      'Preços retornados em USD (ou moeda configurada na conta Mouser).',
    ],
    quota: {
      unitLabel: 'requisições / dia',
      defaultLimit: 100,
      period: 'daily',
    },
    fields: [
      {
        key: 'apiKey',
        label: 'Mouser Search API Key',
        type: 'password',
        placeholder: 'Cole sua Mouser API Key',
      },
    ],
  },
  {
    id: 'digikey',
    category: 'catalog',
    name: 'DigiKey',
    shortDescription: 'Catálogo paramétrico global de componentes eletrônicos via OAuth2.',
    fullDescription:
      'API v4 da DigiKey para busca paramétrica avançada, especificações técnicas detalhadas, estoque de fábrica e lead time.',
    docsUrl: 'https://developer.digikey.com/',
    pricingSummary: 'Plano gratuito Sandbox/Production com limite por minuto e diário.',
    rateLimits: [
      'Plano gratuito: até 1.000 requisições/dia e 120 requisições/minuto.',
      'Token OAuth2 expira periodicamente e requer renovação automática.',
    ],
    rules: [
      'Exige criação de aplicativo no DigiKey Developer Portal.',
      'Necessário Client ID e Client Secret válidos.',
    ],
    quota: {
      unitLabel: 'requisições / dia',
      defaultLimit: 1000,
      period: 'daily',
    },
    fields: [
      {
        key: 'clientId',
        label: 'Client ID',
        type: 'text',
        placeholder: 'DigiKey Client ID',
      },
      {
        key: 'clientSecret',
        label: 'Client Secret',
        type: 'password',
        placeholder: 'DigiKey Client Secret',
      },
    ],
  },
  {
    id: 'mercadopago',
    category: 'payments',
    name: 'Mercado Pago',
    shortDescription: 'PIX, Cartão de Crédito e Checkout Transparente no Brasil.',
    fullDescription:
      'Gateway de pagamentos para processamento instantâneo de PIX, cartões e links de pagamento na loja B2B.',
    docsUrl: 'https://www.mercadopago.com.br/developers/pt/docs',
    pricingSummary: 'Sem mensalidade; tarifa por transação conforme plano da conta.',
    rateLimits: ['Sem limite rígido de chamadas para checkout padrão.'],
    rules: [
      'Utilize credenciais de Teste antes de ativar em Produção.',
      'Configure o webhook de notificações IPN/Webhooks para atualização automática de pedidos.',
    ],
    fields: [
      { key: 'publicKey', label: 'Public Key', type: 'text', placeholder: 'APP_USR-...' },
      { key: 'accessToken', label: 'Access Token', type: 'password', placeholder: 'APP_USR-...' },
    ],
  },
  {
    id: 'asaas',
    category: 'payments',
    name: 'Asaas (Boleto B2B & PIX)',
    shortDescription: 'Emissão de boletos faturados, cobranças recorrentes e régua.',
    fullDescription:
      'Plataforma focada em cobrança B2B com emissão de boleto registrado, PIX dinâmico e régua automática de vencimento.',
    docsUrl: 'https://docs.asaas.com/',
    pricingSummary: 'Tarifa por boleto compensado ou PIX recebido.',
    rateLimits: ['Rate limit padrão de 100 requisições/minuto na API v3.'],
    rules: [
      'Suporta ambiente Sandbox e Produção com chaves distintas.',
      'Ideal para vendas B2B faturadas (28/56 dias).',
    ],
    fields: [
      { key: 'apiKey', label: 'Asaas API Key', type: 'password', placeholder: '$aact_...' },
    ],
  },
  {
    id: 'stripe',
    category: 'payments',
    name: 'Stripe',
    shortDescription: 'Cartões internacionais, assinaturas e pagamentos multi-moeda.',
    fullDescription:
      'Infraestrutura global de pagamentos para cartões de crédito corporativos e faturamento internacional.',
    docsUrl: 'https://stripe.com/docs/api',
    pricingSummary: 'Tarifa percentual + fixa por transação aprovada.',
    rateLimits: ['Até 100 requisições/segundo em modo live.'],
    rules: ['Use Publishable Key no cliente e Secret Key apenas no backend.'],
    fields: [
      { key: 'publicKey', label: 'Publishable Key', type: 'text', placeholder: 'pk_live_...' },
      { key: 'secretKey', label: 'Secret Key', type: 'password', placeholder: 'sk_live_...' },
    ],
  },
  {
    id: 'gemini',
    category: 'ai',
    name: 'Google Gemini AI',
    shortDescription: 'Normalização de atributos, leitura de datasheets PDF e descrições B2B.',
    fullDescription:
      'Modelos Gemini para extração multimodal de especificações técnicas, tradução e padronização de catálogo industrial.',
    docsUrl: 'https://ai.google.dev/gemini-api/docs',
    pricingSummary: 'Tier gratuito disponível no Google AI Studio; pago por milhão de tokens.',
    rateLimits: [
      'Free tier: limite de RPM/TPM varia por modelo (ex: gemini-2.5-flash).',
      'Recomendado definir teto mensal de uso no Google Cloud.',
    ],
    rules: ['Nunca exponha a Gemini API Key no frontend público.'],
    quota: {
      unitLabel: 'chamadas / dia',
      defaultLimit: 1500,
      period: 'daily',
    },
    fields: [
      { key: 'apiKey', label: 'Gemini API Key', type: 'password', placeholder: 'AIza...' },
      { key: 'model', label: 'Modelo Padrão', type: 'text', placeholder: 'gemini-2.5-flash' },
    ],
  },
  {
    id: 'openai',
    category: 'ai',
    name: 'OpenAI',
    shortDescription: 'Modelos GPT para geração assistida e fallback de catálogo.',
    fullDescription:
      'API da OpenAI utilizada como motor alternativo de enriquecimento e geração de descrições técnicas.',
    docsUrl: 'https://platform.openai.com/docs',
    pricingSummary: 'Pré-pago por créditos e consumo de tokens.',
    rateLimits: ['Limites variam conforme Tier da conta (Tier 1 a Tier 5).'],
    rules: ['Gerencie limites de gasto direto no painel de Billing da OpenAI.'],
    fields: [
      { key: 'apiKey', label: 'OpenAI API Key', type: 'password', placeholder: 'sk-...' },
    ],
  },
  {
    id: 'meta',
    category: 'marketing',
    name: 'Meta Ads (Conversions API)',
    shortDescription: 'Disparo server-side de eventos do CRM (Lead, Contact, Purchase).',
    fullDescription:
      'Integração com a API de Conversões da Meta para enviar eventos do funil do CRM preservando fbc, fbp e ctwa_clid.',
    docsUrl: 'https://developers.facebook.com/docs/marketing-api/conversions-api',
    pricingSummary: 'Gratuito (vinculado à conta de anúncios Meta Business).',
    rateLimits: ['Sem custo adicional; respeita deduplicação via event_id.'],
    rules: [
      'Nunca sobrescrever IP/User-Agent do lead com dados do operador.',
      'Cada etapa do funil no /crm pode disparar um evento distinto.',
    ],
    fields: [
      { key: 'pixelId', label: 'Pixel ID', type: 'text', placeholder: '123456789012345' },
      { key: 'accessToken', label: 'CAPI Access Token', type: 'password', placeholder: 'EAAG...' },
    ],
  },
  {
    id: 'google',
    category: 'marketing',
    name: 'Google Ads & GA4',
    shortDescription: 'Measurement Protocol para conversão de etapas do CRM.',
    fullDescription:
      'Envia eventos server-side (generate_lead, qualify_lead, purchase) para o Google Analytics 4 e Google Ads.',
    docsUrl: 'https://developers.google.com/analytics/devguides/collection/protocol/ga4',
    pricingSummary: 'Gratuito via Google Analytics 4.',
    rateLimits: ['Máximo de 25 eventos por lote no Measurement Protocol.'],
    rules: ['Exige Measurement ID (G-...) e API Secret gerada no fluxo de dados do GA4.'],
    fields: [
      { key: 'measurementId', label: 'Measurement ID', type: 'text', placeholder: 'G-XXXXXXXXXX' },
      { key: 'apiSecret', label: 'API Secret', type: 'password', placeholder: 'Secret do GA4' },
    ],
  },
  {
    id: 'webhook',
    category: 'erp',
    name: 'Webhook / API do ERP',
    shortDescription: 'Sincronização de estoque, pedidos e emissão de NF-e.',
    fullDescription:
      'Conecta o painel administrativo ao ERP da empresa para sincronização bidirecional de saldos, pedidos e notas fiscais.',
    docsUrl: 'https://firebase.google.com/docs',
    pricingSummary: 'Conforme infraestrutura do ERP utilizado.',
    rateLimits: ['Configurável conforme capacidade do servidor ERP.'],
    rules: ['Recomenda-se autenticação via Bearer Token e HTTPS obrigatório.'],
    fields: [
      { key: 'url', label: 'URL do Endpoint / Webhook', type: 'url', placeholder: 'https://erp.empresa.com.br/webhook' },
      { key: 'token', label: 'Bearer Token', type: 'password', placeholder: 'Token de autenticação' },
    ],
  },
  {
    id: 'shipping',
    category: 'erp',
    name: 'Logística & Frete',
    shortDescription: 'Cotação de frete e geração de etiquetas (Correios / Jadlog).',
    fullDescription:
      'Integração para cálculo automático de frete no checkout/cotação e geração de etiquetas de despacho.',
    docsUrl: 'https://docs.melhorenvio.com.br/',
    pricingSummary: 'Conforme contrato com transportadora ou hub de frete.',
    rateLimits: ['Cachear cotações idênticas por CEP/peso para evitar lentidão.'],
    rules: ['Informar CEP de origem dos CDs configurados no módulo de Estoque.'],
    fields: [
      { key: 'provider', label: 'Provedor', type: 'text', placeholder: 'Melhor Envio / Jadlog' },
      { key: 'token', label: 'Token da API de Frete', type: 'password', placeholder: 'Token' },
    ],
  },
  {
    id: 'nfe',
    category: 'erp',
    name: 'Emissor de Nota Fiscal (NF-e)',
    shortDescription: 'Emissão automática de NF-e, DANFE em PDF e envio de XML fiscal.',
    fullDescription:
      'Integração fiscal (ex: Focus NFe, eNotas ou Bling) para emissão automática de NF-e ao faturar pedidos B2B.',
    docsUrl: 'https://focusnfe.com.br/doc/',
    pricingSummary: 'Conforme plano do emissor fiscal contratado.',
    rateLimits: ['Respeita limites de fila da SEFAZ estadual e do provedor fiscal.'],
    rules: ['Exige CNPJ emissor, Inscrição Estadual e Certificado Digital A1 válido no provedor.'],
    fields: [
      { key: 'provider', label: 'Provedor Fiscal', type: 'text', placeholder: 'Focus NFe / eNotas' },
      { key: 'token', label: 'Token da API Fiscal', type: 'password', placeholder: 'Token NF-e' },
    ],
  },
];

export function getProviderMeta(id: string): IntegrationProviderMeta | undefined {
  return INTEGRATION_PROVIDERS.find((p) => p.id === id);
}
