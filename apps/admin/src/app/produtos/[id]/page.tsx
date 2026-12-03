'use client';

import React, { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { ProductEditorForm } from '@/components/products/ProductEditorForm';

function EditProductContent() {
  const params = useParams<{ id: string }>();
  return <ProductEditorForm mode="edit" productId={params?.id} />;
}

export default function EditProductPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 p-6 flex items-center justify-center">
          <div className="w-full max-w-4xl space-y-4 animate-pulse">
            <div className="h-14 bg-zinc-900 border border-zinc-800 rounded-xl" />
            <div className="h-96 bg-zinc-900 border border-zinc-800 rounded-xl" />
          </div>
        </div>
      }
    >
      <EditProductContent />
    </Suspense>
  );
}
