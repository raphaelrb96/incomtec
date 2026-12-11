'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  FolderPlus,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { toast } from 'sonner';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import {
  addManualSubcategoryToBrand,
  addManualSubcollectionToSubcategory,
  extendPlanWithBrandsInCode,
  normalizeBrandKey,
  type BrandCatalogOption,
  type PlanModelOption,
} from '@/lib/catalog/categoryPlansService';
import type { AiCategoryPlan } from '@/types/ai/categoryPlan';
import { BrandAvatar } from '@/components/catalog/lotes/BrandAvatar';
import { cn } from '@/lib/utils';

export type ExtendScope = 'brands' | 'subcategories' | 'subcollections';

interface ExtendPlanDrawerProps {
  open: boolean;
  onClose: () => void;
  plan: AiCategoryPlan | null;
  catalogBrands: BrandCatalogOption[];
  modelOptions: PlanModelOption[];
  defaultModel: string;
  initialScope?: ExtendScope;
  initialBrandId?: string;
  initialSubcategoryId?: string;
}

export function ExtendPlanDrawer({
  open,
  onClose,
  plan,
  catalogBrands,
  modelOptions,
  defaultModel,
  initialScope = 'brands',
  initialBrandId,
  initialSubcategoryId,
}: ExtendPlanDrawerProps) {
  const [scope, setScope] = useState<ExtendScope>(initialScope);
  const [execMode, setExecMode] = useState<'code' | 'ai'>('code');

  // Target parent selection
  const [targetBrandId, setTargetBrandId] = useState<string>('');
  const [targetSubcategoryId, setTargetSubcategoryId] = useState<string>('');

  // Scope: Brands (manual / 0 tokens)
  const [brandSearch, setBrandSearch] = useState('');
  const [selectedCatalogBrandIds, setSelectedCatalogBrandIds] = useState<string[]>([]);
  const [customBrandsInput, setCustomBrandsInput] = useState('');

  // Scope: Subcategory / Subcollection manual inputs
  const [manualName, setManualName] = useState('');
  const [manualDescription, setManualDescription] = useState('');
  const [manualSubcollName, setManualSubcollName] = useState('');
  const [manualBatchTitle, setManualBatchTitle] = useState('');
  const [manualKeywords, setManualKeywords] = useState('');
  const [manualTargetCount, setManualTargetCount] = useState(20);

  // Mode: AI assist
  const [aiHint, setAiHint] = useState('');
  const [aiCount, setAiCount] = useState(3);
  const [aiModel, setAiModel] = useState(defaultModel);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setScope(initialScope);
      const firstBrandId = initialBrandId || plan?.brands?.[0]?.brandId || '';
      setTargetBrandId(firstBrandId);
      const brandObj = plan?.brands?.find((b) => b.brandId === firstBrandId);
      const firstSubId =
        initialSubcategoryId ||
        brandObj?.subcategories?.[0]?.subcategoryId ||
        plan?.subcategories?.[0]?.subcategoryId ||
        '';
      setTargetSubcategoryId(firstSubId);
      setAiModel((prev) => prev || defaultModel);
      setSelectedCatalogBrandIds([]);
      setCustomBrandsInput('');
      setManualName('');
      setManualDescription('');
      setManualSubcollName('');
      setManualBatchTitle('');
      setManualKeywords('');
      setManualTargetCount(20);
      setAiHint('');
    }
  }, [open, initialScope, initialBrandId, initialSubcategoryId, plan, defaultModel]);

  const existingBrandKeys = useMemo(() => {
    return new Set((plan?.brands || []).map((b) => normalizeBrandKey(b.name)));
  }, [plan]);

  const availableCatalogBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    return catalogBrands
      .filter((b) => !existingBrandKeys.has(normalizeBrandKey(b.name)))
      .filter((b) => (!q ? true : b.name.toLowerCase().includes(q)));
  }, [catalogBrands, existingBrandKeys, brandSearch]);

  const brandSelectOptions = useMemo(() => {
    return (plan?.brands || []).map((b) => ({
      value: b.brandId,
      label: b.name,
      description: `${b.subcategories.length} subcategorias`,
    }));
  }, [plan]);

  const availableSubcategories = useMemo(() => {
    if (plan?.brands && plan.brands.length > 0) {
      const br = plan.brands.find((b) => b.brandId === targetBrandId) || plan.brands[0];
      return br?.subcategories || [];
    }
    return plan?.subcategories || [];
  }, [plan, targetBrandId]);

  const subcategorySelectOptions = useMemo(() => {
    return availableSubcategories.map((s) => ({
      value: s.subcategoryId,
      label: s.name,
      description: `${s.subcollections.length} subcoleções`,
    }));
  }, [availableSubcategories]);

  useEffect(() => {
    if (
      scope === 'subcollections' &&
      availableSubcategories.length > 0 &&
      !availableSubcategories.some((s) => s.subcategoryId === targetSubcategoryId)
    ) {
      setTargetSubcategoryId(availableSubcategories[0].subcategoryId);
    }
  }, [scope, availableSubcategories, targetSubcategoryId]);

  const toggleBrandId = (id: string) => {
    setSelectedCatalogBrandIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async () => {
    if (!plan) return;
    setSubmitting(true);

    try {
      if (execMode === 'code') {
        if (scope === 'brands') {
          const pickedCatalog = catalogBrands
            .filter((b) => selectedCatalogBrandIds.includes(b.id))
            .map((b) => ({ brandId: b.id, name: b.name, logoUrl: b.logoUrl }));
          const customList = customBrandsInput
            .split(/[\n,;]+/)
            .map((s) => s.trim())
            .filter(Boolean)
            .map((name) => ({ name }));

          const allToAdd = [...pickedCatalog, ...customList];
          if (allToAdd.length === 0) {
            toast.error('Selecione marcas cadastradas ou informe nomes de novas marcas.');
            setSubmitting(false);
            return;
          }

          const { addedBrandsCount } = await extendPlanWithBrandsInCode(plan, allToAdd);
          if (addedBrandsCount === 0) {
            toast.info('Todas as marcas informadas já estão presentes neste planejamento.');
          } else {
            toast.success(
              `${addedBrandsCount} marca(s) adicionada(s) com toda a árvore replicada em código (0 tokens)!`
            );
            onClose();
          }
          return;
        }

        if (scope === 'subcategories') {
          if (!manualName.trim()) {
            toast.error('Informe o nome da nova Subcategoria.');
            setSubmitting(false);
            return;
          }
          if (plan.brands && plan.brands.length > 0 && !targetBrandId) {
            toast.error('Selecione a Marca pai desta Subcategoria.');
            setSubmitting(false);
            return;
          }
          await addManualSubcategoryToBrand(plan, {
            brandId: targetBrandId,
            name: manualName,
            description: manualDescription,
            initialSubcollectionName: manualSubcollName || `${manualName} — Padrão`,
            batchTitle: manualBatchTitle || undefined,
            keywords: manualKeywords
              .split(',')
              .map((k) => k.trim())
              .filter(Boolean),
            targetCount: manualTargetCount,
          });
          toast.success(`Subcategoria "${manualName}" adicionada ao trabalho!`);
          onClose();
          return;
        }

        if (scope === 'subcollections') {
          if (!targetSubcategoryId || !manualName.trim()) {
            toast.error('Selecione a Subcategoria pai e informe o nome da nova Subcoleção.');
            setSubmitting(false);
            return;
          }
          await addManualSubcollectionToSubcategory(plan, {
            brandId: targetBrandId || undefined,
            subcategoryId: targetSubcategoryId,
            name: manualName,
            description: manualDescription,
            batchTitle: manualBatchTitle || undefined,
            keywords: manualKeywords
              .split(',')
              .map((k) => k.trim())
              .filter(Boolean),
            targetCount: manualTargetCount,
          });
          toast.success(`Subcoleção "${manualName}" adicionada ao planejamento!`);
          onClose();
          return;
        }
      } else {
        if (scope === 'subcategories' && plan.brands && plan.brands.length > 0 && !targetBrandId) {
          toast.error('Selecione a Marca pai antes de gerar subcategorias com IA.');
          setSubmitting(false);
          return;
        }
        if (scope === 'subcollections' && !targetSubcategoryId) {
          toast.error('Selecione a Subcategoria pai antes de gerar subcoleções com IA.');
          setSubmitting(false);
          return;
        }

        const res = await fetch('/api/catalogo/ai-plan-extend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            planId: plan.id,
            scope,
            targetBrandId: targetBrandId || undefined,
            targetSubcategoryId: targetSubcategoryId || undefined,
            promptHint: aiHint,
            count: aiCount,
            model: aiModel || defaultModel,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Erro ao estender planejamento com IA.');
        }

        toast.success(
          `Extensão concluída com IA: ${data.addedCount || 0} novo(s) item(ns) adicionado(s)!`
        );
        onClose();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível estender o planejamento');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SideDrawer
      open={open}
      onClose={() => !submitting && onClose()}
      title="Estender Planejamento em Lote"
      subtitle={plan ? `${plan.departmentName} › ${plan.categoryName}` : undefined}
      icon={<FolderPlus className="h-4 w-4 text-[#9b111e]" />}
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#9b111e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#7d0d18] disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : execMode === 'ai' ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            <span>
              {submitting
                ? 'Aplicando...'
                : execMode === 'ai'
                  ? 'Estender com IA'
                  : 'Adicionar ao Plano'}
            </span>
          </button>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        {/* Escolha do Nível para Estender */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            O que você deseja adicionar?
          </label>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 p-1">
            {(
              [
                { id: 'brands', label: '+ Marcas', icon: Tag },
                { id: 'subcategories', label: '+ Subcategorias', icon: Layers },
                { id: 'subcollections', label: '+ Subcoleções', icon: FolderPlus },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  className={cn(
                    'cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-bold transition',
                    scope === opt.id
                      ? 'bg-[#9b111e] text-white'
                      : 'text-zinc-400 hover:text-white'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Modo: Rápido em Código (0 tokens) vs Sugerir com IA */}
        <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/50 p-2.5">
          <span className="text-[11px] font-semibold text-zinc-300">Modo de criação:</span>
          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setExecMode('code')}
              className={cn(
                'cursor-pointer rounded-md px-2.5 py-1 transition',
                execMode === 'code'
                  ? 'bg-[#9b111e] text-white'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              Em Código (0 tokens)
            </button>
            <button
              type="button"
              onClick={() => setExecMode('ai')}
              className={cn(
                'cursor-pointer inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition',
                execMode === 'ai' ? 'bg-[#9b111e] text-white' : 'text-zinc-400 hover:text-white'
              )}
            >
              <Sparkles className="h-3 w-3" />
              Sugerir com IA
            </button>
          </div>
        </div>

        {/* Seleção de Pais para Subcategoria / Subcoleção */}
        {(scope === 'subcategories' || scope === 'subcollections') &&
          brandSelectOptions.length > 0 && (
            <div className="space-y-1.5">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Marca Pai
              </label>
              <SelectDropdown
                value={targetBrandId}
                options={brandSelectOptions}
                onChange={setTargetBrandId}
                searchable
                placeholder="Selecionar Marca..."
                buttonClassName="w-full"
              />
            </div>
          )}

        {scope === 'subcollections' && (
          <div className="space-y-1.5">
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Subcategoria Pai
            </label>
            <SelectDropdown
              value={targetSubcategoryId}
              options={subcategorySelectOptions}
              onChange={setTargetSubcategoryId}
              searchable
              placeholder="Selecionar Subcategoria..."
              buttonClassName="w-full"
            />
          </div>
        )}

        {/* MODO EM CÓDIGO */}
        {execMode === 'code' ? (
          scope === 'brands' ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-red-600/30 bg-[#9b111e]/10 p-3 text-zinc-900 dark:text-red-200 leading-relaxed">
                Cada marca adicionada receberá automaticamente uma cópia completa da árvore{' '}
                <strong>Subcategorias → Subcoleções → Lotes</strong> deste plano — instantâneo e{' '}
                <strong>sem gastar tokens de IA</strong>.
              </div>

              <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                    Marcas disponíveis do catálogo ({availableCatalogBrands.length})
                  </span>
                  {selectedCatalogBrandIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedCatalogBrandIds([])}
                      className="cursor-pointer text-[10px] text-zinc-400 hover:text-white"
                    >
                      Limpar ({selectedCatalogBrandIds.length})
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={brandSearch}
                    onChange={(e) => setBrandSearch(e.target.value)}
                    placeholder="Buscar marca no catálogo..."
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 pl-8 pr-2.5 text-[11px] text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                  />
                </div>

                {availableCatalogBrands.length === 0 ? (
                  <p className="py-2 text-[11px] text-zinc-500">
                    Todas as marcas disponíveis já estão neste plano ou nenhuma corresponde à busca.
                  </p>
                ) : (
                  <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pr-1">
                    {availableCatalogBrands.map((b) => {
                      const active = selectedCatalogBrandIds.includes(b.id);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => toggleBrandId(b.id)}
                          className={cn(
                            'cursor-pointer inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition',
                            active
                              ? 'border-[#9b111e] bg-[#9b111e] text-white'
                              : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
                          )}
                        >
                          {active && <Check className="h-3 w-3" />}
                          <BrandAvatar src={b.logoUrl} name={b.name} sizeClass="h-3.5 w-3.5" />
                          <span>{b.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Ou digite marcas novas separadas por vírgula
                </label>
                <input
                  type="text"
                  value={customBrandsInput}
                  onChange={(e) => setCustomBrandsInput(e.target.value)}
                  placeholder="Ex: Phoenix Contact, Weidmuller, ABB"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {scope === 'subcategories' ? 'Nome da Nova Subcategoria' : 'Nome da Nova Subcoleção'}
                </label>
                <input
                  type="text"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder={
                    scope === 'subcategories'
                      ? 'Ex: Fontes Chaveadas DIN 24V'
                      : 'Ex: Linha Alta Corrente IP67'
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                />
              </div>

              {scope === 'subcategories' && (
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Nome da Subcoleção Inicial
                  </label>
                  <input
                    type="text"
                    value={manualSubcollName}
                    onChange={(e) => setManualSubcollName(e.target.value)}
                    placeholder="Ex: 5A a 20A Trifásicas (opcional)"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Título do Primeiro Lote
                  </label>
                  <input
                    type="text"
                    value={manualBatchTitle}
                    onChange={(e) => setManualBatchTitle(e.target.value)}
                    placeholder="Automático se vazio"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Meta SKUs (10-30)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={30}
                    value={manualTargetCount}
                    onChange={(e) =>
                      setManualTargetCount(Math.min(30, Math.max(10, Number(e.target.value) || 20)))
                    }
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-red-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Palavras-chave do Lote (separadas por vírgula)
                </label>
                <input
                  type="text"
                  value={manualKeywords}
                  onChange={(e) => setManualKeywords(e.target.value)}
                  placeholder="Ex: DIN, 24VDC, IP20, Industrial"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Descrição Técnica (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={manualDescription}
                  onChange={(e) => setManualDescription(e.target.value)}
                  className="w-full resize-none rounded-xl border border-zinc-800 bg-zinc-900 p-2.5 text-xs text-white focus:border-red-600 focus:outline-none"
                />
              </div>
            </div>
          )
        ) : (
          /* MODO COM IA */
          <div className="space-y-3">
            <div className="rounded-xl border border-red-600/30 bg-[#9b111e]/10 p-3 text-zinc-900 dark:text-red-200 leading-relaxed">
              A IA analisará itens inéditos sem duplicar o que já existe no planejamento.
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Modelo de IA
                </label>
                <SelectDropdown
                  value={aiModel}
                  options={modelOptions}
                  onChange={setAiModel}
                  searchable
                  buttonClassName="w-full"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Quantidade (1-6)
                </label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={aiCount}
                  onChange={(e) => setAiCount(Math.min(6, Math.max(1, Number(e.target.value) || 3)))}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-red-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Diretriz / Foco da Extensão (Opcional)
              </label>
              <textarea
                rows={3}
                value={aiHint}
                onChange={(e) => setAiHint(e.target.value)}
                placeholder="Ex: Focar em versões à prova d'água IP68 ou modelos de entrada com maior saída..."
                className="w-full resize-none rounded-xl border border-zinc-800 bg-zinc-900 p-3 text-xs text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>
    </SideDrawer>
  );
}
