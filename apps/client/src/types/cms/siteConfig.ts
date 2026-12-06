export type SectionKey =
  | 'hero'
  | 'trustBar'
  | 'visualCategories'
  | 'howItWorks'
  | 'featuredProducts'
  | 'bomCtaBanner'
  | 'guidesSection'
  | 'partnerBrands'
  | 'newsletter';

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
  slug?: string;
  isVisible: boolean;
  isFeatured?: boolean;
  publishedAtMs?: number;
  category: string;
  readTime: string;
  title: string;
  summary: string;
  content?: string;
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
  howItWorks?: HowItWorksConfig;
  guidesSection?: GuidesSectionConfig;
  partnerBrands: BrandsStripConfig;
  newsletter: NewsletterConfig;
  footer: FooterConfig;
}
