require("dotenv").config();

const admin = require("firebase-admin");

async function main() {
  const email = process.argv[2];
  if (!email) {
    throw new Error("Usage: npm run set-admin -- user@example.com");
  }
  if (!process.env.FIREBASE_PROJECT_ID) {
    throw new Error("FIREBASE_PROJECT_ID must be set in the environment.");
  }

  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId: process.env.FIREBASE_PROJECT_ID,
  });

  const user = await admin.auth().getUserByEmail(email);
  await admin.auth().setCustomUserClaims(user.uid, { role: "admin" });

  const profile = await admin.firestore().collection("users").doc(user.uid);
  await profile.set(
    {
      email: user.email,
      displayName: user.displayName || "",
      role: "admin",
    },
    { merge: true }
  );

  console.log(`Admin role assigned to ${user.email}. They must sign in again to receive updated claims.`);
}

main().catch((error) => {
  console.error("Could not assign admin role:", error);
  process.exitCode = 1;
});
