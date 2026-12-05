'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Layers,
  FolderTree,
  Plus,
  ChevronRight,
  ChevronDown,
  Search,
  Sliders,
  Save,
  Trash2,
  CheckCircle2,
  Eye,
  Database,
  Sparkles,
  X,
  Table2,
  Filter,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { categoriesRepo } from '@/lib/firestore/repository';
import { cn } from '@/lib/utils';

interface DeptNode {
  id: string;
  code: string;
  name: string;
  slug: string;
  sectionType: string;
  categoryCount: number;
  productCount: number;
  isActive: boolean;
}

const SECTION_TYPE_OPTIONS = [
  { value: 'Automação Industrial', label: 'Automação Industrial' },
  { value: 'Electronic Components', label: 'Componentes Eletrônicos' },
  { value: 'Energia & Acionamentos', label: 'Energia & Acionamentos' },
  { value: 'Pneumática & Hidráulica', label: 'Pneumática & Hidráulica' },
  { value: 'Segurança & EPIs', label: 'Segurança & EPIs' },
  { value: 'Ferramentas & MRO', label: 'Ferramentas & MRO' },
  { value: 'general', label: 'Geral / Outros' },
];

interface AttributeTemplate {
  code: string;
  name: string;
  unit: string;
  isFilterable: boolean;
  showInParametricTable: boolean;
}

interface CatNode {
  id: string;
  code: string;
  departmentId: string;
  departmentName: string;
  name: string;
  slug: string;
  level: number;
  productCount: number;
  isActive: boolean;
  attributeTemplates: AttributeTemplate[];
}

export default function CategoriesAndAttributesPage() {
  const [departments, setDepartments] = useState<DeptNode[]>([]);
  const [categories, setCategories] = useState<CatNode[]>([]);
  const [expandedDeptIds, setExpandedDeptIds] = useState<string[]>([]);
  const [treeSearch, setTreeSearch] = useState('');

  // Seleção atual (Departamento ou Categoria)
  const [selectedNode, setSelectedNode] = useState<
    { type: 'department'; id: string } | { type: 'category'; id: string } | null
  >(null);
  const [categoryTab, setCategoryTab] = useState<'dados' | 'atributos'>('atributos');

  // Form para novo atributo paramétrico
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrUnit, setNewAttrUnit] = useState('');

  // Modal lateral de criação rápida (todos os atributos)
  const [createModal, setCreateModal] = useState<'department' | 'category' | null>(null);
  const [newEntityName, setNewEntityName] = useState('');
  const [newEntityCode, setNewEntityCode] = useState('');
  const [newEntitySlug, setNewEntitySlug] = useState('');
  const [newDeptSectionType, setNewDeptSectionType] = useState('Automação Industrial');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [newCatDeptId, setNewCatDeptId] = useState('');
  const [newCatLevel, setNewCatLevel] = useState(1);
  const [newEntityActive, setNewEntityActive] = useState(true);
  const [newCatTemplates, setNewCatTemplates] = useState<AttributeTemplate[]>([]);
  const [draftAttrName, setDraftAttrName] = useState('');
  const [draftAttrUnit, setDraftAttrUnit] = useState('');
  const [draftAttrFilterable, setDraftAttrFilterable] = useState(true);
  const [draftAttrTable, setDraftAttrTable] = useState(true);
  const [savingEntity, setSavingEntity] = useState(false);

  useEffect(() => {
    const unsub = categoriesRepo.subscribe(
      (docs) => {
        const depts: DeptNode[] = [];
        const cats: CatNode[] = [];
        docs.forEach((d) => {
          if (d.nodeType === 'department') {
            depts.push({
              id: d.id,
              name: String(d.name || 'Departamento'),
              code: String(d.code || d.id),
              slug: String(d.slug || d.id),
              sectionType: String(d.sectionType || 'general'),
              productCount: Number(d.productCount ?? 0),
              categoryCount: Number(d.categoryCount ?? 0),
              isActive: Boolean(d.isActive ?? true),
            });
          } else {
            cats.push({
              id: d.id,
              departmentId: String(d.departmentId || 'geral'),
              departmentName: String(d.departmentName || 'Geral'),
              name: String(d.name || 'Categoria'),
              code: String(d.code || d.id),
              slug: String(d.slug || d.id),
              level: Number(d.level ?? 1),
              productCount: Number(d.productCount ?? 0),
              isActive: Boolean(d.isActive ?? true),
              attributeTemplates: Array.isArray(d.attributeTemplates)
                ? (d.attributeTemplates as AttributeTemplate[])
                : [],
            });
          }
        });
        setDepartments(depts);
        setCategories(cats);
        setExpandedDeptIds((prev) =>
          prev.length > 0 ? prev : depts.slice(0, 3).map((d) => d.id)
        );
        setSelectedNode((prev) => prev ?? (cats[0] ? { type: 'category', id: cats[0].id } : null));
        setNewCatDeptId((prev) => prev || depts[0]?.id || '');
      },
      () => {
        setDepartments([]);
        setCategories([]);
      }
    );
    return () => unsub();
  }, []);

  const toggleDeptExpand = (deptId: string) => {
    setExpandedDeptIds((prev) =>
      prev.includes(deptId) ? prev.filter((id) => id !== deptId) : [...prev, deptId]
    );
  };

  const selectedDepartment = useMemo(() => {
    if (selectedNode?.type !== 'department') return null;
    return departments.find((d) => d.id === selectedNode.id) ?? null;
  }, [selectedNode, departments]);

  const selectedCategory = useMemo(() => {
    if (selectedNode?.type !== 'category') return null;
    return categories.find((c) => c.id === selectedNode.id) ?? null;
  }, [selectedNode, categories]);

  const filteredDepartments = useMemo(() => {
    const term = treeSearch.trim().toLowerCase();
    if (!term) return departments;
    return departments.filter((d) => {
      const deptMatch =
        d.name.toLowerCase().includes(term) || d.code.toLowerCase().includes(term);
      const hasMatchingCat = categories.some(
        (c) =>
          c.departmentId === d.id &&
          (c.name.toLowerCase().includes(term) || c.code.toLowerCase().includes(term))
      );
      return deptMatch || hasMatchingCat;
    });
  }, [departments, categories, treeSearch]);

  const updateSelectedDepartment = (patch: Partial<DeptNode>) => {
    if (!selectedDepartment) return;
    setDepartments((prev) =>
      prev.map((d) => (d.id === selectedDepartment.id ? { ...d, ...patch } : d))
    );
  };

  const updateSelectedCategory = (patch: Partial<CatNode>) => {
    if (!selectedCategory) return;
    setCategories((prev) =>
      prev.map((c) => (c.id === selectedCategory.id ? { ...c, ...patch } : c))
    );
  };

  const handleAddAttribute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategory || !newAttrName.trim()) return;
    const code = newAttrName
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_');

    const nextAttrs: AttributeTemplate[] = [
      ...selectedCategory.attributeTemplates,
      {
        code,
        name: newAttrName.trim(),
        unit: newAttrUnit.trim(),
        isFilterable: true,
        showInParametricTable: true,
      },
    ];
    updateSelectedCategory({ attributeTemplates: nextAttrs });
    setNewAttrName('');
    setNewAttrUnit('');
    toast.success(`Atributo "${newAttrName.trim()}" adicionado à categoria`);
  };

  const toSlug = (val: string) =>
    val
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const computedSlug = slugManuallyEdited ? toSlug(newEntitySlug) : toSlug(newEntityName);
  const selectedParentDept = departments.find((d) => d.id === newCatDeptId) ?? departments[0];
  const previewPath =
    createModal === 'department'
      ? `/catalogo/${computedSlug || 'departamento'}`
      : `/catalogo/${selectedParentDept?.slug || 'departamento'}/${computedSlug || 'categoria'}`;

  const openCreateDrawer = (type: 'department' | 'category') => {
    setCreateModal(type);
    setNewEntityName('');
    setNewEntityCode('');
    setNewEntitySlug('');
    setSlugManuallyEdited(false);
    setNewCatLevel(1);
    setNewEntityActive(true);
    setNewCatTemplates([]);
    setDraftAttrName('');
    setDraftAttrUnit('');
    setDraftAttrFilterable(true);
    setDraftAttrTable(true);
  };

  const handleAddDraftTemplate = () => {
    if (!draftAttrName.trim()) return;
    const code = toSlug(draftAttrName).replace(/-/g, '_');
    setNewCatTemplates((prev) => [
      ...prev,
      {
        code,
        name: draftAttrName.trim(),
        unit: draftAttrUnit.trim(),
        isFilterable: draftAttrFilterable,
        showInParametricTable: draftAttrTable,
      },
    ]);
    setDraftAttrName('');
    setDraftAttrUnit('');
  };

  const handleCreateEntity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntityName.trim()) return;
    const finalSlug = computedSlug || toSlug(newEntityName);
    setSavingEntity(true);

    try {
      if (createModal === 'department') {
        const code = newEntityCode.trim().toUpperCase() || `DEPT-${departments.length + 1}`;
        const id = await categoriesRepo.create({
          nodeType: 'department',
          code,
          name: newEntityName.trim(),
          slug: finalSlug,
          sectionType: newDeptSectionType,
          categoryCount: 0,
          productCount: 0,
          isActive: newEntityActive,
        });
        setExpandedDeptIds((prev) => [...prev, id]);
        setSelectedNode({ type: 'department', id });
        toast.success(`Departamento "${newEntityName.trim()}" criado no Firestore!`);
      } else if (createModal === 'category') {
        if (!selectedParentDept) {
          toast.error('Crie um Departamento antes de criar uma Categoria.');
          return;
        }
        const code = newEntityCode.trim().toUpperCase() || `CAT-${categories.length + 1}`;
        const id = await categoriesRepo.create({
          nodeType: 'category',
          code,
          departmentId: selectedParentDept.id,
          departmentName: selectedParentDept.name,
          name: newEntityName.trim(),
          slug: finalSlug,
          level: newCatLevel,
          productCount: 0,
          isActive: newEntityActive,
          attributeTemplates: newCatTemplates,
        });
        await categoriesRepo.update(selectedParentDept.id, {
          categoryCount: selectedParentDept.categoryCount + 1,
        });
        if (!expandedDeptIds.includes(selectedParentDept.id)) {
          setExpandedDeptIds((prev) => [...prev, selectedParentDept.id]);
        }
        setSelectedNode({ type: 'category', id });
        toast.success(`Categoria "${newEntityName.trim()}" vinculada a ${selectedParentDept.name}!`);
      }

      setCreateModal(null);
    } catch (err) {
      toast.error('Erro ao salvar no Firestore', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setSavingEntity(false);
    }
  };

  return (
    <AdminShell
      title="Departamentos, Categorias e Filtros"
      subtitle="Organize os setores da loja e defina as características técnicas usadas nos filtros"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateDrawer('department')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 text-zinc-200 hover:bg-zinc-800 text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>Departamento</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateDrawer('category')}
            disabled={departments.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-extrabold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Categoria</span>
          </button>
        </div>
      }
    >
      <div className="max-w-[1600px] mx-auto">
        {departments.length === 0 && categories.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Nenhum Departamento ou Categoria encontrado no Firestore
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Crie seu primeiro Departamento ou Categoria acima para estruturar o catálogo.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Coluna Esquerda: Árvore Hierárquica Departamento -> Categorias (5 cols) */}
            <div className="lg:col-span-5 bg-zinc-950 border border-zinc-800/90 rounded-xl flex flex-col max-h-[calc(100vh-150px)]">
              <div className="p-3.5 border-b border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <FolderTree className="w-4 h-4 text-amber-400" />
                    Árvore de Departamentos ({departments.length})
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    {categories.length} categorias
                  </span>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={treeSearch}
                    onChange={(e) => setTreeSearch(e.target.value)}
                    placeholder="Filtrar departamento ou categoria..."
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
                {filteredDepartments.map((dept) => {
                  const isExpanded = expandedDeptIds.includes(dept.id);
                  const isDeptSelected =
                    selectedNode?.type === 'department' && selectedNode.id === dept.id;
                  const deptCats = categories.filter((c) => c.departmentId === dept.id);

                  return (
                    <div key={dept.id} className="space-y-1">
                      <div
                        className={cn(
                          'flex items-center justify-between px-2.5 py-2 rounded-lg border transition cursor-pointer',
                          isDeptSelected
                            ? 'bg-amber-500/15 border-amber-500/40 text-white'
                            : 'bg-zinc-900/60 border-zinc-800/80 text-zinc-200 hover:border-zinc-700'
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleDeptExpand(dept.id);
                            }}
                            className="p-0.5 text-zinc-400 hover:text-white cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <div
                            onClick={() => setSelectedNode({ type: 'department', id: dept.id })}
                            className="min-w-0 flex-1"
                          >
                            <div className="text-xs font-bold truncate flex items-center gap-1.5">
                              <span>{dept.name}</span>
                              {!dept.isActive && (
                                <span className="text-[9px] px-1 rounded bg-rose-500/20 text-rose-300">
                                  Oculto
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] font-mono text-zinc-500 truncate">
                              {dept.code} • {deptCats.length} cat. • {dept.sectionType}
                            </div>
                          </div>
                        </div>

                        <span className="text-[10px] font-mono font-bold text-amber-300 bg-zinc-950 border border-zinc-800 px-2 py-0.5 rounded-full shrink-0">
                          {dept.productCount.toLocaleString('pt-BR')} SKUs
                        </span>
                      </div>

                      {isExpanded && (
                        <div className="pl-6 space-y-1">
                          {deptCats.length === 0 ? (
                            <p className="text-[11px] text-zinc-600 px-2 py-1 italic">
                              Nenhuma categoria vinculada
                            </p>
                          ) : (
                            deptCats.map((cat) => {
                              const isCatSelected =
                                selectedNode?.type === 'category' && selectedNode.id === cat.id;
                              return (
                                <button
                                  key={cat.id}
                                  type="button"
                                  onClick={() => setSelectedNode({ type: 'category', id: cat.id })}
                                  className={cn(
                                    'w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition cursor-pointer',
                                    isCatSelected
                                      ? 'bg-amber-500/20 border-amber-500/40 text-white'
                                      : 'bg-zinc-950 border-zinc-800/70 text-zinc-300 hover:bg-zinc-900'
                                  )}
                                >
                                  <div className="min-w-0 pr-2">
                                    <div className="text-xs font-semibold truncate">{cat.name}</div>
                                    <div className="text-[10px] font-mono text-zinc-500">
                                      {cat.attributeTemplates.length} atributos paramétricos
                                    </div>
                                  </div>
                                  <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                                    {cat.productCount.toLocaleString('pt-BR')}
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Coluna Direita: Painel de Edição do Nó Selecionado (7 cols) */}
            <div className="lg:col-span-7 bg-zinc-950 border border-zinc-800/90 rounded-xl p-5">
              {selectedDepartment ? (
                <div className="space-y-5">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        Departamento (Nível 1)
                      </span>
                      <h2 className="text-base font-black text-white">{selectedDepartment.name}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await categoriesRepo.update(selectedDepartment.id, {
                          name: selectedDepartment.name,
                          code: selectedDepartment.code,
                          slug: selectedDepartment.slug,
                          sectionType: selectedDepartment.sectionType,
                          isActive: selectedDepartment.isActive,
                        });
                        toast.success(`Departamento "${selectedDepartment.name}" salvo no Firestore!`);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Salvar Alterações</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300 block">
                        Nome do Departamento
                      </label>
                      <input
                        type="text"
                        value={selectedDepartment.name}
                        onChange={(e) => updateSelectedDepartment({ name: e.target.value })}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300 block">
                        Código Interno
                      </label>
                      <input
                        type="text"
                        value={selectedDepartment.code}
                        onChange={(e) => updateSelectedDepartment({ code: e.target.value })}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300 block">
                        Slug da URL Pública
                      </label>
                      <input
                        type="text"
                        value={selectedDepartment.slug}
                        onChange={(e) => updateSelectedDepartment({ slug: e.target.value })}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-300 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300 block">
                        Section Type (Seção da Loja)
                      </label>
                      <SelectDropdown
                        value={selectedDepartment.sectionType}
                        onChange={(val) => updateSelectedDepartment({ sectionType: val })}
                        className="w-full"
                        buttonClassName="w-full min-w-0 normal-case font-medium"
                        options={
                          SECTION_TYPE_OPTIONS.some(
                            (o) => o.value === selectedDepartment.sectionType
                          )
                            ? SECTION_TYPE_OPTIONS
                            : [
                                ...SECTION_TYPE_OPTIONS,
                                {
                                  value: selectedDepartment.sectionType,
                                  label: selectedDepartment.sectionType,
                                },
                              ]
                        }
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center pt-1">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedDepartment.isActive}
                          onChange={(e) => updateSelectedDepartment({ isActive: e.target.checked })}
                          className="rounded border-zinc-700 bg-zinc-900 text-amber-500"
                        />
                        <span>Visível no Mega-Menu da Loja</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-2">
                    <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-4">
                      <span className="text-[10px] uppercase font-bold text-zinc-400">
                        Categorias Vinculadas
                      </span>
                      <p className="text-2xl font-black font-mono text-white mt-1">
                        {selectedDepartment.categoryCount}
                      </p>
                    </div>
                    <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-4">
                      <span className="text-[10px] uppercase font-bold text-zinc-400">
                        Volume Total de SKUs
                      </span>
                      <p className="text-2xl font-black font-mono text-amber-400 mt-1">
                        {selectedDepartment.productCount.toLocaleString('pt-BR')}
                      </p>
                    </div>
                  </div>
                </div>
              ) : selectedCategory ? (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        {selectedCategory.departmentName} › Categoria
                      </span>
                      <h2 className="text-base font-black text-white">{selectedCategory.name}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        toast.success(`Categoria "${selectedCategory.name}" salva!`, {
                          description:
                            'Filtros facetados e colunas paramétricas sincronizados.',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Salvar Categoria</span>
                    </button>
                  </div>

                  {/* Abas da Categoria */}
                  <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setCategoryTab('atributos')}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition cursor-pointer',
                        categoryTab === 'atributos'
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      )}
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Atributos Paramétricos ({selectedCategory.attributeTemplates.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryTab('dados')}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition cursor-pointer',
                        categoryTab === 'dados'
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      )}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Dados Gerais & SEO</span>
                    </button>
                  </div>

                  {categoryTab === 'dados' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-zinc-300 block">
                          Nome da Categoria
                        </label>
                        <input
                          type="text"
                          value={selectedCategory.name}
                          onChange={(e) => updateSelectedCategory({ name: e.target.value })}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-zinc-300 block">
                          Código da Categoria
                        </label>
                        <input
                          type="text"
                          value={selectedCategory.code}
                          onChange={(e) => updateSelectedCategory({ code: e.target.value })}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-zinc-300 block">
                          Departamento Pai
                        </label>
                        <select
                          value={selectedCategory.departmentId}
                          onChange={(e) => {
                            const nextDept = departments.find((d) => d.id === e.target.value);
                            if (!nextDept) return;
                            updateSelectedCategory({
                              departmentId: nextDept.id,
                              departmentName: nextDept.name,
                            });
                          }}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200"
                        >
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-zinc-300 block">
                          Slug da URL
                        </label>
                        <input
                          type="text"
                          value={selectedCategory.slug}
                          onChange={(e) => updateSelectedCategory({ slug: e.target.value })}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-300"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-xs text-zinc-400">
                        Defina os atributos técnicos que serão herdados por todos os{' '}
                        <strong className="text-white font-mono">
                          {selectedCategory.productCount.toLocaleString('pt-BR')} SKUs
                        </strong>{' '}
                        desta categoria e exibidos como filtros e colunas paramétricas na loja.
                      </p>

                      {/* Adicionar Novo Atributo */}
                      <form onSubmit={handleAddAttribute} className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={newAttrName}
                          onChange={(e) => setNewAttrName(e.target.value)}
                          placeholder="Nome do atributo (ex: Grau de Proteção IP, Rosca...)"
                          className="flex-1 min-w-[200px] bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                        />
                        <input
                          type="text"
                          value={newAttrUnit}
                          onChange={(e) => setNewAttrUnit(e.target.value)}
                          placeholder="Unid. (mm, VDC, bar)"
                          className="w-36 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Adicionar</span>
                        </button>
                      </form>

                      {/* Lista de Atributos */}
                      <div className="border border-zinc-800 rounded-lg overflow-hidden">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-zinc-900 text-[10px] uppercase text-zinc-400">
                            <tr>
                              <th className="py-2.5 px-3">Atributo / Chave</th>
                              <th className="py-2.5 px-2">Unidade</th>
                              <th className="py-2.5 px-2 text-center">
                                <span className="inline-flex items-center gap-1">
                                  <Filter className="w-3 h-3" /> Filtro Vitrine
                                </span>
                              </th>
                              <th className="py-2.5 px-2 text-center">
                                <span className="inline-flex items-center gap-1">
                                  <Table2 className="w-3 h-3" /> Coluna Paramétrica
                                </span>
                              </th>
                              <th className="py-2.5 px-2 text-right">Remover</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-800/70">
                            {selectedCategory.attributeTemplates.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="py-8 text-center text-zinc-500">
                                  Nenhum atributo técnico configurado para esta categoria.
                                </td>
                              </tr>
                            ) : (
                              selectedCategory.attributeTemplates.map((attr, idx) => (
                                <tr key={attr.code} className="hover:bg-zinc-900/40">
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-white">{attr.name}</div>
                                    <div className="text-[10px] font-mono text-zinc-500">
                                      {attr.code}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-2 font-mono text-zinc-300">
                                    {attr.unit || '—'}
                                  </td>
                                  <td className="py-2.5 px-2 text-center">
                                    <input
                                      type="checkbox"
                                      checked={attr.isFilterable}
                                      onChange={(e) => {
                                        const next = [...selectedCategory.attributeTemplates];
                                        next[idx] = { ...next[idx], isFilterable: e.target.checked };
                                        updateSelectedCategory({ attributeTemplates: next });
                                      }}
                                      className="rounded border-zinc-700 bg-zinc-900 text-amber-500 cursor-pointer"
                                    />
                                  </td>
                                  <td className="py-2.5 px-2 text-center">
                                    <input
                                      type="checkbox"
                                      checked={attr.showInParametricTable}
                                      onChange={(e) => {
                                        const next = [...selectedCategory.attributeTemplates];
                                        next[idx] = {
                                          ...next[idx],
                                          showInParametricTable: e.target.checked,
                                        };
                                        updateSelectedCategory({ attributeTemplates: next });
                                      }}
                                      className="rounded border-zinc-700 bg-zinc-900 text-emerald-500 cursor-pointer"
                                    />
                                  </td>
                                  <td className="py-2.5 px-2 text-right">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = selectedCategory.attributeTemplates.filter(
                                          (_, i) => i !== idx
                                        );
                                        updateSelectedCategory({ attributeTemplates: next });
                                      }}
                                      className="text-zinc-500 hover:text-rose-400 p-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-72 flex flex-col items-center justify-center text-center text-xs text-zinc-500">
                  <Eye className="w-7 h-7 text-zinc-700 mb-2" />
                  <p>Selecione um Departamento ou Categoria na árvore ao lado para editar.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* SideDrawer: Criar Novo Departamento ou Categoria (Header + Footer Fixos) */}
      <SideDrawer
        open={Boolean(createModal)}
        onClose={() => setCreateModal(null)}
        title={
          createModal === 'department'
            ? 'Novo Departamento Industrial'
            : 'Nova Categoria Paramétrica'
        }
        subtitle={
          createModal === 'department'
            ? 'Cadastre um setor principal da loja e defina código, slug e visibilidade.'
            : 'Vincule ao departamento pai, defina o path de URL e os atributos técnicos.'
        }
        icon={<Layers className="w-4 h-4" />}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateModal(null)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="create-taxonomy-form"
              disabled={savingEntity}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-extrabold cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{savingEntity ? 'Salvando...' : 'Criar e Salvar'}</span>
            </button>
          </div>
        }
      >
        <form id="create-taxonomy-form" onSubmit={handleCreateEntity} className="space-y-4 text-xs">
          {createModal === 'department' && (
            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Section Type (Seção da Loja)</label>
              <SelectDropdown
                value={newDeptSectionType}
                onChange={setNewDeptSectionType}
                className="w-full"
                buttonClassName="w-full min-w-0 normal-case font-medium"
                options={SECTION_TYPE_OPTIONS}
              />
            </div>
          )}

          {createModal === 'category' && (
            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Departamento Pai *</label>
              <SelectDropdown
                value={newCatDeptId}
                onChange={setNewCatDeptId}
                placeholder="Selecione o departamento"
                className="w-full"
                buttonClassName="w-full min-w-0 normal-case font-medium"
                options={departments.map((d) => ({
                  value: d.id,
                  label: `${d.name} (${d.code})`,
                }))}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Nome *</label>
              <input
                type="text"
                required
                value={newEntityName}
                onChange={(e) => setNewEntityName(e.target.value)}
                placeholder={
                  createModal === 'department'
                    ? 'Ex: Automação Industrial'
                    : 'Ex: Sensores Indutivos'
                }
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Código Interno *</label>
              <input
                type="text"
                value={newEntityCode}
                onChange={(e) => setNewEntityCode(e.target.value.toUpperCase())}
                placeholder={createModal === 'department' ? 'DEPT-AUT' : 'CAT-SEN-IND'}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-mono text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Slug + Path Visual */}
          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-300 block">Slug (URL amigável)</label>
            <input
              type="text"
              value={slugManuallyEdited ? newEntitySlug : computedSlug}
              onChange={(e) => {
                setSlugManuallyEdited(true);
                setNewEntitySlug(e.target.value);
              }}
              placeholder="ex: sensores-indutivos"
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-mono text-zinc-100 focus:outline-none focus:border-amber-500"
            />
            <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase font-bold text-zinc-500">Path na Loja</span>
              <code className="text-[11px] font-mono text-amber-300 truncate">{previewPath}</code>
            </div>
          </div>

          {createModal === 'category' && (
            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Nível Hierárquico</label>
              <input
                type="number"
                min={1}
                max={5}
                value={newCatLevel}
                onChange={(e) => setNewCatLevel(Math.max(1, Number(e.target.value || 1)))}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 font-mono text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          )}

          {/* Switch Ativo */}
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800">
            <div>
              <p className="font-semibold text-zinc-100">Visível na Vitrine (Ativo)</p>
              <p className="text-[11px] text-zinc-400">
                Exibe este item no mega-menu e filtros públicos.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={newEntityActive}
              onClick={() => setNewEntityActive((v) => !v)}
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors',
                newEntityActive
                  ? 'bg-amber-500 border-amber-400'
                  : 'bg-zinc-950 border-zinc-700'
              )}
            >
              <span
                className={cn(
                  'pointer-events-none inline-block h-4.5 w-4.5 rounded-full transition-transform mt-0.5',
                  newEntityActive ? 'translate-x-5.5 bg-zinc-950' : 'translate-x-0.5 bg-zinc-400'
                )}
              />
            </button>
          </div>

          {/* Atributos Paramétricos iniciais (para Categoria) */}
          {createModal === 'category' && (
            <div className="space-y-3 pt-2 border-t border-zinc-800">
              <p className="font-bold text-amber-400 uppercase tracking-wider text-[11px]">
                Atributos Paramétricos Iniciais ({newCatTemplates.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={draftAttrName}
                  onChange={(e) => setDraftAttrName(e.target.value)}
                  placeholder="Ex: Tensão de Operação"
                  className="sm:col-span-2 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white"
                />
                <input
                  type="text"
                  value={draftAttrUnit}
                  onChange={(e) => setDraftAttrUnit(e.target.value)}
                  placeholder="Unidade (V, mm)"
                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 font-mono text-white"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 text-[11px] text-zinc-300">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftAttrFilterable}
                      onChange={(e) => setDraftAttrFilterable(e.target.checked)}
                      className="accent-amber-500"
                    />
                    Filtro facetado
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftAttrTable}
                      onChange={(e) => setDraftAttrTable(e.target.checked)}
                      className="accent-amber-500"
                    />
                    Tabela paramétrica
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleAddDraftTemplate}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-300 font-bold cursor-pointer"
                >
                  + Adicionar Atributo
                </button>
              </div>

              {newCatTemplates.length > 0 && (
                <div className="space-y-1.5">
                  {newCatTemplates.map((tpl, idx) => (
                    <div
                      key={`${tpl.code}-${idx}`}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-900/70 border border-zinc-800"
                    >
                      <span className="text-zinc-200 font-semibold">
                        {tpl.name}{' '}
                        {tpl.unit && (
                          <span className="text-amber-400 font-mono">({tpl.unit})</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setNewCatTemplates((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-rose-400 hover:text-rose-300 text-[11px] cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>
      </SideDrawer>
    </AdminShell>
  );
}
