import { doc, getDoc, setDoc, updateDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, auth, handleFirestoreError, OperationType, removeUndefinedFields } from '../firebase/config';
import { AppUser, UserRole, UserStatus, RolePermissions, DEFAULT_ROLE_PERMISSIONS } from '../types/auth';
import { logAuditEvent } from './erpDataService';

export const SUPER_ADMIN_EMAIL = 'furniturelanesindia@gmail.com';

export async function syncUserProfile(firebaseUser: User): Promise<AppUser> {
  const userRef = doc(db, 'users', firebaseUser.uid);
  const now = new Date().toISOString();

  try {
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const existingData = snap.data() as AppUser;
      // Update last login timestamp
      const updateData = removeUndefinedFields({
        lastLoginAt: now,
        photoURL: firebaseUser.photoURL || existingData.photoURL || '',
        displayName: firebaseUser.displayName || existingData.displayName || '',
      });
      await updateDoc(userRef, updateData);
      return {
        ...existingData,
        lastLoginAt: now,
      };
    }

    // Check if user is the bootstrapped Super Admin
    const isOwner = firebaseUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

    // Check if there are any existing pending invites by email
    let assignedRole: UserRole = isOwner ? 'super_admin' : 'sales_executive';
    let assignedStatus: UserStatus = isOwner ? 'active' : 'pending';
    let assignedStoreId: string | undefined = isOwner ? 'store_indiranagar' : undefined;

    if (!isOwner && firebaseUser.email) {
      // Check employee record
      const empQ = query(collection(db, 'employees'), where('email', '==', firebaseUser.email));
      const empSnap = await getDocs(empQ);
      if (!empSnap.empty) {
        const emp = empSnap.docs[0].data();
        assignedRole = emp.role || 'sales_executive';
        assignedStatus = emp.active ? 'active' : 'pending';
        assignedStoreId = emp.storeId || undefined;
      }
    }

    const newUser: AppUser = {
      id: firebaseUser.uid,
      uid: firebaseUser.uid,
      email: firebaseUser.email || '',
      displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
      photoURL: firebaseUser.photoURL || '',
      role: assignedRole,
      assignedStoreId,
      status: assignedStatus,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
      createdBy: isOwner ? 'system_bootstrap' : 'user_login',
    };

    const sanitizedUser = removeUndefinedFields(newUser);
    await setDoc(userRef, sanitizedUser);
    await logAuditEvent(
      'USER_REGISTRATION',
      'User',
      newUser.uid,
      `User ${newUser.email} signed in (Role: ${newUser.role}, Status: ${newUser.status})`,
      newUser.assignedStoreId
    );

    return newUser;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
  }
}

export async function inviteOrUpdateUser(
  email: string,
  role: UserRole,
  storeId?: string,
  displayName?: string
): Promise<void> {
  const now = new Date().toISOString();
  const adminEmail = auth.currentUser?.email || 'admin@elaraliving.in';

  try {
    // Check if user already has an account
    const userQ = query(collection(db, 'users'), where('email', '==', email.trim().toLowerCase()));
    const userSnap = await getDocs(userQ);

    if (!userSnap.empty) {
      const userDoc = userSnap.docs[0];
      const updateData = removeUndefinedFields({
        role,
        assignedStoreId: storeId || undefined,
        status: 'active',
        updatedAt: now,
      });
      await updateDoc(doc(db, 'users', userDoc.id), updateData);
      await logAuditEvent('USER_ROLE_UPDATED', 'User', userDoc.id, `Updated ${email} to role ${role} (active)`, storeId);
    } else {
      // Create invited placeholder user record
      const placeholderId = `invited_${Date.now()}`;
      const invitedUser: AppUser = {
        id: placeholderId,
        uid: placeholderId,
        email: email.trim().toLowerCase(),
        displayName: displayName || email.split('@')[0],
        role,
        assignedStoreId: storeId || undefined,
        status: 'active',
        invitedBy: adminEmail,
        createdAt: now,
        updatedAt: now,
        createdBy: adminEmail,
      };
      await setDoc(doc(db, 'users', placeholderId), removeUndefinedFields(invitedUser));
      await logAuditEvent('USER_INVITED', 'User', placeholderId, `Invited user ${email} as ${role}`, storeId);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'users');
  }
}

export async function toggleUserActivation(userId: string, currentStatus: UserStatus): Promise<void> {
  const newStatus: UserStatus = currentStatus === 'active' ? 'deactivated' : 'active';
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'users', userId), {
      status: newStatus,
      updatedAt: now,
    });
    await logAuditEvent('USER_STATUS_CHANGE', 'User', userId, `Changed status from ${currentStatus} to ${newStatus}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}
