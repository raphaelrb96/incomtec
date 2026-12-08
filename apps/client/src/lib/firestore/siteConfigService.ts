import { doc, getDoc, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from './collections';
import type { SiteConfig } from '@/types/cms/siteConfig';

export const SITE_CONFIG_DOCS = {
  PUBLISHED: 'site_config_published',
  DRAFT: 'site_config_draft',
} as const;

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  version: 1,
  theme: {
    goldPrimary: '#9b111e',
    goldHover: '#7d0d18',
    goldGradientFrom: '#9b111e',
    goldGradientTo: '#7d0d18',
    surfaceDark: '#ffffff',
    surfaceLight: '#ffffff',
    textPrimary: '#18181b',
    textMuted: '#52525b',
    borderRadius: '2xl',
    containerMaxWidth: '7xl',
  },
  topbar: {
    isVisible: true,
    bgColor: '#9b111e',
    accentColor: '#ffffff',
    announcementText: '+100 mil produtos em tecnologia, automação e suprimentos',
    phoneText: 'Atendimento Corporativo e Vendas: 0800 591 0000',
    rightLinks: [
      { label: 'Upload de Planilha / BOM', href: '/cotacoes/nova' },
      { label: 'Carteira & Pagamento Seguro', href: '/carteira' },
    ],
  },
  header: {
    bgColor: '#ffffff',
    isSticky: true,
    logoText: 'INCOMTEC',
    logoBadgeText: '',
    logoSubtitle: 'Soluções Corporativas',
    searchPlaceholder:
      'Busque por Part Number (MPN), SKU, Fabricante, ou Especificação (ex: Sensor M12 PNP)...',
    showSearchBar: true,
    showQuoteButton: true,
    quoteButtonLabel: 'Solicitar Cotação',
    showFavoritesIcon: true,
    showCartIcon: true,
    showDepartmentBar: true,
    departmentBarBgColor: '#ffffff',
    accentBorderColor: 'rgba(155, 17, 30, 0.18)',
  },
  sectionsOrder: [
    { key: 'hero', label: 'Hero Dourada & Bento Showcase', isVisible: true },
    { key: 'trustBar', label: 'Faixa de Pagamentos & Benefícios', isVisible: true },
    { key: 'visualCategories', label: 'Categorias Industriais Visuais', isVisible: true },
    { key: 'howItWorks', label: 'Como Funciona (4 Passos)', isVisible: true },
    { key: 'featuredProducts', label: 'Vitrine de Produtos em Destaque', isVisible: true },
    { key: 'bomCtaBanner', label: 'Banner CTA Cotação', isVisible: true },
    { key: 'guidesSection', label: 'Guias Técnicos & Dicas', isVisible: true },
    { key: 'partnerBrands', label: 'Marcas Parceiras', isVisible: true },
    { key: 'newsletter', label: 'Receba Ofertas e Novidades', isVisible: true },
  ],
  hero: {
    isVisible: true,
    layoutVariant: 'split_bento',
    paddingY: 'normal',
    backgroundType: 'radial_gold_dark',
    overlayOpacity: 85,
    showGridPattern: true,
    rightPanelMode: 'auto_offers_or_departments',
    badge: {
      isVisible: true,
      text: 'E-commerce Industrial PF & PJ · Pronta Entrega em Todo o Brasil',
      bgColor: 'rgba(155, 17, 30, 0.08)',
      textColor: '#9b111e',
      borderColor: 'rgba(155, 17, 30, 0.25)',
    },
    titlePrefix: 'Tudo o que sua empresa precisa em',
    titleHighlight: 'tecnologia e suprimentos',
    titleSuffix: 'com agilidade, garantia e suporte.',
    titleSize: '5xl',
    subtitle:
      'Soluções Corporativas para Modernizar e automatizar sua Empresa. Compre em poucos cliques ou envie sua cotação para receber uma proposta comercial rápida.',
    primaryCta: {
      isVisible: true,
      label: 'Fazer Cotação',
      href: '/cotacoes/nova',
      bgColor: '#9b111e',
      textColor: '#ffffff',
    },
    secondaryCta: {
      isVisible: true,
      label: 'Abrir no WhatsApp',
      href: 'https://wa.me/5511999999999?text=Ol%C3%A1%2C%20gostaria%20de%20fazer%20uma%20cota%C3%A7%C3%A3o%20com%20a%20INCOMTEC',
      borderColor: '#16a34a',
      textColor: '#ffffff',
    },
    metrics: [
      { value: '+1.200', label: 'Itens em estoque', valueColor: '#18181b' },
      { value: '+40', label: 'Marcas globais', valueColor: '#18181b' },
      { value: '100%', label: 'Pagamento Seguro', valueColor: '#9b111e' },
    ],
    bentoCards: [
      {
        id: 'bento-1',
        isVisible: true,
        size: 'wide',
        tagText: 'Linha Destaque',
        tagBgColor: '#fef3c7',
        tagTextColor: '#b45309',
        title: 'Automação & Proteção Elétrica',
        subtitle: 'Disjuntores, Contatores & Inversores ABB',
        imageUrl: '/images/catalog/abb-automation.jpg',
        linkLabel: 'Ver linha completa',
        linkUrl: '/cotacoes/nova',
        cardBgColor: '#ffffff',
      },
      {
        id: 'bento-2',
        isVisible: true,
        size: 'square',
        tagText: 'CLPs & Controle',
        tagBgColor: '#fffbeb',
        tagTextColor: '#d97706',
        title: 'SIMATIC S7-1200',
        subtitle: 'Controladores Siemens',
        imageUrl: '/images/catalog/plc-siemens.jpg',
        linkLabel: 'Cotar',
        linkUrl: '/cotacoes/nova',
        cardBgColor: '#ffffff',
      },
      {
        id: 'bento-3',
        isVisible: true,
        size: 'square',
        tagText: 'Redes Industriais',
        tagBgColor: '#ecfdf5',
        tagTextColor: '#047857',
        title: 'Switches Gigabit SFP',
        subtitle: 'Conectividade Gerenciável',
        imageUrl: '/images/catalog/industrial-switch.jpg',
        linkLabel: 'Cotar',
        linkUrl: '/cotacoes/nova',
        cardBgColor: '#ffffff',
      },
    ],
    offerSlides: [
      {
        id: 'offer-1',
        isVisible: true,
        badgeText: 'OFERTA RELÂMPAGO · 12% OFF',
        brand: 'SIEMENS',
        mpn: '6ES7214-1AG40-0XB0',
        title: 'CLP SIMATIC S7-1200 CPU 1214C DC/DC/DC',
        subtitle: 'Pronta entrega · 14 DI / 10 DO · Interface PROFINET integrada',
        imageUrl: '/images/catalog/plc-siemens.jpg',
        originalPrice: 3890.0,
        offerPrice: 3420.0,
        ctaLabel: 'Aproveitar Oferta',
        ctaHref: '/carrinho',
      },
      {
        id: 'offer-2',
        isVisible: true,
        badgeText: 'LOTE INDUSTRIAL · 15% OFF',
        brand: 'ABB',
        mpn: 'ACS580-01-012A-4',
        title: 'Kit Automação & Proteção Elétrica ABB',
        subtitle: 'Disjuntores Tmax XT, Contatores AF e Inversor de Frequência',
        imageUrl: '/images/catalog/abb-automation.jpg',
        originalPrice: 4850.0,
        offerPrice: 4120.0,
        ctaLabel: 'Cotar / Comprar',
        ctaHref: '/cotacoes/nova',
      },
      {
        id: 'offer-3',
        isVisible: true,
        badgeText: 'DESTAQUE DA SEMANA · 10% OFF',
        brand: 'ZEBRA',
        mpn: 'ZT41142-T010000Z',
        title: 'Impressora Térmica Industrial ZT411 203dpi',
        subtitle: 'Estrutura metálica · USB, Ethernet e Serial · Garantia oficial',
        imageUrl: '/images/catalog/thermal-printer.jpg',
        originalPrice: 6890.0,
        offerPrice: 6200.0,
        ctaLabel: 'Ver Condição no Pix',
        ctaHref: '/carrinho',
      },
    ],
  },
  trustBar: {
    isVisible: true,
    bgColor: '#ffffff',
    borderColor: '#e2e8f0',
    items: [
      {
        id: 'tb-1',
        icon: 'qrcode',
        title: 'Pix com 3% OFF',
        subtitle: 'Aprovação e envio imediato',
        iconBgColor: '#ecfdf5',
        iconColor: '#059669',
      },
      {
        id: 'tb-2',
        icon: 'file',
        title: 'Pagamento Seguro',
        subtitle: 'Pix, Boleto Bancário e Cartão de Crédito',
        iconBgColor: '#fffbeb',
        iconColor: '#d97706',
      },
      {
        id: 'tb-3',
        icon: 'wallet',
        title: 'Carteira & Cashback',
        subtitle: 'Crédito reutilizável no checkout',
        iconBgColor: '#fef3c7',
        iconColor: '#b45309',
      },
      {
        id: 'tb-4',
        icon: 'truck',
        title: 'Logística Expressa + NF-e',
        subtitle: 'DANFE e XML direto no portal',
        iconBgColor: '#f1f5f9',
        iconColor: '#334155',
      },
    ],
  },
  visualCategories: {
    isVisible: true,
    eyebrowText: 'Catálogo Técnico Completo',
    title: 'Explore por Departamento & Categoria',
    departmentsTitle: 'Departamentos Industriais',
    departmentsSubtitle: 'Selecione um setor para filtrar as categorias especializadas',
    ctaLabel: 'Solicitar item fora de catálogo',
    ctaHref: '/cotacoes/nova',
    columnsDesktop: 3,
    showDepartmentCovers: true,
    showCategoryCovers: true,
    showCategorySearch: true,
    initialVisibleCategories: 12,
    categories: [
      {
        id: 'cat-1',
        isVisible: true,
        title: 'Automação, CLPs & Drives',
        countLabel: '340+ itens',
        description: 'Controladores programáveis, IHMs, inversores e partida suave',
        imageUrl: '/images/catalog/plc-siemens.jpg',
        href: '/cotacoes/nova',
        badgeBgColor: '#fef3c7',
        badgeTextColor: '#b45309',
      },
      {
        id: 'cat-2',
        isVisible: true,
        title: 'Proteção & Comando Elétrico',
        countLabel: '280+ itens',
        description: 'Disjuntores caixa moldada, contatores e relés térmicos',
        imageUrl: '/images/catalog/abb-automation.jpg',
        href: '/cotacoes/nova',
        badgeBgColor: '#fef3c7',
        badgeTextColor: '#b45309',
      },
      {
        id: 'cat-3',
        isVisible: true,
        title: 'Sensores & Instrumentação',
        countLabel: '190+ itens',
        description: 'Sensores indutivos M12/M18, fotoelétricos e transdutores',
        imageUrl: '/images/catalog/industrial-sensor.jpg',
        href: '/cotacoes/nova',
        badgeBgColor: '#fef3c7',
        badgeTextColor: '#b45309',
      },
      {
        id: 'cat-4',
        isVisible: true,
        title: 'Redes & Conectividade',
        countLabel: '120+ itens',
        description: 'Switches gerenciáveis Gigabit, fibra óptica e conectores',
        imageUrl: '/images/catalog/industrial-switch.jpg',
        href: '/cotacoes/nova',
        badgeBgColor: '#fef3c7',
        badgeTextColor: '#b45309',
      },
      {
        id: 'cat-5',
        isVisible: true,
        title: 'Impressão & Identificação',
        countLabel: '95+ itens',
        description: 'Impressoras térmicas industriais, etiquetas e coletores',
        imageUrl: '/images/catalog/thermal-printer.jpg',
        href: '/cotacoes/nova',
        badgeBgColor: '#fef3c7',
        badgeTextColor: '#b45309',
      },
      {
        id: 'cat-6',
        isVisible: true,
        title: 'Ferramentas Profissionais',
        countLabel: '210+ itens',
        description: 'Furadeiras e parafusadeiras Brushless 18V de alto torque',
        imageUrl: '/images/catalog/power-drill.jpg',
        href: '/cotacoes/nova',
        badgeBgColor: '#fef3c7',
        badgeTextColor: '#b45309',
      },
    ],
  },
  featuredProducts: {
    isVisible: true,
    eyebrowText: 'Pronta Entrega',
    title: 'Produtos em Destaque',
    showPixDiscountBadge: true,
    pixDiscountPercent: 3,
    sourceMode: 'manual_skus',
    items: [
      {
        sku: 'INC-CLP-1214',
        mpn: '6ES7214-1AG40-0XB0',
        brand: 'SIEMENS',
        name: 'CPU SIMATIC S7-1200 1214C DC/DC/DC 14DI/10DO PROFINET',
        imageUrl: '/images/catalog/plc-siemens.jpg',
        price: 3650.0,
        tierNote: '5+ un: R$ 3.420,00',
        stockLabel: 'Pronta entrega (18 un.)',
        isVisible: true,
      },
      {
        sku: 'INC-SWI-8002',
        mpn: 'EDS-G512E-4GSFP',
        brand: 'MOXA / SIEMENS',
        name: 'Switch Industrial Gerenciável 8 Portas Gigabit + 2 SFP Fibra',
        imageUrl: '/images/catalog/industrial-switch.jpg',
        price: 2490.0,
        tierNote: '4+ un: R$ 2.290,00',
        stockLabel: 'Pronta entrega (9 un.)',
        isVisible: true,
      },
      {
        sku: 'INC-SEN-0042',
        mpn: 'E2B-M12KS04-WP-B1',
        brand: 'OMRON',
        name: 'Sensor Indutivo Cilíndrico M12 PNP NA 4mm Cabo 2m IP67',
        imageUrl: '/images/catalog/industrial-sensor.jpg',
        price: 148.5,
        tierNote: '10+ un: R$ 132,00',
        stockLabel: 'Pronta entrega (140 un.)',
        isVisible: true,
      },
      {
        sku: 'INC-PRT-4110',
        mpn: 'ZT41142-T010000Z',
        brand: 'ZEBRA',
        name: 'Impressora Térmica Industrial ZT411 203dpi USB/Ethernet/Serial',
        imageUrl: '/images/catalog/thermal-printer.jpg',
        price: 6890.0,
        tierNote: '3+ un: R$ 6.490,00',
        stockLabel: 'Pronta entrega (5 un.)',
        isVisible: true,
      },
      {
        sku: 'INC-FER-1890',
        mpn: 'M18-FPD3-502X',
        brand: 'MILWAUKEE',
        name: 'Furadeira / Parafusadeira de Impacto Brushless 18V 158Nm',
        imageUrl: '/images/catalog/power-drill.jpg',
        price: 2180.0,
        tierNote: '3+ un: R$ 1.990,00',
        stockLabel: 'Pronta entrega (12 un.)',
        isVisible: true,
      },
      {
        sku: 'INC-ELC-4012',
        mpn: 'IKW40N120H3',
        brand: 'INFINEON / TI',
        name: 'Kit Eletrônica de Potência: Módulo IGBT 1200V + MCU + Indutor SMD',
        imageUrl: '/images/catalog/electronic-components.jpg',
        price: 420.0,
        tierNote: '20+ un: R$ 365,00',
        stockLabel: 'Pronta entrega (85 un.)',
        isVisible: true,
      },
    ],
  },
  bomCtaBanner: {
    isVisible: true,
    eyebrowText: 'Atendimento Corporativo & Engenharia',
    title: 'Tem uma lista de materiais (BOM) ou projeto com múltiplos itens?',
    subtitle:
      'Envie sua planilha Excel/CSV ou adicione os Part Numbers diretamente no portal. Nossa equipe retorna com proposta personalizada, prazos claros e atendimento dedicado para sua indústria ou empresa.',
    checklistItems: [
      'Proposta formal em PDF',
      'Aprovação online em 1 clique',
      'Atendimento dedicado para indústrias e empresas',
    ],
    gradientFrom: '#fff1f2',
    gradientTo: '#ffffff',
    primaryButton: {
      label: 'Solicitar Cotação Agora',
      href: '/cotacoes/nova',
      bgColor: '#9b111e',
      textColor: '#ffffff',
    },
    secondaryButton: {
      label: 'Acessar Carteira Digital',
      href: '/carteira',
      isVisible: true,
    },
  },
  partnerBrands: {
    isVisible: true,
    title: 'Distribuição & Procedência Garantida das Principais Marcas',
    brands: [
      { name: 'ABB' },
      { name: 'SIEMENS' },
      { name: 'OMRON' },
      { name: 'SCHNEIDER ELECTRIC' },
      { name: 'ZEBRA' },
      { name: 'MILWAUKEE' },
      { name: 'BOSCH' },
      { name: 'MAKITA' },
      { name: 'INFINEON' },
      { name: 'TEXAS INSTRUMENTS' },
      { name: 'WEIDMÜLLER' },
      { name: 'TDK' },
    ],
  },
  howItWorks: {
    isVisible: true,
    eyebrowText: 'Simples, Rápido e Transparente',
    title: 'Como funciona na prática',
    subtitle:
      'Escolha comprar direto em poucos cliques ou envie sua lista de cotação para receber uma proposta sob medida.',
    bgColor: '#ffffff',
    accentColor: '#9b111e',
    steps: [
      {
        id: 'step-1',
        stepNumber: '01',
        title: 'Busque ou Envie sua Lista',
        description:
          'Encontre itens por código, marca ou categoria para compra imediata, ou envie sua lista de cotação.',
        icon: 'search',
      },
      {
        id: 'step-2',
        stepNumber: '02',
        title: 'Proposta Rápida e Clara',
        description:
          'Para cotações, nossa equipe analisa e envia os valores e prazos diretamente no seu painel.',
        icon: 'file',
      },
      {
        id: 'step-3',
        stepNumber: '03',
        title: 'Aprovação e Pagamento Seguro',
        description:
          'Aprove com 1 clique e pague com segurança via Pix, Boleto Bancário ou Cartão de Crédito.',
        icon: 'shield',
      },
      {
        id: 'step-4',
        stepNumber: '04',
        title: 'Entrega Ágil com NF-e',
        description:
          'Seu pedido é separado com agilidade e enviado com Nota Fiscal (DANFE e XML) disponível no portal.',
        icon: 'truck',
      },
    ],
  },
  guidesSection: {
    isVisible: true,
    eyebrowText: 'Conteúdo Prático para Compradores',
    title: 'Guias & Dicas Técnicas',
    subtitle:
      'Conteúdos objetivos para ajudar sua empresa a escolher melhor, economizar tempo e evitar erros nos pedidos.',
    ctaLabel: 'Solicitar ajuda técnica',
    ctaHref: '/cotacoes/nova',
    items: [],
  },
  newsletter: {
    isVisible: true,
    eyebrowText: 'Alertas & Condições Especiais',
    title: 'Receba Ofertas e Novidades no seu E-mail',
    subtitle:
      'Fique por dentro de lançamentos, reposições de estoque e condições especiais para sua empresa.',
    placeholder: 'Digite seu melhor e-mail...',
    buttonLabel: 'Quero Receber',
    bgColor: '#fff1f2',
    accentColor: '#9b111e',
  },
  footer: {
    isVisible: true,
    bgColor: '#ffffff',
    brandTitle: 'INCOMTEC',
    brandDescription:
      'Soluções corporativas em tecnologia, automação e suprimentos para empresas de todos os portes, com agilidade, garantia e suporte especializado.',
    columns: [
      {
        title: 'Portal do Comprador',
        links: [
          { label: 'Entrar / Minha Conta', href: '/entrar' },
          { label: 'Cadastro de Conta', href: '/cadastro' },
          { label: 'Dados Fiscais & Endereços', href: '/perfil' },
          { label: 'Meus Pedidos & NF-e', href: '/pedidos' },
        ],
      },
      {
        title: 'Compras & Cotações',
        links: [
          { label: 'Minhas Cotações (RFQ)', href: '/cotacoes' },
          { label: 'Nova Cotação / Upload BOM', href: '/cotacoes/nova' },
          { label: 'Lista de Favoritos', href: '/favoritos' },
          { label: 'Carteira Digital', href: '/carteira' },
        ],
      },
    ],
    securityBadgeText: 'Ambiente Criptografado LGPD',
    paymentMethodsText: 'Pix · Boleto Bancário · Cartão · Pagamento Seguro',
  },
};

function mergeSectionsOrder(rawOrder?: SiteConfig['sectionsOrder']) {
  if (!Array.isArray(rawOrder) || rawOrder.length === 0) {
    return DEFAULT_SITE_CONFIG.sectionsOrder;
  }
  const existingKeys = new Set(rawOrder.map((s) => s.key));
  const missing = DEFAULT_SITE_CONFIG.sectionsOrder.filter((s) => !existingKeys.has(s.key));
  return [...rawOrder, ...missing];
}

function mergeSiteConfig(raw?: Partial<SiteConfig> | null): SiteConfig {
  if (!raw) return DEFAULT_SITE_CONFIG;

  return {
    version: raw.version ?? DEFAULT_SITE_CONFIG.version,
    updatedAt: raw.updatedAt,
    theme: {
      ...DEFAULT_SITE_CONFIG.theme,
      ...(raw.theme || {}),
    },
    topbar: {
      ...DEFAULT_SITE_CONFIG.topbar,
      ...(raw.topbar || {}),
      rightLinks: raw.topbar?.rightLinks ?? DEFAULT_SITE_CONFIG.topbar.rightLinks,
    },
    header: {
      ...DEFAULT_SITE_CONFIG.header,
      ...(raw.header || {}),
    },
    sectionsOrder: mergeSectionsOrder(raw.sectionsOrder),
    hero: {
      ...DEFAULT_SITE_CONFIG.hero,
      ...(raw.hero || {}),
      badge: {
        ...DEFAULT_SITE_CONFIG.hero.badge,
        ...(raw.hero?.badge || {}),
      },
      primaryCta: {
        ...DEFAULT_SITE_CONFIG.hero.primaryCta,
        ...(raw.hero?.primaryCta || {}),
      },
      secondaryCta: {
        ...DEFAULT_SITE_CONFIG.hero.secondaryCta,
        ...(raw.hero?.secondaryCta || {}),
      },
      metrics:
        Array.isArray(raw.hero?.metrics) && raw.hero.metrics.length > 0
          ? raw.hero.metrics
          : DEFAULT_SITE_CONFIG.hero.metrics,
      bentoCards:
        Array.isArray(raw.hero?.bentoCards) && raw.hero.bentoCards.length > 0
          ? raw.hero.bentoCards
          : DEFAULT_SITE_CONFIG.hero.bentoCards,
      offerSlides:
        Array.isArray(raw.hero?.offerSlides)
          ? raw.hero.offerSlides
          : DEFAULT_SITE_CONFIG.hero.offerSlides,
    },
    trustBar: {
      ...DEFAULT_SITE_CONFIG.trustBar,
      ...(raw.trustBar || {}),
      items:
        Array.isArray(raw.trustBar?.items) && raw.trustBar.items.length > 0
          ? raw.trustBar.items
          : DEFAULT_SITE_CONFIG.trustBar.items,
    },
    visualCategories: {
      ...DEFAULT_SITE_CONFIG.visualCategories,
      ...(raw.visualCategories || {}),
      categories:
        Array.isArray(raw.visualCategories?.categories) &&
        raw.visualCategories.categories.length > 0
          ? raw.visualCategories.categories
          : DEFAULT_SITE_CONFIG.visualCategories.categories,
    },
    featuredProducts: {
      ...DEFAULT_SITE_CONFIG.featuredProducts,
      ...(raw.featuredProducts || {}),
      items:
        Array.isArray(raw.featuredProducts?.items) &&
        raw.featuredProducts.items.length > 0
          ? raw.featuredProducts.items
          : DEFAULT_SITE_CONFIG.featuredProducts.items,
    },
    bomCtaBanner: {
      ...DEFAULT_SITE_CONFIG.bomCtaBanner,
      ...(raw.bomCtaBanner || {}),
      checklistItems:
        Array.isArray(raw.bomCtaBanner?.checklistItems)
          ? raw.bomCtaBanner.checklistItems
          : DEFAULT_SITE_CONFIG.bomCtaBanner.checklistItems,
      primaryButton: {
        ...DEFAULT_SITE_CONFIG.bomCtaBanner.primaryButton,
        ...(raw.bomCtaBanner?.primaryButton || {}),
      },
      secondaryButton: {
        ...DEFAULT_SITE_CONFIG.bomCtaBanner.secondaryButton,
        ...(raw.bomCtaBanner?.secondaryButton || {}),
      },
    },
    howItWorks: {
      ...DEFAULT_SITE_CONFIG.howItWorks!,
      ...(raw.howItWorks || {}),
      steps:
        Array.isArray(raw.howItWorks?.steps) && raw.howItWorks.steps.length > 0
          ? raw.howItWorks.steps
          : DEFAULT_SITE_CONFIG.howItWorks!.steps,
    },
    guidesSection: {
      ...DEFAULT_SITE_CONFIG.guidesSection!,
      ...(raw.guidesSection || {}),
      items: Array.isArray(raw.guidesSection?.items) ? raw.guidesSection.items : [],
    },
    partnerBrands: {
      ...DEFAULT_SITE_CONFIG.partnerBrands,
      ...(raw.partnerBrands || {}),
      brands:
        Array.isArray(raw.partnerBrands?.brands) && raw.partnerBrands.brands.length > 0
          ? raw.partnerBrands.brands
          : DEFAULT_SITE_CONFIG.partnerBrands.brands,
    },
    newsletter: {
      ...DEFAULT_SITE_CONFIG.newsletter,
      ...(raw.newsletter || {}),
    },
    footer: {
      ...DEFAULT_SITE_CONFIG.footer,
      ...(raw.footer || {}),
      columns:
        Array.isArray(raw.footer?.columns) && raw.footer.columns.length > 0
          ? raw.footer.columns
          : DEFAULT_SITE_CONFIG.footer.columns,
    },
  };
}

export async function getSiteConfig(isDraft = false): Promise<SiteConfig> {
  const docId = isDraft ? SITE_CONFIG_DOCS.DRAFT : SITE_CONFIG_DOCS.PUBLISHED;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.CMS, docId));
    if (snap.exists()) {
      return mergeSiteConfig(snap.data() as Partial<SiteConfig>);
    }
  } catch {
    // Fallback para DEFAULT_SITE_CONFIG caso Firestore não esteja configurado ou offline
  }
  return DEFAULT_SITE_CONFIG;
}

export function subscribeSiteConfig(
  isDraft: boolean,
  onChange: (config: SiteConfig) => void
): Unsubscribe {
  const docId = isDraft ? SITE_CONFIG_DOCS.DRAFT : SITE_CONFIG_DOCS.PUBLISHED;
  const ref = doc(db, COLLECTIONS.CMS, docId);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onChange(mergeSiteConfig(snap.data() as Partial<SiteConfig>));
      } else {
        onChange(DEFAULT_SITE_CONFIG);
      }
    },
    () => {
      onChange(DEFAULT_SITE_CONFIG);
    }
  );
}
