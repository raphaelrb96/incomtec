export type SectionKey =
  | 'hero'
  | 'trustBar'
  | 'visualCategories'
  | 'featuredProducts'
  | 'bomCtaBanner'
  | 'howItWorks'
  | 'guidesSection'
  | 'partnerBrands'
  | 'newsletter';

export type AdminSectionId =
  | 'theme'
  | 'topbar'
  | 'header'
  | SectionKey
  | 'footer';

export interface SectionOrderItem {
  key: SectionKey;
  label: string;
  isVisible: boolean;
}

export interface ThemeTokens {
  goldPrimary: string;
  goldHover: string;
  goldGradientFrom: string;
  goldGradientTo: string;
  surfaceDark: string;
  surfaceLight: string;
  textPrimary: string;
  textMuted: string;
  borderRadius: 'none' | 'md' | 'xl' | '2xl';
  containerMaxWidth: '6xl' | '7xl' | 'full';
}

export interface TopbarConfig {
  isVisible: boolean;
  bgColor: string;
  accentColor: string;
  announcementText: string;
  phoneText: string;
  rightLinks: Array<{ label: string; href: string }>;
}

export interface HeaderConfig {
  bgColor: string;
  isSticky: boolean;
  logoText: string;
  logoBadgeText: string;
  logoSubtitle: string;
  searchPlaceholder: string;
  showSearchBar: boolean;
  showQuoteButton: boolean;
  quoteButtonLabel: string;
  showFavoritesIcon: boolean;
  showCartIcon: boolean;
  showDepartmentBar?: boolean;
  departmentBarBgColor?: string;
  accentBorderColor?: string;
}

export interface HeroBentoCard {
  id: string;
  isVisible: boolean;
  size: 'wide' | 'square';
  tagText: string;
  tagBgColor: string;
  tagTextColor: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkLabel: string;
  linkUrl: string;
  cardBgColor: string;
}

export interface HeroOfferSlide {
  id: string;
  isVisible: boolean;
  badgeText: string;
  brand: string;
  mpn: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  originalPrice: number;
  offerPrice: number;
  ctaLabel: string;
  ctaHref: string;
}

export interface HeroConfig {
  isVisible: boolean;
  layoutVariant: 'split_bento' | 'centered' | 'full_banner';
  paddingY: 'compact' | 'normal' | 'spacious';
  backgroundType: 'radial_gold_dark' | 'solid' | 'image_with_overlay';
  backgroundImageUrl?: string;
  overlayOpacity: number;
  showGridPattern?: boolean;
  rightPanelMode?: 'auto_offers_or_departments' | 'departments_carousel' | 'offers_only' | 'hidden';
  badge: {
    isVisible: boolean;
    text: string;
    bgColor: string;
    textColor: string;
    borderColor: string;
  };
  titlePrefix: string;
  titleHighlight: string;
  titleSuffix: string;
  titleSize: '3xl' | '4xl' | '5xl';
  subtitle: string;
  primaryCta: {
    isVisible: boolean;
    label: string;
    href: string;
    bgColor: string;
    textColor: string;
  };
  secondaryCta: {
    isVisible: boolean;
    label: string;
    href: string;
    borderColor: string;
    textColor: string;
  };
  metrics: Array<{
    value: string;
    label: string;
    valueColor: string;
  }>;
  bentoCards: HeroBentoCard[];
  offerSlides?: HeroOfferSlide[];
}

export interface TrustBarItem {
  id: string;
  icon: 'qrcode' | 'file' | 'wallet' | 'truck' | 'shield';
  title: string;
  subtitle: string;
  iconBgColor: string;
  iconColor: string;
}

export interface TrustBarConfig {
  isVisible: boolean;
  bgColor: string;
  borderColor: string;
  items: TrustBarItem[];
}

export interface VisualCategoryItem {
  id: string;
  isVisible: boolean;
  title: string;
  countLabel: string;
  description: string;
  imageUrl: string;
  href: string;
  badgeBgColor: string;
  badgeTextColor: string;
}

export interface CategoriesGridConfig {
  isVisible: boolean;
  eyebrowText: string;
  title: string;
  departmentsTitle?: string;
  departmentsSubtitle?: string;
  ctaLabel: string;
  ctaHref: string;
  columnsDesktop: 2 | 3 | 4;
  showDepartmentCovers?: boolean;
  showCategoryCovers?: boolean;
  showCategorySearch?: boolean;
  initialVisibleCategories?: number;
  categories: VisualCategoryItem[];
}

export interface ShowcaseProductItem {
  sku: string;
  mpn: string;
  brand: string;
  name: string;
  imageUrl: string;
  price: number;
  tierNote: string;
  stockLabel: string;
  isVisible: boolean;
}

export interface ProductShowcaseConfig {
  isVisible: boolean;
  eyebrowText: string;
  title: string;
  showPixDiscountBadge: boolean;
  pixDiscountPercent: number;
  sourceMode: 'manual_skus' | 'featured_collection' | 'category';
  items: ShowcaseProductItem[];
}

export interface BomBannerConfig {
  isVisible: boolean;
  eyebrowText: string;
  title: string;
  subtitle: string;
  checklistItems: string[];
  gradientFrom: string;
  gradientTo: string;
  primaryButton: { label: string; href: string; bgColor: string; textColor: string };
  secondaryButton: { label: string; href: string; isVisible: boolean };
}

export interface BrandsStripConfig {
  isVisible: boolean;
  title: string;
  brands: Array<{ name: string; logoUrl?: string; href?: string }>;
}

export interface HowItWorksStep {
  id: string;
  stepNumber: string;
  title: string;
  description: string;
  icon: 'search' | 'file' | 'shield' | 'truck';
}

export interface HowItWorksConfig {
  isVisible: boolean;
  eyebrowText: string;
  title: string;
  subtitle: string;
  bgColor: string;
  accentColor: string;
  steps: HowItWorksStep[];
}

export interface GuideCardItem {
  id: string;
  slug: string;
  isVisible: boolean;
  isFeatured?: boolean;
  publishedAtMs?: number;
  category: string;
  readTime: string;
  title: string;
  summary: string;
  content: string;
  href: string;
}

export interface GuidesSectionConfig {
  isVisible: boolean;
  eyebrowText: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  items: GuideCardItem[];
}

export interface NewsletterConfig {
  isVisible: boolean;
  eyebrowText?: string;
  title: string;
  subtitle: string;
  placeholder?: string;
  buttonLabel: string;
  bgColor?: string;
  accentColor?: string;
}

export interface FooterConfig {
  isVisible: boolean;
  bgColor: string;
  brandTitle: string;
  brandDescription: string;
  columns: Array<{
    title: string;
    links: Array<{ label: string; href: string }>;
  }>;
  securityBadgeText: string;
  paymentMethodsText: string;
}

export interface SiteConfig {
  version: number;
  updatedAt?: string;
  theme: ThemeTokens;
  topbar: TopbarConfig;
  header: HeaderConfig;
  sectionsOrder: SectionOrderItem[];
  hero: HeroConfig;
  trustBar: TrustBarConfig;
  visualCategories: CategoriesGridConfig;
  featuredProducts: ProductShowcaseConfig;
  bomCtaBanner: BomBannerConfig;
  howItWorks: HowItWorksConfig;
  guidesSection: GuidesSectionConfig;
  partnerBrands: BrandsStripConfig;
  newsletter: NewsletterConfig;
  footer: FooterConfig;
}

export const ADMIN_SECTION_LABELS: Record<AdminSectionId, string> = {
  theme: 'Tema & Paleta Global',
  topbar: 'Barra Superior (Topbar)',
  header: 'Cabeçalho (Header)',
  hero: 'Hero Dourada & Bento Showcase',
  trustBar: 'Faixa de Pagamentos & Benefícios',
  visualCategories: 'Categorias Industriais Visuais',
  featuredProducts: 'Vitrine de Produtos em Destaque',
  bomCtaBanner: 'Banner CTA Cotação / BOM',
  howItWorks: 'Como Funciona (4 Passos)',
  guidesSection: 'Guias & Dicas Técnicas',
  partnerBrands: 'Marcas Parceiras',
  newsletter: 'Newsletter B2B / PF',
  footer: 'Rodapé (Footer)',
};

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  version: 1,
  theme: {
    goldPrimary: '#f59e0b',
    goldHover: '#d97706',
    goldGradientFrom: '#fbbf24',
    goldGradientTo: '#f59e0b',
    surfaceDark: '#09090b',
    surfaceLight: '#f8fafc',
    textPrimary: '#0f172a',
    textMuted: '#64748b',
    borderRadius: '2xl',
    containerMaxWidth: '7xl',
  },
  topbar: {
    isVisible: true,
    bgColor: '#121215',
    accentColor: '#fbbf24',
    announcementText: '+100 mil produtos em tecnologia, automação e suprimentos',
    phoneText: 'Atendimento Corporativo e Vendas: 0800 591 0000',
    rightLinks: [
      { label: 'Upload de Planilha / BOM', href: '/cotacoes/nova' },
      { label: 'Carteira & Pagamento Seguro', href: '/carteira' },
    ],
  },
  header: {
    bgColor: '#0c0c0f',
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
  },
  sectionsOrder: [
    { key: 'hero', label: 'Hero Dourada & Bento Showcase', isVisible: true },
    { key: 'trustBar', label: 'Faixa de Pagamentos & Benefícios', isVisible: true },
    { key: 'visualCategories', label: 'Categorias Industriais Visuais', isVisible: true },
    { key: 'featuredProducts', label: 'Vitrine de Produtos em Destaque', isVisible: true },
    { key: 'bomCtaBanner', label: 'Banner CTA Cotação / BOM', isVisible: true },
    { key: 'howItWorks', label: 'Como Funciona (4 Passos)', isVisible: true },
    { key: 'guidesSection', label: 'Guias & Dicas Técnicas', isVisible: true },
    { key: 'partnerBrands', label: 'Marcas Parceiras', isVisible: true },
    { key: 'newsletter', label: 'Newsletter B2B / PF', isVisible: true },
  ],
  hero: {
    isVisible: true,
    layoutVariant: 'split_bento',
    paddingY: 'normal',
    backgroundType: 'radial_gold_dark',
    backgroundImageUrl: '',
    overlayOpacity: 85,
    badge: {
      isVisible: true,
      text: 'E-commerce Industrial PF & PJ · Pronta Entrega em Todo o Brasil',
      bgColor: 'rgba(245, 158, 11, 0.12)',
      textColor: '#fcd34d',
      borderColor: 'rgba(245, 158, 11, 0.35)',
    },
    titlePrefix: 'Tudo o que sua empresa precisa em',
    titleHighlight: 'tecnologia e suprimentos',
    titleSuffix: 'com agilidade, garantia e suporte.',
    titleSize: '5xl',
    subtitle:
      'Soluções Corporativas para Modernizar e automatizar sua Empresa. Compre em poucos cliques ou envie sua cotação para receber uma proposta comercial rápida.',
    primaryCta: {
      isVisible: true,
      label: 'Explorar Produtos',
      href: '#vitrine',
      bgColor: '#f59e0b',
      textColor: '#09090b',
    },
    secondaryCta: {
      isVisible: true,
      label: 'Cotar Lista / BOM',
      href: '/cotacoes/nova',
      borderColor: 'rgba(255, 255, 255, 0.25)',
      textColor: '#ffffff',
    },
    metrics: [
      { value: '+1.200', label: 'Itens em estoque', valueColor: '#ffffff' },
      { value: '+40', label: 'Marcas globais', valueColor: '#ffffff' },
      { value: '100%', label: 'Pagamento Seguro', valueColor: '#fbbf24' },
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
        imageUrl: '/images/catalog/siemens-plc.jpg',
        linkLabel: 'Ver oferta',
        linkUrl: '#vitrine',
        cardBgColor: '#ffffff',
      },
      {
        id: 'bento-3',
        isVisible: true,
        size: 'square',
        tagText: 'Ferramentas',
        tagBgColor: '#f1f5f9',
        tagTextColor: '#334155',
        title: 'Linha M18 Heavy-Duty',
        subtitle: 'Parafusadeiras Milwaukee',
        imageUrl: '/images/catalog/milwaukee-drill.jpg',
        linkLabel: 'Ver oferta',
        linkUrl: '#vitrine',
        cardBgColor: '#ffffff',
      },
    ],
    offerSlides: [
      {
        id: 'offer-1',
        isVisible: true,
        badgeText: 'OFERTA DO DIA · PRONTA ENTREGA',
        brand: 'SIEMENS',
        mpn: '6ES7214-1AG40-0XB0',
        title: 'CLP Siemens SIMATIC S7-1200 CPU 1214C DC/DC/DC',
        subtitle: '14 Entradas Digitais, 10 Saídas Digitais, 2 AI integradas, PROFINET',
        imageUrl: '/images/catalog/siemens-plc.jpg',
        originalPrice: 3490,
        offerPrice: 2890,
        ctaLabel: 'Comprar Agora',
        ctaHref: '#vitrine',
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
        title: 'Pix com Desconto Imediato',
        subtitle: 'Aprovação instantânea e envio no mesmo dia',
        iconBgColor: '#fef3c7',
        iconColor: '#b45309',
      },
      {
        id: 'tb-2',
        icon: 'file',
        title: 'Faturado para CNPJ (B2B)',
        subtitle: 'Boleto até 56/60 dias mediante análise',
        iconBgColor: '#f1f5f9',
        iconColor: '#0f172a',
      },
      {
        id: 'tb-3',
        icon: 'wallet',
        title: 'Carteira Digital & Cartão',
        subtitle: 'Parcele em até 12x ou use saldo em carteira',
        iconBgColor: '#f1f5f9',
        iconColor: '#0f172a',
      },
      {
        id: 'tb-4',
        icon: 'truck',
        title: 'Logística Nacional Expressa',
        subtitle: 'Despacho direto com rastreamento e NF-e',
        iconBgColor: '#f1f5f9',
        iconColor: '#0f172a',
      },
    ],
  },
  visualCategories: {
    isVisible: true,
    eyebrowText: 'Catálogo Técnico',
    title: 'Explore por Linha Industrial',
    ctaLabel: 'Solicitar Cotação Sob Medida',
    ctaHref: '/cotacoes/nova',
    columnsDesktop: 4,
    categories: [
      {
        id: 'cat-1',
        isVisible: true,
        title: 'Automação Industrial',
        countLabel: 'CLPs, IHMs & Fontes',
        description: 'Controladores Siemens, fontes DIN Weidmüller e módulos I/O.',
        imageUrl: '/images/catalog/siemens-plc.jpg',
        href: '#vitrine',
        badgeBgColor: '#fef3c7',
        badgeTextColor: '#b45309',
      },
      {
        id: 'cat-2',
        isVisible: true,
        title: 'Sensores & Redes',
        countLabel: 'Detecção & Conectividade',
        description: 'Sensores indutivos Omron M12 e switches Ethernet industriais.',
        imageUrl: '/images/catalog/omron-sensor.jpg',
        href: '#vitrine',
        badgeBgColor: '#fef3c7',
        badgeTextColor: '#b45309',
      },
      {
        id: 'cat-3',
        isVisible: true,
        title: 'Impressão & Rastreio',
        countLabel: 'Etiquetas & Código de Barras',
        description: 'Impressoras térmicas Zebra ZT231 e leitores industriais.',
        imageUrl: '/images/catalog/zebra-printer.jpg',
        href: '#vitrine',
        badgeBgColor: '#fef3c7',
        badgeTextColor: '#b45309',
      },
      {
        id: 'cat-4',
        isVisible: true,
        title: 'Ferramentas Profissionais',
        countLabel: 'Manutenção & Montagem',
        description: 'Parafusadeiras Milwaukee, Bosch Heavy Duty e alicates.',
        imageUrl: '/images/catalog/milwaukee-drill.jpg',
        href: '#vitrine',
        badgeBgColor: '#fef3c7',
        badgeTextColor: '#b45309',
      },
    ],
  },
  featuredProducts: {
    isVisible: true,
    eyebrowText: 'Pronta Entrega',
    title: 'Destaques do Catálogo INCOMTEC',
    showPixDiscountBadge: true,
    pixDiscountPercent: 5,
    sourceMode: 'manual_skus',
    items: [
      {
        sku: 'INC-SIE-1214',
        mpn: '6ES7214-1AG40-0XB0',
        brand: 'SIEMENS',
        name: 'CLP SIMATIC S7-1200 CPU 1214C DC/DC/DC PROFINET',
        imageUrl: '/images/catalog/siemens-plc.jpg',
        price: 2890,
        tierNote: 'Desconto progressivo a partir de 3 un.',
        stockLabel: '18 un. em estoque',
        isVisible: true,
      },
      {
        sku: 'INC-OMR-E2EM12',
        mpn: 'E2E-X5ME1-M1',
        brand: 'OMRON',
        name: 'Sensor Indutivo M12 5mm NPN 12-24VDC Conector M12',
        imageUrl: '/images/catalog/omron-sensor.jpg',
        price: 245,
        tierNote: 'Desconto progressivo a partir de 10 un.',
        stockLabel: '64 un. em estoque',
        isVisible: true,
      },
      {
        sku: 'INC-ZEB-ZT231',
        mpn: 'ZT23142-T01000FZ',
        brand: 'ZEBRA',
        name: 'Impressora Térmica Industrial Zebra ZT231 203dpi Ethernet',
        imageUrl: '/images/catalog/zebra-printer.jpg',
        price: 4650,
        tierNote: 'Pagamento Seguro via Pix ou Cartão',
        stockLabel: '7 un. em estoque',
        isVisible: true,
      },
      {
        sku: 'INC-MIL-M18FPD3',
        mpn: 'M18-FPD3-502X',
        brand: 'MILWAUKEE',
        name: 'Furadeira/Parafusadeira Impacto M18 FUEL Brushless + 2 Baterias 5.0Ah',
        imageUrl: '/images/catalog/milwaukee-drill.jpg',
        price: 3180,
        tierNote: 'Frete grátis para todo o Brasil',
        stockLabel: '12 un. em estoque',
        isVisible: true,
      },
    ],
  },
  bomCtaBanner: {
    isVisible: true,
    eyebrowText: 'Atendimento Corporativo & Engenharia',
    title: 'Precisa cotar uma lista de materiais (BOM) ou volume para sua empresa?',
    subtitle:
      'Envie sua planilha (.xlsx, .csv) ou liste os Part Numbers. Nossa equipe responde com proposta personalizada, prazos claros e atendimento dedicado para indústrias e empresas.',
    checklistItems: [
      'Proposta formal em PDF com condições sob medida',
      'Aprovação online em 1 clique',
      'Atendimento técnico especializado por Part Number',
    ],
    gradientFrom: '#18181b',
    gradientTo: '#09090b',
    primaryButton: {
      label: 'Enviar Planilha / Cotar Agora',
      href: '/cotacoes/nova',
      bgColor: '#f59e0b',
      textColor: '#09090b',
    },
    secondaryButton: {
      label: 'Acessar Carteira Digital',
      href: '/carteira',
      isVisible: true,
    },
  },
  howItWorks: {
    isVisible: true,
    eyebrowText: 'PROCESSO SIMPLIFICADO',
    title: 'Como Funciona a Compra & Cotação B2B',
    subtitle:
      'Do levantamento da lista de materiais ao recebimento no seu parque fabril em 4 etapas ágeis.',
    bgColor: '#09090b',
    accentColor: '#f59e0b',
    steps: [
      {
        id: 'step-1',
        stepNumber: '01',
        title: 'Busque por Part Number',
        description: 'Encontre componentes exatos por código MPN, fabricante ou especificação técnica.',
        icon: 'search',
      },
      {
        id: 'step-2',
        stepNumber: '02',
        title: 'Compre ou Envie sua BOM',
        description: 'Feche o pedido direto ou anexe sua planilha para cotação corporativa rápida.',
        icon: 'file',
      },
      {
        id: 'step-3',
        stepNumber: '03',
        title: 'Garantia & Procedência',
        description: 'Produtos originais homologados com nota fiscal, certificado e suporte técnico.',
        icon: 'shield',
      },
      {
        id: 'step-4',
        stepNumber: '04',
        title: 'Entrega em Todo Brasil',
        description: 'Despacho ágil com rastreamento completo direto para sua planta ou escritório.',
        icon: 'truck',
      },
    ],
  },
  guidesSection: {
    isVisible: true,
    eyebrowText: 'CONTEÚDO TÉCNICO',
    title: 'Guias & Dicas Técnicas de Engenharia',
    subtitle:
      'Boas práticas de especificação, substituição de componentes e automação industrial.',
    ctaLabel: 'Ver Catálogo Completo',
    ctaHref: '/categorias',
    items: [
      {
        id: 'guide-1',
        slug: 'como-especificar-sensores-indutivos-pnp-vs-npn',
        isVisible: true,
        isFeatured: true,
        publishedAtMs: 1733400000000,
        category: 'Sensores',
        readTime: '4 min',
        title: 'Como especificar Sensores Indutivos PNP vs NPN',
        summary: 'Entenda a compatibilidade com entradas digitais de CLPs e evite erros de ligação.',
        content:
          'Ao especificar sensores indutivos para painéis de automação industrial, a escolha entre saída PNP (fonte) e NPN (dreno) depende diretamente da arquitetura do cartão de entrada digital do CLP.\n\n1. Verifique se o comum das entradas digitais do CLP está ligado ao 0VDC (padrão PNP) ou ao +24VDC (padrão NPN).\n2. Confira a distância sensora nominal (Sn) e se a montagem é faceada (flush) ou não-faceada.\n3. Valide o grau de proteção IP67/IP68 para ambientes com fluido de corte ou poeira.',
        href: '/guias/como-especificar-sensores-indutivos-pnp-vs-npn',
      },
      {
        id: 'guide-2',
        slug: 'checklist-adequacao-paineis-nr-12',
        isVisible: true,
        isFeatured: true,
        publishedAtMs: 1733300000000,
        category: 'Segurança NR-12',
        readTime: '6 min',
        title: 'Checklist para adequação de painéis à NR-12',
        summary: 'Critérios essenciais para escolha de relés de segurança, cortinas de luz e botões.',
        content:
          'A adequação de máquinas e painéis elétricos à norma NR-12 exige componentes certificados e redundância de canal.\n\n1. Utilize botões de emergência com trava mecânica e contatos normalmente fechados (NF) de ruptura positiva.\n2. Integre relés ou CLPs de segurança para monitoramento de duplo canal e reset manual supervisionado.\n3. Dimensione cortinas de luz conforme a resolução (dedo/mão/corpo) e distância mínima de parada.',
        href: '/guias/checklist-adequacao-paineis-nr-12',
      },
      {
        id: 'guide-3',
        slug: 'como-acelerar-cotacoes-enviando-lista-bom',
        isVisible: true,
        isFeatured: true,
        publishedAtMs: 1733200000000,
        category: 'Compras B2B',
        readTime: '3 min',
        title: 'Como acelerar cotações enviando sua lista BOM',
        summary: 'Padronize Part Numbers e quantidades para receber propostas comerciais em minutos.',
        content:
          'Enviar uma lista de materiais (BOM) bem estruturada reduz drasticamente o prazo de resposta comercial.\n\n1. Informe sempre o Part Number completo do fabricante (MPN), incluindo sufixos de tensão e encapsulamento.\n2. Indique a quantidade exata e se há flexibilidade para equivalentes homologados.\n3. Anexe sua planilha diretamente pela página Nova Cotação (/cotacoes/nova).',
        href: '/guias/como-acelerar-cotacoes-enviando-lista-bom',
      },
      {
        id: 'guide-4',
        slug: 'dimensionamento-fontes-24vdc-e-disjuntores',
        isVisible: true,
        isFeatured: true,
        publishedAtMs: 1733100000000,
        category: 'Acionamentos',
        readTime: '5 min',
        title: 'Dimensionamento de Fontes 24VDC e Disjuntores',
        summary: 'Calcule folga de corrente, proteção contra surtos e seletividade no painel.',
        content:
          'O dimensionamento correto da alimentação 24VDC evita quedas de tensão em CLPs, válvulas solenoides e sensores.\n\n1. Some o consumo nominal de todas as cargas e aplique uma margem de segurança de 25% a 30%.\n2. Utilize disjuntores eletrônicos ou fusíveis seletivos por ramo para isolar curtos sem derrubar o barramento principal.\n3. Considere fontes redundantes com diodo ORing para processos contínuos críticos.',
        href: '/guias/dimensionamento-fontes-24vdc-e-disjuntores',
      },
    ],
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
  newsletter: {
    isVisible: true,
    eyebrowText: 'OFERTAS & LANÇAMENTOS',
    title: 'Receba Ofertas e Novidades no seu E-mail',
    subtitle: 'Lançamentos de CLPs, sensores e condições exclusivas para CNPJ e PF.',
    placeholder: 'Digite seu melhor e-mail corporativo...',
    buttonLabel: 'Quero Receber',
    bgColor: '#09090b',
    accentColor: '#f59e0b',
  },
  footer: {
    isVisible: true,
    bgColor: '#09090b',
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
