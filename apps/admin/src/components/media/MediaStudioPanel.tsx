'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Film,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  Search,
  Upload,
  Wand2,
  Sparkles,
  X,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { queryDocs } from '@/lib/firestore/db';
import {
  fetchAiIntegrationsConfig,
  resolveDefaultAiModel,
  type ProviderIntegrationConfig,
} from '@/lib/ai-telemetry/modelResolver';
import type { AiModelPricing } from '@/types/ai';
import {
  formatBytes,
  MediaAsset,
  MediaVisibility,
} from '@/types/media';
import {
  subscribeMediaAssets,
  uploadMediaAsset,
} from '@/lib/firestore/mediaService';
import { useAuth } from '@/contexts/AuthContext';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { ImageFullscreenModal } from '@/components/media/ImageFullscreenModal';
import { cn } from '@/lib/utils';

export type StudioMode = 'upload' | 'ai';
type AiMediaKind = 'image' | 'video';
type AiProvider = 'gemini' | 'openai';

interface AiPromptTemplate {
  id: string;
  label: string;
  description: string;
  aspectRatio: string;
  prompt: string;
}

interface AiModelOption {
  value: string;
  label: string;
  description: string;
  badge?: string;
  badgeClassName?: string;
}

function getModelCostTier(pricing?: {
  outputPer1MUsd?: number;
  imagePerUnitUsd?: number;
  videoPerSecondUsd?: number;
}): { label: 'Custo Baixo' | 'Custo Médio' | 'Custo Alto'; className: string } {
  const out = pricing?.outputPer1MUsd ?? 0;
  const img = pricing?.imagePerUnitUsd ?? 0;
  const vid = pricing?.videoPerSecondUsd ?? 0;

  if (vid > 0 || out >= 100 || img >= 0.1) {
    return {
      label: 'Custo Alto',
      className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    };
  }
  if (out >= 50 || img >= 0.04) {
    return {
      label: 'Custo Médio',
      className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    };
  }
  return {
    label: 'Custo Baixo',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  };
}

const IMAGE_PROMPT_TEMPLATES: AiPromptTemplate[] = [
  {
    id: 'produto_fundo_branco',
    label: 'Produto Fundo Branco',
    description: 'Foto de estúdio comercial B2B isolada em fundo #FFFFFF',
    aspectRatio: '1:1',
    prompt:
      'Fotografia de estúdio comercial e-commerce ultra limpa. Elemento principal: [NOME DO PRODUTO / COMPONENTE INDUSTRIAL] perfeitamente centralizado em primeiro plano com texturas metálicas e poliméricas nítidas. Elementos secundários: conectores, terminais ou acessórios originais discretamente acoplados ou posicionados ao lado sem competir com o foco. Ambiente: fundo branco sólido contínuo (#FFFFFF) com iluminação difusa de softbox profissional e sombra natural sutil na base, resolução 8k, fotorrealista, sem texto, sem rótulos, sem marcas d’água.',
  },
  {
    id: 'produto_imersivo',
    label: 'Produto Imersivo',
    description: 'Elemento principal + secundários + bancada/ambiente contextualizado',
    aspectRatio: '1:1',
    prompt:
      'Fotografia imersiva e fotorrealista de estúdio B2B. Elemento principal: [NOME DO PRODUTO / COMPONENTE INDUSTRIAL] em destaque nítido no primeiro plano. Elementos secundários: cabos blindados, bornes de conexão, ferramentas de precisão e módulos complementares contextualizados à aplicação em segundo plano com leve desfoque. Ambiente: bancada de engenharia em ardósia grafite fosca integrada a um painel técnico industrial iluminado por luz de recorte âmbar quente e iluminação arquitetônica ciano sutil, profundidade de campo realista, 8k, sem texto, sem logotipos, sem marcas d’água.',
  },
  {
    id: 'capa_minimalista',
    label: 'Capa Minimalista',
    description: 'Capa 16:9 com foco principal, apoio secundário e espaço negativo',
    aspectRatio: '16:9',
    prompt:
      'Cena de estúdio fotorrealista contínua em 16:9. Elemento principal: conjunto selecionado de [ELEMENTOS DO DEPARTAMENTO] posicionado estrategicamente à direita com foco nítido. Elementos secundários: instrumentos de medição, conectores e trilhos DIN coerentes com o setor dispostos de forma minimalista ao fundo. Ambiente: bancada de engenharia eletrônica/industrial em ardósia grafite fosca com amplo espaço negativo escuro à esquerda para composição, iluminação arquitetônica em âmbar quente e ciano frio, 8k, sem texto, sem logotipos, sem marcas d’água, sem linhas de grade.',
  },
  {
    id: 'capa_mosaico',
    label: 'Capa Mosaico',
    description: 'Capa 16:9 rica em elementos principais, secundários e ambiente',
    aspectRatio: '16:9',
    prompt:
      'Cena de estúdio fotorrealista contínua em 16:9. Elementos principais: variedade representativa de [ELEMENTOS DO DEPARTAMENTO] em destaque central. Elementos secundários: cabeamentos estruturados, módulos auxiliares, parafusos de fixação e ferramentas técnicas integrados naturalmente na composição. Ambiente: bancada técnica industrial moderna em ardósia grafite fosca com iluminação dramática em âmbar quente e ciano frio e profundidade de campo cinematográfica, 8k, sem texto, sem rótulos, sem marcas d’água, sem linhas de grade.',
  },
  {
    id: 'icone_minimalista',
    label: 'Ícone Minimalista',
    description: 'Ícone vetorial limpo para categorias e navegação',
    aspectRatio: '1:1',
    prompt:
      'Ícone emblema vetorial plano e minimalista ultra limpo. Elemento principal: símbolo geométrico representando [TEMA / CATEGORIA INDUSTRIAL] centralizado. Elementos secundários: linhas sutis de circuito ou engrenagem integradas à silhueta sem poluição visual. Ambiente: fundo sólido em grafite escuro fosco com acabamentos em prata metálica e detalhes em dourado âmbar quente, bordas nítidas e simetria equilibrada, sem texto, sem letras, sem números, sem marcas d’água.',
  },
  {
    id: 'ilustracao_3d',
    label: 'Ilustração 3D',
    description: 'Render 3D com elemento principal, secundários e cenário técnico',
    aspectRatio: '1:1',
    prompt:
      'Renderização 3D CGI de estúdio de alta definição. Elemento principal: [COMPONENTE / SISTEMA INDUSTRIAL] em perspectiva isométrica de três quartos com materiais fisicamente realistas (alumínio escovado, polímeros industriais, cobre e contatos dourados). Elementos secundários: base de montagem, conectores e componentes periféricos compatíveis ao redor. Ambiente: palco escuro minimalista em grafite fosco com iluminação global suave e brilho de recorte em âmbar quente, qualidade Octane Render 8k, sem texto, sem marcas d’água.',
  },
  {
    id: 'desenho_2d',
    label: 'Desenho 2D',
    description: 'Desenho técnico CAD / ilustração vetorial 2D contextualizada',
    aspectRatio: '1:1',
    prompt:
      'Ilustração técnica esquemática CAD em 2D de alta precisão. Elemento principal: vista ortográfica detalhada de [COMPONENTE / EQUIPAMENTO INDUSTRIAL] com linhas de corte estrutural. Elementos secundários: cotas geométricas abstratas, linhas de eixo e conexões auxiliares ao redor do componente. Ambiente: prancheta técnica em ardósia escuro fosco com traços vetoriais nítidos em branco e acentos em âmbar quente e ciano, sem textos ilegíveis, sem marcas d’água.',
  },
];

const VIDEO_PROMPT_TEMPLATES: AiPromptTemplate[] = [
  {
    id: 'video_produto_estudio',
    label: 'Produto 360° em Estúdio',
    description: 'Movimento orbital suave destacando detalhes do componente',
    aspectRatio: '16:9',
    prompt:
      'Plano contínuo cinematográfico de câmera em movimento orbital suave ao redor de [NOME DO PRODUTO / COMPONENTE INDUSTRIAL] apoiado em bancada de ardósia grafite fosca, iluminação de estúdio com recorte em âmbar quente e reflexos metálicos realistas, foco nítido e profundidade de campo elegante, estética comercial B2B de alta tecnologia, sem texto na tela, sem marcas d’água.',
  },
  {
    id: 'video_tour_departamento',
    label: 'Tour Imersivo Industrial',
    description: 'Travelling de bancada técnica para banners e departamentos',
    aspectRatio: '16:9',
    prompt:
      'Travelling suave e contínuo de câmera macro sobrevoando uma bancada de engenharia industrial organizada com [ELEMENTOS DO DEPARTAMENTO], luzes LED de status piscando sutilmente, iluminação arquitetônica em grafite, âmbar quente e ciano frio, movimento fluido de cinema, 8k fotorrealista, sem texto, sem logotipos, sem cortes bruscos.',
  },
  {
    id: 'video_animacao_3d',
    label: 'Animação 3D Explodida',
    description: 'Vista isométrica 3D mostrando montagem e encaixe técnico',
    aspectRatio: '16:9',
    prompt:
      'Animação 3D CGI de alta precisão mostrando [COMPONENTE / SISTEMA INDUSTRIAL] em vista isométrica de estúdio com montagem suave de peças internas metálicas e conectores banhados a ouro, fundo grafite escuro elegante com iluminação global realista e brilho âmbar sutil, estilo engenharia industrial premium, sem texto.',
  },
  {
    id: 'video_linha_producao',
    label: 'Linha de Automação em Operação',
    description: 'Sensores, braços robóticos e esteira industrial em movimento',
    aspectRatio: '16:9',
    prompt:
      'Cena industrial fotorrealista de uma linha de automação moderna em funcionamento com sensores fotoelétricos, atuadores precisos e controladores CLPs coordenando [APLICAÇÃO INDUSTRIAL], câmera estável em movimento lento lateral, iluminação dramática de fábrica limpa com tons escuros e destaque âmbar, som ambiente industrial sutil, sem texto.',
  },
  {
    id: 'video_vertical_reels',
    label: 'Showcase Vertical B2B',
    description: 'Clipe 9:16 dinâmico para apresentação rápida de produto',
    aspectRatio: '9:16',
    prompt:
      'Clipe vertical cinematográfico em close-up dinâmico revelando [NOME DO PRODUTO / EQUIPAMENTO] com iluminação de estúdio em grafite escuro e luz de contorno dourado âmbar, movimento lento ascendente de câmera destacando acabamentos industriais robustos, foco nítido e estética moderna de demonstração B2B, sem texto.',
  },
];

const AI_MODELS: Record<AiMediaKind, Record<AiProvider, AiModelOption[]>> = {
  image: {
    gemini: [
      {
        value: 'gemini-nano-banana-3',
        label: 'Nano Banana 3',
        description: 'gemini-nano-banana-3 (Transparência alfa, camadas, até 8K)',
      },
      {
        value: 'gemini-nano-banana-2.1',
        label: 'Nano Banana 2.1',
        description: 'gemini-nano-banana-2.1 (Padrão alta eficiência)',
      },
      {
        value: 'gemini-3.1-flash-lite-image',
        label: 'Nano Banana 2 Lite',
        description: 'gemini-3.1-flash-lite-image (Mais rápido e econômico)',
      },
      {
        value: 'gemini-3.1-flash-image',
        label: 'Nano Banana 2',
        description: 'gemini-3.1-flash-image (Geração anterior 4K)',
      },
      {
        value: 'gemini-3-pro-image',
        label: 'Nano Banana Pro',
        description: 'gemini-3-pro-image (Qualidade máxima + Thinking)',
      },
      {
        value: 'gemini-2.5-flash-image',
        label: 'Nano Banana (Legado)',
        description: 'gemini-2.5-flash-image (Legado)',
      },
    ],
    openai: [
      {
        value: 'gpt-image-2.6-sunburst',
        label: 'GPT Image 2.6 Sunburst',
        description: 'gpt-image-2.6-sunburst (Alta precisão)',
      },
      {
        value: 'gpt-image-2.6-flare',
        label: 'GPT Image 2.6 Flare',
        description: 'gpt-image-2.6-flare (Iteração rápida)',
      },
    ],
  },
  video: {
    gemini: [
      {
        value: 'gemini-omni-1.2-flash',
        label: 'Gemini Omni 1.2 Flash',
        description: 'gemini-omni-1.2-flash (3s–15s com áudio nativo)',
      },
    ],
    openai: [],
  },
};

export interface MediaAiContext {
  entityType: 'brand' | 'department' | 'category' | 'product';
  entityName: string;
  secondaryName?: string;
}

const CONTEXT_LABELS: Record<MediaAiContext['entityType'], string> = {
  brand: 'Marca',
  department: 'Departamento',
  category: 'Categoria',
  product: 'Produto',
};

const DEFAULT_TEMPLATE_BY_CONTEXT: Record<MediaAiContext['entityType'], string> = {
  department: 'capa_minimalista',
  category: 'capa_mosaico',
  brand: 'icone_minimalista',
  product: 'produto_fundo_branco',
};

export function applyAiContextToPrompt(rawPrompt: string, ctx?: MediaAiContext): string {
  if (!ctx || !ctx.entityName.trim()) return rawPrompt;
  const cleanName = ctx.entityName.trim();
  const secondary = ctx.secondaryName?.trim();

  let replacement = cleanName;
  if (ctx.entityType === 'brand') {
    replacement = `logomarca e identidade industrial da marca ${cleanName}`;
  } else if (ctx.entityType === 'department') {
    replacement = `componentes e equipamentos de ${cleanName}`;
  } else if (ctx.entityType === 'category') {
    replacement = `componentes industriais de ${cleanName}${secondary ? ` (${secondary})` : ''}`;
  } else if (ctx.entityType === 'product') {
    replacement = `${cleanName}${secondary ? ` (${secondary})` : ''}`;
  }

  return rawPrompt.replace(/\[[^\]]+\]/g, replacement);
}

function buildDefaultMediaName(ctx?: MediaAiContext, folderName?: string): string {
  if (ctx?.entityName?.trim()) {
    const label = CONTEXT_LABELS[ctx.entityType] || 'Mídia';
    const base = `${label} - ${ctx.entityName.trim()}`;
    return ctx.secondaryName?.trim() ? `${base} (${ctx.secondaryName.trim()})` : base;
  }
  if (folderName && folderName.trim() && folderName.trim() !== 'geral') {
    return `Mídia - ${folderName.trim()}`;
  }
  return '';
}

interface MediaStudioPanelProps {
  mode: StudioMode;
  defaultFolder?: string;
  allowFolderEdit?: boolean;
  allowMultipleUpload?: boolean;
  submitAiLabel?: string;
  libraryAssets?: MediaAsset[];
  aiContext?: MediaAiContext;
  onCollapse?: () => void;
  onSuccess: (uploadedAssets: MediaAsset[]) => void;
}

export function MediaStudioPanel({
  mode,
  defaultFolder = 'geral',
  allowFolderEdit = false,
  allowMultipleUpload = false,
  submitAiLabel = 'Salvar na Biblioteca e Usar',
  libraryAssets,
  aiContext,
  onCollapse,
  onSuccess,
}: MediaStudioPanelProps) {
  const { firebaseUser, profile } = useAuth();
  const isSuperAdmin = profile?.role === 'super_admin';

  // Upload Manual
  const [customName, setCustomName] = useState('');
  const [folder, setFolder] = useState(defaultFolder);
  const [uploadVisibility, setUploadVisibility] = useState<MediaVisibility>('public');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estúdio IA
  const [aiMediaKind, setAiMediaKind] = useState<AiMediaKind>('image');
  const [aiProvider, setAiProvider] = useState<AiProvider>('gemini');
  const [aiModel, setAiModel] = useState('gemini-nano-banana-2.1');
  const [aiTemplateId, setAiTemplateId] = useState('');
  const [aiAspectRatio, setAiAspectRatio] = useState('1:1');
  const [aiImageQuality, setAiImageQuality] = useState<'512' | '1K' | '2K' | '4K'>('1K');
  const [aiImageStyle, setAiImageStyle] = useState('realista');
  const [aiImageColor, setAiImageColor] = useState('colorido');
  const [aiImageEnvironment, setAiImageEnvironment] = useState('imersivo');
  const [aiImageElements, setAiImageElements] = useState('poucos');
  const [aiPrompt, setAiPrompt] = useState('');

  useEffect(() => {
    const suggestedName = buildDefaultMediaName(aiContext, defaultFolder);
    if (suggestedName) {
      setAiAssetName((prev) => (prev.trim() ? prev : suggestedName));
      setCustomName((prev) => (prev.trim() ? prev : suggestedName));
    }
  }, [aiContext, defaultFolder]);

  useEffect(() => {
    if (mode !== 'ai' || !aiContext?.entityName?.trim()) return;
    if (aiPrompt.trim() || aiTemplateId) return;
    const defaultId = DEFAULT_TEMPLATE_BY_CONTEXT[aiContext.entityType];
    const tpl = IMAGE_PROMPT_TEMPLATES.find((t) => t.id === defaultId);
    if (tpl) {
      setAiTemplateId(tpl.id);
      setAiAspectRatio(tpl.aspectRatio);
      setAiPrompt(applyAiContextToPrompt(tpl.prompt, aiContext));
    }
  }, [mode, aiContext, aiPrompt, aiTemplateId]);
  const [aiAssetName, setAiAssetName] = useState('');
  const [aiVisibility, setAiVisibility] = useState<MediaVisibility>('public');
  const [refSourceType, setRefSourceType] = useState<'library' | 'external' | 'local'>('library');
  const [refLibraryAssetId, setRefLibraryAssetId] = useState('');
  const [refImageUrl, setRefImageUrl] = useState('');
  const [refImageLabel, setRefImageLabel] = useState('');
  const [refPickerOpen, setRefPickerOpen] = useState(false);
  const [refSearch, setRefSearch] = useState('');
  const [fetchedLibraryImages, setFetchedLibraryImages] = useState<MediaAsset[]>([]);
  const refLocalInputRef = useRef<HTMLInputElement>(null);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiSaving, setAiSaving] = useState(false);
  const [aiPreview, setAiPreview] = useState<{
    mediaKind: AiMediaKind;
    base64: string;
    mimeType: string;
  } | null>(null);
  const [aiPreviewFullscreen, setAiPreviewFullscreen] = useState(false);
  const [aiCreds, setAiCreds] = useState<{ geminiApiKey?: string; openaiApiKey?: string }>({});
  const [aiIntegrations, setAiIntegrations] = useState<
    Record<string, ProviderIntegrationConfig>
  >({});
  const [firestoreCatalog, setFirestoreCatalog] = useState<AiModelPricing[]>([]);

  useEffect(() => {
    setFolder(defaultFolder);
  }, [defaultFolder]);

  useEffect(() => {
    Promise.all([
      fetchAiIntegrationsConfig(),
      queryDocs<AiModelPricing>(COLLECTIONS.AI_PRICING_CATALOG).catch(() => []),
    ])
      .then(([aiConfig, catalog]) => {
        setAiIntegrations(aiConfig);
        setFirestoreCatalog(catalog);
        setAiCreds({
          geminiApiKey: aiConfig?.gemini?.apiKey || '',
          openaiApiKey: aiConfig?.openai?.apiKey || '',
        });
        const configuredDefault = resolveDefaultAiModel(
          aiConfig,
          'gemini',
          'image',
          'gemini-nano-banana-2.1'
        );
        setAiModel(configuredDefault);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (libraryAssets) return;
    const unsub = subscribeMediaAssets(
      isSuperAdmin,
      (items) => setFetchedLibraryImages(items),
      () => {}
    );
    return () => unsub();
  }, [libraryAssets, isSuperAdmin]);

  const availableRefImages = (libraryAssets ?? fetchedLibraryImages).filter(
    (a) => a.mediaType === 'image'
  );

  const activePromptTemplates =
    aiMediaKind === 'video' ? VIDEO_PROMPT_TEMPLATES : IMAGE_PROMPT_TEMPLATES;

  const configuredDefaultForActive = resolveDefaultAiModel(
    aiIntegrations,
    aiProvider,
    aiMediaKind,
    AI_MODELS[aiMediaKind][aiProvider]?.[0]?.value || 'gemini-nano-banana-2.1'
  );

  const activeProviderModels: AiModelOption[] = (() => {
    const map = new Map<string, AiModelOption>();
    for (const m of firestoreCatalog) {
      if (m.provider?.toLowerCase() !== aiProvider) continue;
      const types =
        Array.isArray(m.generatableTypes) && m.generatableTypes.length > 0
          ? m.generatableTypes
          : [m.workTopic || 'conversations'];
      if (!types.includes(aiMediaKind)) continue;
      const isDefault = m.model === configuredDefaultForActive;
      const tier = getModelCostTier(m.pricing);
      map.set(m.model, {
        value: m.model,
        label: isDefault ? `${m.displayName} (Padrão)` : m.displayName,
        description: m.description ? `${m.model} · ${m.description}` : m.model,
        badge: tier.label,
        badgeClassName: tier.className,
      });
    }
    for (const fallback of AI_MODELS[aiMediaKind][aiProvider] || []) {
      if (!map.has(fallback.value)) {
        const isDefault = fallback.value === configuredDefaultForActive;
        const fallbackTier =
          fallback.value.includes('pro') || aiMediaKind === 'video'
            ? getModelCostTier({ outputPer1MUsd: 120 })
            : fallback.value.includes('3.1-flash-image') || fallback.value.includes('sunburst')
              ? getModelCostTier({ outputPer1MUsd: 60 })
              : getModelCostTier({ outputPer1MUsd: 30 });
        map.set(fallback.value, {
          ...fallback,
          label: isDefault ? `${fallback.label} (Padrão)` : fallback.label,
          badge: fallbackTier.label,
          badgeClassName: fallbackTier.className,
        });
      }
    }
    if (configuredDefaultForActive && !map.has(configuredDefaultForActive)) {
      map.set(configuredDefaultForActive, {
        value: configuredDefaultForActive,
        label: `${configuredDefaultForActive} (Padrão)`,
        description: 'Configurado nas Integrações',
      });
    }
    return Array.from(map.values());
  })();

  const selectedModelOption = activeProviderModels.find((m) => m.value === aiModel);

  const handleMediaKindChange = (kind: AiMediaKind) => {
    setAiMediaKind(kind);
    setAiTemplateId('');
    setAiPreview(null);
    if (kind === 'video') {
      setAiProvider('gemini');
      setAiModel(
        resolveDefaultAiModel(
          aiIntegrations,
          'gemini',
          'video',
          AI_MODELS.video.gemini[0].value
        )
      );
      setAiAspectRatio('16:9');
    } else {
      const nextModel = resolveDefaultAiModel(
        aiIntegrations,
        aiProvider,
        'image',
        AI_MODELS.image[aiProvider]?.[0]?.value || 'gemini-nano-banana-2.1'
      );
      setAiModel(nextModel);
      setAiAspectRatio('1:1');
    }
  };

  const handleProviderChange = (provider: AiProvider) => {
    setAiProvider(provider);
    const nextModel = resolveDefaultAiModel(
      aiIntegrations,
      provider,
      aiMediaKind,
      AI_MODELS[aiMediaKind][provider]?.[0]?.value || ''
    );
    if (nextModel) {
      setAiModel(nextModel);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    try {
      setUploading(true);
      const uploadedList: MediaAsset[] = [];
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const uploaded = await uploadMediaAsset(file, {
          name: files.length === 1 && customName.trim() ? customName.trim() : undefined,
          visibility: isSuperAdmin ? uploadVisibility : 'public',
          folder: folder.trim() || 'geral',
          uploadedByEmail: firebaseUser?.email || 'admin@incomtec.com.br',
          uploadedByRole: profile?.role || 'admin',
        });
        uploadedList.push(uploaded);
      }
      toast.success(
        uploadedList.length === 1
          ? `Mídia "${uploadedList[0].name}" (${formatBytes(uploadedList[0].sizeBytes)}) enviada!`
          : `${uploadedList.length} mídias enviadas com sucesso!`
      );
      setCustomName('');
      onSuccess(uploadedList);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao enviar arquivo.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleGenerateAi = async () => {
    if (!aiPrompt.trim()) {
      toast.error('Descreva o que você deseja gerar no prompt de IA.');
      return;
    }

    try {
      setAiGenerating(true);
      setAiPreview(null);
      const res = await fetch('/api/midia/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaKind: aiMediaKind,
          provider: aiProvider,
          model: aiModel,
          prompt: aiPrompt.trim(),
          aspectRatio: aiAspectRatio,
          imageQuality: aiMediaKind === 'image' ? aiImageQuality : undefined,
          imageStyle: aiMediaKind === 'image' ? aiImageStyle : undefined,
          imageColor: aiMediaKind === 'image' ? aiImageColor : undefined,
          imageEnvironment: aiMediaKind === 'image' ? aiImageEnvironment : undefined,
          imageElements: aiMediaKind === 'image' ? aiImageElements : undefined,
          referenceImageUrl: refImageUrl.trim() || undefined,
          aiContext,
          apiKey:
            aiProvider === 'gemini' ? aiCreds.geminiApiKey : aiCreds.openaiApiKey,
        }),
      });
      const data = (await res.json()) as {
        base64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !data.base64) {
        throw new Error(data.error || 'Falha ao gerar mídia.');
      }
      setAiPreview({
        mediaKind: aiMediaKind,
        base64: data.base64,
        mimeType:
          data.mimeType || (aiMediaKind === 'video' ? 'video/mp4' : 'image/png'),
      });
      toast.success(
        aiMediaKind === 'video'
          ? 'Vídeo gerado com IA! Revise abaixo e salve na biblioteca.'
          : 'Imagem gerada com IA! Revise abaixo e salve na biblioteca.'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao gerar mídia com IA.');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleSaveAiMedia = async () => {
    if (!aiPreview) return;
    try {
      setAiSaving(true);
      const byteString = atob(aiPreview.base64);
      const bytes = new Uint8Array(byteString.length);
      for (let i = 0; i < byteString.length; i += 1) {
        bytes[i] = byteString.charCodeAt(i);
      }
      const ext =
        aiPreview.mediaKind === 'video'
          ? 'mp4'
          : aiPreview.mimeType.includes('jpeg')
            ? 'jpg'
            : 'png';
      const fileName = `${(aiAssetName.trim() || `ia-${aiPreview.mediaKind}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}.${ext}`;
      const file = new File([bytes], fileName, { type: aiPreview.mimeType });

      const uploaded = await uploadMediaAsset(file, {
        name: aiAssetName.trim() || `IA - ${aiPrompt.slice(0, 32)}`,
        visibility: isSuperAdmin ? aiVisibility : 'public',
        folder: folder.trim() || 'geral',
        uploadedByEmail: firebaseUser?.email || 'admin@incomtec.com.br',
        uploadedByRole: profile?.role || 'admin',
      });

      toast.success(`Mídia "${uploaded.name}" (${formatBytes(uploaded.sizeBytes)}) salva!`);
      setAiPreview(null);
      setAiPrompt('');
      setAiAssetName('');
      onSuccess([uploaded]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar mídia gerada.');
    } finally {
      setAiSaving(false);
    }
  };

  if (mode === 'upload') {
    return (
      <div className="p-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold text-zinc-100">Enviar Novo Arquivo</p>
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              className="text-[11px] text-zinc-400 hover:text-white cursor-pointer"
            >
              Recolher
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
              Nome da Mídia (opcional)
            </label>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Ex: Logo Oficial Siemens"
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-red-600"
            />
          </div>

          {allowFolderEdit && (
            <div>
              <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                Pasta / Categoria Interna
              </label>
              <input
                type="text"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                placeholder="geral, produtos, site-builder"
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-red-600"
              />
            </div>
          )}

          {isSuperAdmin && (
            <div className={allowFolderEdit ? 'sm:col-span-2' : ''}>
              <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                Visibilidade
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setUploadVisibility('public')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-medium cursor-pointer',
                    uploadVisibility === 'public'
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  )}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Pública (Equipe)
                </button>
                <button
                  type="button"
                  onClick={() => setUploadVisibility('private')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-medium cursor-pointer',
                    uploadVisibility === 'private'
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  )}
                >
                  <Lock className="w-3.5 h-3.5" />
                  Privada (Super Admin)
                </button>
              </div>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple={allowMultipleUpload}
          onChange={handleFileUpload}
          className="hidden"
        />

        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="w-full py-6 rounded-xl border-2 border-dashed border-zinc-700 hover:border-red-600/60 bg-zinc-950/80 flex flex-col items-center justify-center gap-1.5 text-xs font-semibold text-red-300 transition-colors cursor-pointer disabled:opacity-50"
        >
          {uploading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Enviando arquivo(s) para a Biblioteca de Mídia...</span>
            </>
          ) : (
            <>
              <Upload className="w-5 h-5" />
              <span>
                {allowMultipleUpload
                  ? 'Selecionar um ou mais arquivos do computador (até 50 MB)'
                  : 'Selecionar arquivo do computador (até 50 MB)'}
              </span>
              <span className="text-[11px] font-normal text-zinc-500">
                Imagens, Vídeos, PDFs, Planilhas (.xlsx/.csv) e Documentos
              </span>
            </>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 rounded-2xl border border-red-600/30 bg-zinc-950 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-red-600/15 border border-red-600/35 flex items-center justify-center">
            <Wand2 className="w-3.5 h-3.5 text-red-400" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-zinc-900 dark:text-red-300">
              Estúdio de Geração com Inteligência Artificial
            </h4>
            <p className="text-[11px] text-zinc-400">
              Escolha Imagem ou Vídeo, estilo predefinido, motor, modelo e formato
            </p>
          </div>
        </div>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            className="text-[11px] text-zinc-400 hover:text-white cursor-pointer"
          >
            Recolher
          </button>
        )}
      </div>

      {aiContext?.entityName && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-red-600/10 border border-red-600/25">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span className="text-[11px] text-zinc-900 dark:text-red-200 truncate">
              Contexto aplicado: <strong className="font-bold">{CONTEXT_LABELS[aiContext.entityType]}</strong> — {aiContext.entityName}
              {aiContext.secondaryName ? ` (${aiContext.secondaryName})` : ''}
            </span>
          </div>
          {aiTemplateId && (
            <button
              type="button"
              onClick={() => {
                const tpl = activePromptTemplates.find((t) => t.id === aiTemplateId);
                if (tpl) setAiPrompt(applyAiContextToPrompt(tpl.prompt, aiContext));
              }}
              className="text-[10px] font-semibold text-red-300 hover:text-red-200 underline underline-offset-2 cursor-pointer shrink-0"
            >
              Reaplicar contexto
            </button>
          )}
        </div>
      )}

      {/* Linha 1: Tipo de Geração (esquerda) + Estilo / Prompt Predefinido */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="space-y-1.5">
          <label className="block text-[11px] font-semibold text-zinc-300">
            Tipo de Geração
          </label>
          <FilterSelect
            value={aiMediaKind}
            onChange={(v) => handleMediaKindChange(v as AiMediaKind)}
            clearable={false}
            searchable={false}
            icon={
              aiMediaKind === 'video' ? (
                <Film className="w-3.5 h-3.5" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5" />
              )
            }
            options={[
              {
                value: 'image',
                label: 'Imagem',
                description: 'Gemini & OpenAI',
                icon: <ImageIcon className="w-3.5 h-3.5" />,
              },
              {
                value: 'video',
                label: 'Vídeo',
                description: 'Gemini Omni Flash',
                icon: <Film className="w-3.5 h-3.5" />,
              },
            ]}
          />
        </div>

        <div className="sm:col-span-2 space-y-1.5">
          <label className="block text-[11px] font-semibold text-zinc-300">
            {aiMediaKind === 'video'
              ? 'Estilo / Prompt Predefinido de Vídeo'
              : 'Estilo / Prompt Predefinido de Imagem'}
          </label>
          <FilterSelect
            value={aiTemplateId}
            onChange={(id) => {
              setAiTemplateId(id);
              const tpl = activePromptTemplates.find((t) => t.id === id);
              if (tpl) {
                setAiPrompt(applyAiContextToPrompt(tpl.prompt, aiContext));
                setAiAspectRatio(tpl.aspectRatio);
              }
            }}
            placeholder={
              aiMediaKind === 'video'
                ? 'Selecione um estilo predefinido de vídeo...'
                : 'Selecione um estilo predefinido de imagem...'
            }
            sectionLabel={
              aiMediaKind === 'video'
                ? 'Prompts para Vídeo'
                : 'Prompts para Imagem'
            }
            clearable={false}
            searchable={false}
            icon={<Wand2 className="w-3.5 h-3.5" />}
            options={activePromptTemplates.map((tpl) => ({
              value: tpl.id,
              label: tpl.label,
              description: tpl.description,
            }))}
          />
        </div>
      </div>

      {/* Linha 2: Motor + Modelo + Formato + Nome da Mídia */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-zinc-400">
            Motor (Provedor)
          </label>
          <FilterSelect
            value={aiProvider}
            onChange={(v) => handleProviderChange(v as AiProvider)}
            clearable={false}
            searchable={false}
            sectionLabel="Motor de IA"
            options={
              aiMediaKind === 'video'
                ? [
                    {
                      value: 'gemini',
                      label: 'Google Gemini',
                      description: 'Suporte oficial a vídeo',
                    },
                  ]
                : [
                    {
                      value: 'gemini',
                      label: 'Google Gemini',
                      description: 'Família Nano Banana',
                    },
                    {
                      value: 'openai',
                      label: 'OpenAI',
                      description: 'Família GPT Image 2.6',
                    },
                  ]
            }
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-[11px] font-semibold text-zinc-400 truncate">
              Modelo <span className="text-amber-400/90">(Padrão: {configuredDefaultForActive})</span>
            </label>
            {selectedModelOption?.badge && (
              <span
                className={cn(
                  'shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border',
                  selectedModelOption.badgeClassName
                )}
              >
                {selectedModelOption.badge}
              </span>
            )}
          </div>
          <FilterSelect
            value={aiModel}
            onChange={setAiModel}
            clearable={false}
            searchable={false}
            sectionLabel="Trocar Modelo em Tempo de Execução"
            options={activeProviderModels}
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-zinc-400">
            Formato
          </label>
          <FilterSelect
            value={aiAspectRatio}
            onChange={setAiAspectRatio}
            clearable={false}
            searchable={false}
            sectionLabel="Proporção"
            options={
              aiMediaKind === 'video'
                ? [
                    { value: '16:9', label: 'Horizontal (16:9)' },
                    { value: '9:16', label: 'Vertical (9:16)' },
                  ]
                : [
                    { value: '1:1', label: '1:1 (Quadrado)' },
                    { value: '16:9', label: '16:9 (Widescreen)' },
                    { value: '9:16', label: '9:16 (Vertical / Reels)' },
                    { value: '4:3', label: '4:3 (Paisagem)' },
                    { value: '3:4', label: '3:4 (Retrato)' },
                    { value: '3:2', label: '3:2 (Foto Clássica)' },
                    { value: '2:3', label: '2:3 (Vertical Clássico)' },
                    { value: '4:5', label: '4:5 (Social Feed)' },
                    { value: '5:4', label: '5:4 (Estúdio)' },
                    { value: '21:9', label: '21:9 (Ultrawide)' },
                    { value: '4:1', label: '4:1 (Banner Largo)' },
                    { value: '1:4', label: '1:4 (Vertical Longo)' },
                    { value: '8:1', label: '8:1 (Faixa Horizontal)' },
                    { value: '1:8', label: '1:8 (Faixa Vertical)' },
                  ]
            }
          />
        </div>

        {aiMediaKind === 'image' && (
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-zinc-400">
              Qualidade (image_size)
            </label>
            <FilterSelect
              value={aiImageQuality}
              onChange={(v) => setAiImageQuality(v as '512' | '1K' | '2K' | '4K')}
              clearable={false}
              searchable={false}
              sectionLabel="Resolução / Qualidade"
              options={[
                {
                  value: '512',
                  label: '512px (0.5K Econômico)',
                  description: 'Preview ultra rápido',
                },
                {
                  value: '1K',
                  label: '1K Padrão (1024px)',
                  description: 'Mais rápida e econômica',
                },
                {
                  value: '2K',
                  label: '2K Alta (2048px)',
                  description: 'Maior nitidez para catálogo',
                },
                {
                  value: '4K',
                  label: '4K Ultra HD (4096px)',
                  description: 'Máximo detalhamento (maior custo)',
                },
              ]}
            />
          </div>
        )}

        {aiMediaKind === 'image' && (
          <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3">
            <div className="space-y-1">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Estilo
              </label>
              <FilterSelect
                value={aiImageStyle}
                onChange={setAiImageStyle}
                clearable={false}
                searchable={false}
                options={[
                  { value: 'realista', label: 'Realista (Foto)' },
                  { value: '3d', label: '3D Render (CGI)' },
                  { value: 'ilustracao', label: 'Ilustração' },
                  { value: 'cartoon', label: 'Cartoon' },
                  { value: 'cad_2d', label: 'Desenho 2D CAD' },
                ]}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Cor / Tom
              </label>
              <FilterSelect
                value={aiImageColor}
                onChange={setAiImageColor}
                clearable={false}
                searchable={false}
                options={[
                  { value: 'colorido', label: 'Colorido Natural' },
                  { value: 'ambar_grafite', label: 'Âmbar & Grafite' },
                  { value: 'retro', label: 'Retrô / Vintage' },
                  { value: 'preto_branco', label: 'Preto e Branco' },
                  { value: 'vibrante', label: 'Vibrante / Alto Contraste' },
                ]}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Ambiente
              </label>
              <FilterSelect
                value={aiImageEnvironment}
                onChange={setAiImageEnvironment}
                clearable={false}
                searchable={false}
                options={[
                  { value: 'imersivo', label: 'Imersivo Industrial' },
                  { value: 'em_branco', label: 'Em Branco (#FFFFFF)' },
                  { value: 'cor_solida', label: 'Cor Sólida Escura' },
                  { value: 'realista_fabrica', label: 'Realista (Fábrica/Campo)' },
                  { value: 'ficticio', label: 'Fictício / Futurista' },
                ]}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Elementos
              </label>
              <FilterSelect
                value={aiImageElements}
                onChange={setAiImageElements}
                clearable={false}
                searchable={false}
                options={[
                  { value: 'nenhum', label: 'Nenhum (Só Principal)' },
                  { value: 'poucos', label: 'Poucos (Minimalista)' },
                  { value: 'moderado', label: 'Moderado' },
                  { value: 'muitos', label: 'Muitos (+ Detalhes)' },
                ]}
              />
            </div>
          </div>
        )}

        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-zinc-400">
            Nome da Mídia
          </label>
          <input
            type="text"
            value={aiAssetName}
            onChange={(e) => setAiAssetName(e.target.value)}
            placeholder="Opcional..."
            className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
          />
        </div>
      </div>

      {allowFolderEdit && (
        <div>
          <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
            Pasta Destino
          </label>
          <input
            type="text"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="geral, produtos, site-builder"
            className="w-full sm:w-64 px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-red-600"
          />
        </div>
      )}

      {/* Imagem de Referência (Opcional — Biblioteca, URL Externa ou Arquivo Local) */}
      <div className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800/90 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-zinc-200">
              Imagem de Referência (Opcional)
            </span>
            <span className="text-[10px] text-zinc-500">
              Use uma imagem existente ou URL pública externa para guiar a IA
            </span>
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
            {(
              [
                ['library', 'Biblioteca', FolderOpen],
                ['external', 'URL Externa', Link2],
                ['local', 'Enviar Local', Upload],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRefSourceType(key)}
                className={cn(
                  'inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold transition-colors cursor-pointer',
                  refSourceType === key
                    ? 'bg-[#9b111e] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                )}
              >
                <Icon className="w-3 h-3" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex-1">
            {refSourceType === 'library' && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setRefPickerOpen((prev) => !prev)}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer',
                    refPickerOpen
                      ? 'bg-zinc-900 border-red-600/60 text-red-300'
                      : 'bg-zinc-900/90 border-zinc-800 hover:border-zinc-700 text-zinc-200'
                  )}
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <FolderOpen className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    <span className="truncate">
                      {refImageLabel
                        ? `Selecionada: ${refImageLabel}`
                        : `Escolher imagem da Biblioteca (${availableRefImages.length} disponíveis)`}
                    </span>
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-400 shrink-0">
                    {refPickerOpen ? 'Fechar lista' : 'Abrir seletor'}
                  </span>
                </button>

                {refPickerOpen && (
                  <div className="p-2.5 rounded-xl bg-zinc-900/95 border border-zinc-700/80 shadow-xl space-y-2.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={refSearch}
                        onChange={(e) => setRefSearch(e.target.value)}
                        placeholder="Filtrar imagens da biblioteca por nome ou pasta..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
                      />
                    </div>

                    {availableRefImages.length === 0 ? (
                      <p className="text-[11px] text-zinc-500 py-2 text-center">
                        Nenhuma imagem disponível na Biblioteca de Mídia.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-48 overflow-y-auto pr-1">
                        {availableRefImages
                          .filter((img) => {
                            const q = refSearch.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              img.name.toLowerCase().includes(q) ||
                              img.folder.toLowerCase().includes(q)
                            );
                          })
                          .slice(0, 30)
                          .map((img) => {
                            const isSelected = refLibraryAssetId === img.id;
                            return (
                              <button
                                key={img.id}
                                type="button"
                                onClick={() => {
                                  setRefLibraryAssetId(img.id);
                                  setRefImageUrl(img.url);
                                  setRefImageLabel(`${img.name} (${formatBytes(img.sizeBytes)})`);
                                  setRefPickerOpen(false);
                                }}
                                title={`${img.name} • ${formatBytes(img.sizeBytes)}`}
                                className={cn(
                                  'group relative rounded-lg overflow-hidden border text-left transition-all cursor-pointer bg-zinc-950',
                                  isSelected
                                    ? 'border-red-600 ring-2 ring-red-600/30'
                                    : 'border-zinc-800 hover:border-red-600/50'
                                )}
                              >
                                <div className="aspect-square w-full bg-zinc-950 overflow-hidden relative">
                                  <img
                                    src={img.url}
                                    alt={img.name}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                  />
                                  {isSelected && (
                                    <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#9b111e] text-white flex items-center justify-center">
                                      <Check className="w-2.5 h-2.5" />
                                    </span>
                                  )}
                                </div>
                                <p className="px-1.5 py-1 text-[10px] text-zinc-300 truncate">
                                  {img.name}
                                </p>
                              </button>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {refSourceType === 'external' && (
              <input
                type="url"
                value={refImageUrl.startsWith('data:') ? '' : refImageUrl}
                onChange={(e) => {
                  setRefLibraryAssetId('');
                  setRefImageUrl(e.target.value);
                  setRefImageLabel('URL Pública Externa');
                }}
                placeholder="https://exemplo.com/imagem-referencia.png"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
              />
            )}

            {refSourceType === 'local' && (
              <>
                <input
                  ref={refLocalInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setRefLibraryAssetId('');
                        setRefImageUrl(reader.result);
                        setRefImageLabel(`${file.name} (${formatBytes(file.size)})`);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => refLocalInputRef.current?.click()}
                  className="w-full px-3 py-2 rounded-xl border border-dashed border-zinc-700 hover:border-red-600/50 bg-zinc-900/60 text-xs font-medium text-red-300 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Selecionar imagem local como referência (PNG/JPG/WebP)
                </button>
              </>
            )}
          </div>

          {refImageUrl && (
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-red-600/30 shrink-0">
              <img
                src={refImageUrl}
                alt="Referência"
                className="w-8 h-8 rounded-lg object-cover border border-zinc-800"
              />
              <span className="text-[11px] text-zinc-300 max-w-[140px] truncate">
                {refImageLabel || 'Referência ativa'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setRefImageUrl('');
                  setRefImageLabel('');
                  setRefLibraryAssetId('');
                }}
                title="Remover referência"
                className="p-1 rounded-md text-zinc-400 hover:text-rose-400 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      <textarea
        rows={3}
        value={aiPrompt}
        onChange={(e) => setAiPrompt(e.target.value)}
        placeholder={
          aiMediaKind === 'video'
            ? 'Descreva a cena, movimento de câmera e iluminação do vídeo em detalhes...'
            : 'Descreva em detalhes a imagem que a IA deve criar...'
        }
        className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        {isSuperAdmin ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAiVisibility('public')}
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer',
                aiVisibility === 'public'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              )}
            >
              <Globe className="w-3 h-3" /> Pública
            </button>
            <button
              type="button"
              onClick={() => setAiVisibility('private')}
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer',
                aiVisibility === 'private'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              )}
            >
              <Lock className="w-3 h-3" /> Privada
            </button>
          </div>
        ) : (
          <span />
        )}

        <button
          type="button"
          disabled={aiGenerating}
          onClick={handleGenerateAi}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
        >
          {aiGenerating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {aiMediaKind === 'video' ? 'Gerando vídeo...' : 'Gerando imagem...'}
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              {aiMediaKind === 'video' ? 'Gerar Vídeo com IA' : 'Gerar Imagem com IA'}
            </>
          )}
        </button>
      </div>

      {aiPreview && (
        <div className="p-3 rounded-xl bg-zinc-950 border border-red-600/40 flex flex-col sm:flex-row items-center gap-4">
          {aiPreview.mediaKind === 'video' ? (
            <video
              src={`data:${aiPreview.mimeType};base64,${aiPreview.base64}`}
              controls
              autoPlay
              loop
              muted
              className="w-56 h-36 rounded-xl object-cover border border-zinc-800 shrink-0 bg-black"
            />
          ) : (
            <button
              type="button"
              onClick={() => setAiPreviewFullscreen(true)}
              title="Visualizar em tela cheia"
              className="relative w-36 h-36 rounded-xl overflow-hidden border border-zinc-800 shrink-0 group cursor-pointer"
            >
              <img
                src={`data:${aiPreview.mimeType};base64,${aiPreview.base64}`}
                alt="Preview gerado por IA"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-1.5 left-1.5 p-1.5 rounded-lg bg-black/75 text-white border border-white/15 group-hover:bg-[#9b111e] transition-colors">
                <Eye className="w-3.5 h-3.5" />
              </span>
            </button>
          )}
          <div className="flex-1 space-y-2 text-center sm:text-left">
            <p className="text-xs font-bold text-zinc-100">
              {aiPreview.mediaKind === 'video'
                ? 'Vídeo gerado pronto para uso!'
                : 'Imagem gerada pronta para uso!'}
            </p>
            <p className="text-[11px] text-zinc-400">
              Ao salvar, o arquivo será enviado ao Firebase Storage e mensurado na Biblioteca de Mídia.
            </p>
            <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
              <button
                type="button"
                disabled={aiSaving}
                onClick={handleSaveAiMedia}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {aiSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                {submitAiLabel}
              </button>
              <button
                type="button"
                disabled={aiGenerating || aiSaving}
                onClick={handleGenerateAi}
                className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-xs text-zinc-300 cursor-pointer"
              >
                Gerar Novamente
              </button>
            </div>
          </div>
          {aiPreview.mediaKind === 'image' && (
            <ImageFullscreenModal
              open={aiPreviewFullscreen}
              src={`data:${aiPreview.mimeType};base64,${aiPreview.base64}`}
              alt={aiAssetName.trim() || 'Preview gerado por IA'}
              onClose={() => setAiPreviewFullscreen(false)}
            />
          )}
        </div>
      )}
    </div>
  );
}
