import { getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { userDoc } from './collections';
import type { UserProfile, UserRole } from '@/types/auth';

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(userDoc(uid));
  if (!snap.exists()) return null;
  return snap.data();
}

export interface CreateUserProfileInput {
  uid: string;
  email: string;
  displayName: string;
  role?: UserRole;
  companyId?: string;
  isEmailVerified?: boolean;
}

export async function createUserProfile(
  input: CreateUserProfileInput
): Promise<UserProfile> {
  const now = serverTimestamp();
  const profile: Omit<UserProfile, 'createdAt' | 'updatedAt'> & {
    createdAt: ReturnType<typeof serverTimestamp>;
    updatedAt: ReturnType<typeof serverTimestamp>;
  } = {
    id: input.uid,
    uid: input.uid,
    email: input.email,
    displayName: input.displayName,
    role: input.role ?? 'customer_buyer',
    ...(input.companyId ? { companyId: input.companyId } : {}),
    isEmailVerified: input.isEmailVerified ?? false,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(userDoc(input.uid), profile as unknown as UserProfile);
  return profile as unknown as UserProfile;
}

export async function updateUserProfile(
  uid: string,
  data: Partial<Omit<UserProfile, 'uid' | 'id' | 'createdAt'>>
): Promise<void> {
  await updateDoc(userDoc(uid), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function updateLastLogin(uid: string): Promise<void> {
  await updateDoc(userDoc(uid), {
    lastLoginAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}
