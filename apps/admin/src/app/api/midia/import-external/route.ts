import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { url?: string; fileName?: string };
    const rawUrl = (body.url || '').trim();

    if (!rawUrl || (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://'))) {
      return NextResponse.json(
        { error: 'URL externa inválida para download.' },
        { status: 400 }
      );
    }

    const res = await fetch(rawUrl, {
      headers: {
        'User-Agent': 'INCOMTEC-Catalog-Admin/1.0',
        Accept: 'image/*,*/*;q=0.8',
      },
      redirect: 'follow',
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Falha ao baixar imagem externa (HTTP ${res.status}).` },
        { status: 502 }
      );
    }

    const contentType = res.headers.get('content-type') || 'image/png';
    if (!contentType.startsWith('image/') && !contentType.includes('svg')) {
      return NextResponse.json(
        { error: `O endereço não retornou uma imagem válida (${contentType}).` },
        { status: 400 }
      );
    }

    const buffer = await res.arrayBuffer();
    if (buffer.byteLength === 0) {
      return NextResponse.json(
        { error: 'Arquivo de imagem retornado está vazio.' },
        { status: 400 }
      );
    }

    const ext = contentType.includes('svg')
      ? 'svg'
      : contentType.includes('webp')
        ? 'webp'
        : contentType.includes('jpeg') || contentType.includes('jpg')
          ? 'jpg'
          : 'png';

    const baseName = (body.fileName || 'logo-marca')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const base64 = Buffer.from(buffer).toString('base64');

    return NextResponse.json({
      base64,
      mimeType: contentType.split(';')[0],
      fileName: `${baseName || 'logo-marca'}.${ext}`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Erro interno ao baixar logomarca externa.',
      },
      { status: 500 }
    );
  }
}
