import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serviceAccountPath = path.resolve(__dirname, '../firebase-adminsdk.json');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

if (!fs.existsSync(serviceAccountPath)) {
  console.error(`Erro: chave privada não encontrada em ${serviceAccountPath}`);
  process.exit(1);
}

const args = parseArgs(process.argv.slice(2));
const email = args.email || process.env.ADMIN_EMAIL || 'admin@incomtec.com.br';
const password = args.password || process.env.ADMIN_PASSWORD || 'Incomtec@2026!';
const displayName = args.name || process.env.ADMIN_NAME || 'Super Admin';

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

const app = initializeApp({
  credential: cert(serviceAccount),
});

const auth = getAuth(app);
const db = getFirestore(app);

async function main() {
  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    console.log(`Usuário já existe no Firebase Auth: ${userRecord.uid}`);
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      userRecord = await auth.createUser({
        email,
        password,
        displayName,
        emailVerified: true,
      });
      console.log(`Usuário criado no Firebase Auth: ${userRecord.uid}`);
    } else {
      throw err;
    }
  }

  await auth.setCustomUserClaims(userRecord.uid, {
    role: 'super_admin',
    isAdminStaff: true,
  });
  console.log('Custom Claims configuradas: { role: "super_admin", isAdminStaff: true }');

  await db.collection('users').doc(userRecord.uid).set(
    {
      id: userRecord.uid,
      uid: userRecord.uid,
      email,
      displayName,
      role: 'super_admin',
      isEmailVerified: true,
      isActive: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  console.log(`Perfil super_admin gravado em Firestore: users/${userRecord.uid}`);
  console.log(`E-mail: ${email}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Falha ao criar Super Admin:', err?.message || err);
  process.exit(1);
});
