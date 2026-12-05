'use client';

import React from 'react';
import { AdminShell } from '@/components/AdminShell';
import { SiteBuilderShell } from '@/components/site-builder/SiteBuilderShell';

export default function ConteudoSiteBuilderPage() {
  return (
    <AdminShell
      title="Editor Visual do Site"
      subtitle="Personalize tema, seções, textos, imagens e vitrine da loja com preview em tempo real"
    >
      <SiteBuilderShell />
    </AdminShell>
  );
}
