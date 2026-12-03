import {
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  User,
  Unsubscribe,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import {
  getUserProfile,
  createUserProfile,
  updateLastLogin,
} from '@/lib/firestore/users';
import type { UserProfile, UserRole } from '@/types/auth';

export async function signInWithEmail(
  email: string,
  password: string
): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  await updateLastLogin(credential.user.uid).catch(() => {
    // Non-blocking if profile document does not exist yet
  });
  return credential.user;
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  const credential = await signInWithPopup(auth, provider);
  await updateLastLogin(credential.user.uid).catch(() => {
    // Non-blocking if profile document does not exist yet
  });
  return credential.user;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string,
  role: UserRole = 'customer_buyer',
  companyId?: string
): Promise<UserProfile> {
  const credential = await createUserWithEmailAndPassword(
    auth,
    email,
    password
  );
  await updateProfile(credential.user, { displayName });

  return createUserProfile({
    uid: credential.user.uid,
    email,
    displayName,
    role,
    companyId,
    isEmailVerified: credential.user.emailVerified,
  });
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email);
}

export function subscribeToAuthChanges(
  callback: (user: User | null) => void
): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

/**
 * Resolves the authenticated Firebase User into a Firestore UserProfile
 * and checks if the account is active.
 */
export async function resolveUserSession(
  firebaseUser: User | null
): Promise<UserProfile | null> {
  if (!firebaseUser) return null;

  const profile = await getUserProfile(firebaseUser.uid);
  if (!profile || !profile.isActive) {
    return null;
  }

  return profile;
}
