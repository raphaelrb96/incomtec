import fs from 'node:fs';
import path from 'node:path';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return {};
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  const result = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    result[key] = val;
  }
  return result;
}

const repoRoot = path.resolve(import.meta.dirname, '..');
const env = loadEnvFile(path.join(repoRoot, 'apps', 'admin', '.env.local'));

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && env.GOOGLE_APPLICATION_CREDENTIALS) {
  process.env.GOOGLE_APPLICATION_CREDENTIALS = path.resolve(
    repoRoot,
    'apps',
    'admin',
    env.GOOGLE_APPLICATION_CREDENTIALS
  );
}

initializeApp({
  credential: applicationDefault(),
});

const db = getFirestore('default');

const LIGHT_RUBY_WHITE_PATCH = {
  theme: {
    goldPrimary: '#9b111e',
    goldHover: '#7d0d18',
    goldGradientFrom: '#9b111e',
    goldGradientTo: '#7d0d18',
    surfaceDark: '#ffffff',
    surfaceLight: '#ffffff',
    textPrimary: '#18181b',
    textMuted: '#52525b',
  },
  topbar: {
    bgColor: '#9b111e',
    accentColor: '#ffffff',
  },
  header: {
    bgColor: '#ffffff',
    departmentBarBgColor: '#ffffff',
    accentBorderColor: 'rgba(155, 17, 30, 0.18)',
  },
  hero: {
    backgroundType: 'solid',
    badge: {
      bgColor: 'rgba(155, 17, 30, 0.08)',
      textColor: '#9b111e',
      borderColor: 'rgba(155, 17, 30, 0.25)',
    },
    primaryCta: {
      label: 'Fazer Cotação',
      href: '/cotacoes/nova',
      bgColor: '#9b111e',
      textColor: '#ffffff',
    },
    secondaryCta: {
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
  },
  trustBar: {
    bgColor: '#ffffff',
    borderColor: '#e4e4e7',
  },
  bomCtaBanner: {
    gradientFrom: '#fff1f2',
    gradientTo: '#ffffff',
    primaryButton: {
      bgColor: '#9b111e',
      textColor: '#ffffff',
    },
  },
  howItWorks: {
    bgColor: '#ffffff',
    accentColor: '#9b111e',
  },
  newsletter: {
    bgColor: '#fff1f2',
    accentColor: '#9b111e',
  },
  footer: {
    bgColor: '#ffffff',
  },
  updatedAt: FieldValue.serverTimestamp(),
};

async function run() {
  const docIds = ['site_config_published', 'site_config_draft'];

  for (const docId of docIds) {
    const ref = db.collection('cms').doc(docId);
    const snap = await ref.get();

    if (!snap.exists) {
      console.log(`[SKIP] Documento cms/${docId} não existe ainda.`);
      continue;
    }

    await ref.set(LIGHT_RUBY_WHITE_PATCH, { merge: true });
    console.log(`[OK] cms/${docId} atualizado com a paleta Light + Vermelho Rubi & Branco.`);
  }
}

run()
  .then(() => {
    console.log('Atualização de variáveis de personalização concluída.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Erro ao atualizar cms/site_config:', err);
    process.exit(1);
  });
