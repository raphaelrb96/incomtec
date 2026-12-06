import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, getApps, getApp, cert, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

function resolveServiceAccountCredential() {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (inlineJson) {
    try {
      return cert(JSON.parse(inlineJson));
    } catch (err) {
      console.error('[firebase-admin] Falha ao parsear FIREBASE_SERVICE_ACCOUNT_KEY:', err);
    }
  }

  const candidatePaths = [
    path.resolve(process.cwd(), 'firebase-adminsdk.json'),
    path.resolve(process.cwd(), 'apps/admin/firebase-adminsdk.json'),
  ];

  for (const filePath of candidatePaths) {
    if (fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
      const raw = fs.readFileSync(/*turbopackIgnore: true*/ filePath, 'utf8');
      return cert(JSON.parse(raw));
    }
  }

  return null;
}

export function getFirebaseAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }

  const credential = resolveServiceAccountCredential();
  if (credential) {
    return initializeApp({ credential });
  }

  // Fallback para Application Default Credentials (Firebase App Hosting / Cloud Run)
  return initializeApp();
}

export function getAdminAuth(): Auth {
  return getAuth(getFirebaseAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getFirebaseAdminApp(), 'default');
}
