export type MediaType =
  | 'image'
  | 'video'
  | 'pdf'
  | 'spreadsheet'
  | 'document'
  | 'other';

export type MediaVisibility = 'public' | 'private';

export interface MediaAsset {
  id: string;
  name: string;
  originalFileName: string;
  url: string;
  storagePath: string;
  mimeType: string;
  mediaType: MediaType;
  sizeBytes: number;
  visibility: MediaVisibility;
  folder: string;
  uploadedByEmail: string;
  uploadedByRole?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StorageTypeBreakdown {
  count: number;
  bytes: number;
}

export interface StorageMetrics {
  totalCount: number;
  totalBytes: number;
  publicCount: number;
  publicBytes: number;
  privateCount: number;
  privateBytes: number;
  byType: Record<MediaType, StorageTypeBreakdown>;
}

export const MEDIA_TYPE_LABELS: Record<MediaType, string> = {
  image: 'Imagem',
  video: 'Vídeo',
  pdf: 'PDF',
  spreadsheet: 'Planilha',
  document: 'Documento',
  other: 'Outro',
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  return `${value >= 100 || exp === 0 ? value.toFixed(0) : value.toFixed(2)} ${units[exp]}`;
}

export function detectMediaType(mimeType: string, fileName: string): MediaType {
  const mime = (mimeType || '').toLowerCase();
  const ext = (fileName.split('.').pop() || '').toLowerCase();

  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif'].includes(ext)) {
    return 'image';
  }
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'avi', 'mkv'].includes(ext)) {
    return 'video';
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  if (
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime === 'text/csv' ||
    ['xlsx', 'xls', 'csv', 'ods'].includes(ext)
  ) {
    return 'spreadsheet';
  }
  if (
    mime.includes('word') ||
    mime.includes('document') ||
    mime.startsWith('text/') ||
    ['doc', 'docx', 'txt', 'rtf', 'odt', 'md'].includes(ext)
  ) {
    return 'document';
  }
  return 'other';
}
