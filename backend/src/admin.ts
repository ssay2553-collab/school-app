import * as admin from "firebase-admin";
import { onCall, HttpsError } from "firebase-functions/v2/https";

/**
 * Callable admin helper to delete a user's Auth account and Firestore document.
 * payload: { uid: string }
 * Requires the caller to be authenticated and have an admin claim OR an "admin" role in Firestore.
 */
export const deleteUserAccount = onCall({ invoker: "public" }, async (req) => {
  const auth = req.auth;
  if (!auth) {
    throw new HttpsError("unauthenticated", "Must be logged in to delete an account.");
  }

  const { uid } = req.data || {};
  if (!uid) {
    throw new HttpsError("invalid-argument", "The function must be called with a valid 'uid'.");
  }

  // Check Authorization: Admin Claim or Firestore Role
  const db = admin.firestore();
  const hasAdminClaim = auth.token && (auth.token.admin === true || auth.token.role === "admin");
  let authorized = hasAdminClaim;

  if (!authorized) {
    // Fallback: Check Firestore document for admin role
    const callerDoc = await db.collection("users").doc(auth.uid).get();
    if (callerDoc.exists && (callerDoc.data()?.role === "admin" || callerDoc.data()?.adminRole)) {
      authorized = true;
    }
  }

  if (!authorized) {
    console.warn(`Unauthorized deletion attempt by UID: ${auth.uid} against UID: ${uid}`);
    throw new HttpsError("permission-denied", "Unauthorized: Only administrators can delete accounts.");
  }

  try {
    // 1. Delete Auth Account first - if this fails, we don't proceed to Firestore
    try {
      await admin.auth().deleteUser(uid);
      console.log(`Auth account deleted for UID: ${uid}`);
    } catch (authErr: any) {
      // If user is already gone from Auth, proceed to Firestore cleanup anyway
      if (authErr.code !== 'auth/user-not-found') {
        throw authErr;
      }
      console.log(`User ${uid} not found in Auth, proceeding to delete Firestore doc.`);
    }

    // 2. Delete Firestore User Document
    await db.collection("users").doc(uid).delete();
    console.log(`Firestore document deleted for UID: ${uid}`);

    // 3. Optional: Cleanup sub-collections or references if needed
    // (Could add logic here for chats, notifications, etc.)

    return { status: 200, message: `Successfully deleted user ${uid} from Auth and Firestore.` };
  } catch (error: any) {
    console.error("deleteUserAccount error:", error);
    throw new HttpsError("internal", error.message || "Failed to delete user account.");
  }
});

/**
 * Callable admin helper to update a user's Auth Email.
 */
export const updateUserEmail = onCall(async (req) => {
  const auth = req.auth;
  if (!auth) throw new HttpsError("unauthenticated", "Unauthenticated");

  const { uid, newEmail } = req.data || {};
  if (!uid || !newEmail) throw new HttpsError("invalid-argument", "Missing uid or newEmail");

  const db = admin.firestore();
  const callerDoc = await db.collection("users").doc(auth.uid).get();
  const callerData = callerDoc.data();
  const isSuperAdmin =
    (callerData?.role === "admin" &&
      [
        "proprietor",
        "proprietress",
        "headmaster",
        "headmistress",
        "director",
        "manager",
        "administrator",
        "accountant",
        "bursar",
        "admin",
      ].includes(callerData?.adminRole?.toLowerCase() || ""));
  const hasManageUsers = callerData?.permissions?.["manage-users"] === "full" || isSuperAdmin;

  // Teachers and Staff can also update their own students if they are the class teacher
  let authorized = hasManageUsers;

  if (!authorized && (callerData?.role === "teacher" || callerData?.role === "staff")) {
    const targetUser = await db.collection("users").doc(uid).get();
    const targetData = targetUser.data();
    if (targetUser.exists && targetData?.role === "student") {
      const classId = targetData.classId;
      const isClassTeacher =
        callerData?.classTeacherOf === classId ||
        (Array.isArray(callerData?.classes) && callerData.classes.includes(classId));

      if (isClassTeacher) {
        authorized = true;
      }
    }
  }

  if (!authorized) throw new HttpsError("permission-denied", "Unauthorized");

  try {
    await admin.auth().updateUser(uid, { email: newEmail });
    await db.collection("users").doc(uid).update({ "profile.email": newEmail });
    return { status: 200, message: "Email updated successfully" };
  } catch (error: any) {
    throw new HttpsError("internal", error.message);
  }
});

/**
 * Callable admin helper to update a user's Auth Password.
 * Supports token-based reset by bypassing caller auth if a valid token is provided in the logic.
 * BUT for security, we usually prefer the caller to be the admin.
 * IN THIS CASE: The token-reset.tsx screen calls this.
 * We need a version that can be called by the user themselves IF they have the token.
 */
export const resetUserPasswordWithToken = onCall(async (req) => {
  const { uid, identifier, email, token, newPassword } = req.data || {};
  const cleanToken = (token || "").toString().trim().toUpperCase();

  if (!cleanToken || !newPassword) {
    throw new HttpsError("invalid-argument", "Missing required token or new password.");
  }

  const db = admin.firestore();
  let targetUid = uid;
  let userData: any = null;

  if (targetUid) {
    const userDoc = await db.collection("users").doc(targetUid).get();
    if (userDoc.exists) {
      userData = userDoc.data();
    }
  }

  // If UID was not provided or doc not found, search by identifier, email, or token
  if (!userData) {
    const searchTarget = (identifier || email || "").toString().trim().toLowerCase();
    const usersRef = db.collection("users");
    let querySnap: FirebaseFirestore.QuerySnapshot | null = null;

    if (searchTarget) {
      // 1. Try finding by profile.email
      querySnap = await usersRef
        .where("profile.email", "==", searchTarget)
        .limit(1)
        .get();

      if (querySnap.empty) {
        querySnap = await usersRef
          .where("email", "==", searchTarget)
          .limit(1)
          .get();
      }

      if (querySnap.empty) {
        querySnap = await usersRef
          .where("username", "==", searchTarget)
          .limit(1)
          .get();
      }

      if (querySnap.empty) {
        querySnap = await usersRef
          .where("profile.username", "==", searchTarget)
          .limit(1)
          .get();
      }

      if (querySnap.empty) {
        querySnap = await usersRef
          .where("studentId", "==", searchTarget)
          .limit(1)
          .get();
      }

      if (querySnap.empty) {
        querySnap = await usersRef
          .where("profile.studentId", "==", searchTarget)
          .limit(1)
          .get();
      }
    }

    // 2. If searchTarget failed or wasn't provided, search directly by secretCode, resetPassword, tempPassword, parentLinkCode or signupCode matching cleanToken
    if ((!querySnap || querySnap.empty) && cleanToken) {
      querySnap = await usersRef
        .where("secretCode", "==", cleanToken)
        .limit(1)
        .get();

      if (querySnap.empty) {
        querySnap = await usersRef
          .where("resetPassword", "==", cleanToken)
          .limit(1)
          .get();
      }

      if (querySnap.empty) {
        querySnap = await usersRef
          .where("tempPassword", "==", cleanToken)
          .limit(1)
          .get();
      }

      if (querySnap.empty) {
        querySnap = await usersRef
          .where("parentLinkCode", "==", cleanToken)
          .limit(1)
          .get();
      }

      if (querySnap.empty) {
        querySnap = await usersRef
          .where("signupCode", "==", cleanToken)
          .limit(1)
          .get();
      }
    }

    if (!querySnap || querySnap.empty) {
      throw new HttpsError("not-found", "No account found matching this code or identifier.");
    }

    const matchedDoc = querySnap.docs[0];
    targetUid = matchedDoc.id;
    userData = matchedDoc.data();
  }

  // Verify token against resetPassword, tempPassword, secretCode, signupCode, or parentLinkCode
  const validTokens = [
    userData?.resetPassword,
    userData?.tempPassword,
    userData?.secretCode,
    userData?.signupCode,
    userData?.parentLinkCode,
    userData?.profile?.resetPassword,
    userData?.profile?.tempPassword,
    userData?.profile?.secretCode,
    userData?.profile?.signupCode,
    userData?.profile?.parentLinkCode,
  ]
    .filter(Boolean)
    .map((t: any) => t.toString().trim().toUpperCase());

  if (!validTokens.includes(cleanToken)) {
    throw new HttpsError("permission-denied", "Invalid reset token. Please check your link code.");
  }

  try {
    await admin.auth().updateUser(targetUid, { password: newPassword });
    const userEmail = userData?.profile?.email || userData?.email || "";
    return {
      status: 200,
      message: "Password updated successfully",
      uid: targetUid,
      email: userEmail,
    };
  } catch (error: any) {
    console.error("resetUserPasswordWithToken error:", error);
    throw new HttpsError("internal", error.message);
  }
});

/**
 * Callable admin helper to update a user's Auth Password.
 */
export const updateUserPassword = onCall(async (req) => {
  const auth = req.auth;
  if (!auth) throw new HttpsError("unauthenticated", "Unauthenticated");

  const { uid, newPassword } = req.data || {};
  if (!uid || !newPassword) throw new HttpsError("invalid-argument", "Missing uid or newPassword");

  const db = admin.firestore();
  const callerDoc = await db.collection("users").doc(auth.uid).get();
  const callerData = callerDoc.data();
  const isSuperAdmin =
    (callerData?.role === "admin" &&
      [
        "proprietor",
        "proprietress",
        "headmaster",
        "headmistress",
        "director",
        "manager",
        "administrator",
        "accountant",
        "bursar",
        "admin",
      ].includes(callerData?.adminRole?.toLowerCase() || ""));
  const hasManageUsers = callerData?.permissions?.["manage-users"] === "full" || isSuperAdmin;

  let authorized = hasManageUsers;
  if (!authorized && (callerData?.role === "teacher" || callerData?.role === "staff")) {
    const targetUser = await db.collection("users").doc(uid).get();
    const targetData = targetUser.data();
    if (targetUser.exists && targetData?.role === "student") {
      const classId = targetData.classId;
      const isClassTeacher =
        callerData?.classTeacherOf === classId ||
        (Array.isArray(callerData?.classes) && callerData.classes.includes(classId));

      if (isClassTeacher) {
        authorized = true;
      }
    }
  }

  if (!authorized && callerData?.role === "parent") {
    const parentChildren = callerData?.childrenIds || callerData?.profile?.childrenIds || [];
    if (Array.isArray(parentChildren) && parentChildren.includes(uid)) {
      authorized = true;
    } else {
      const targetUser = await db.collection("users").doc(uid).get();
      const targetData = targetUser.data();
      if (targetUser.exists && targetData?.role === "student") {
        const parentUids = targetData.parentUids || [];
        if (Array.isArray(parentUids) && parentUids.includes(auth.uid)) {
          authorized = true;
        }
      }
    }
  }

  if (!authorized) throw new HttpsError("permission-denied", "Unauthorized");

  try {
    await admin.auth().updateUser(uid, { password: newPassword });
    return { status: 200, message: "Password updated successfully" };
  } catch (error: any) {
    throw new HttpsError("internal", error.message);
  }
});

/**
 * Callable admin helper to delete many documents server-side.
 * payload: { collectionPath: string, docIds: string[] }
 */
export const adminBulkDelete = onCall(async (req) => {
  const auth = req.auth;
  if (!auth) throw new HttpsError("unauthenticated", "Unauthenticated");

  const { collectionPath, docIds } = req.data || {};
  if (!collectionPath || !Array.isArray(docIds) || docIds.length === 0) {
    throw new HttpsError("invalid-argument", "Invalid payload");
  }

  const db = admin.firestore();
  
  // Quick auth check
  const callerDoc = await db.collection("users").doc(auth.uid).get();
  if (!(auth.token?.role === "admin" || callerDoc.data()?.role === "admin")) {
    throw new HttpsError("permission-denied", "Unauthorized");
  }

  try {
    const chunkSize = 450;
    for (let i = 0; i < docIds.length; i += chunkSize) {
      const chunk = docIds.slice(i, i + chunkSize);
      const batch = db.batch();
      chunk.forEach((id: string) =>
        batch.delete(db.doc(`${collectionPath}/${id}`)),
      );
      await batch.commit();
    }
    return { status: 200, message: `Deleted ${docIds.length} documents.` };
  } catch (error) {
    console.error("adminBulkDelete error:", error);
    throw new HttpsError("internal", "Server error");
  }
});
