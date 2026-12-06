require("dotenv").config();

const express = require("express");
const admin = require("firebase-admin");

const requiredEnvironment = ["FIREBASE_PROJECT_ID", "FIREBASE_WEB_API_KEY"];
const missingEnvironment = requiredEnvironment.filter((name) => !process.env[name]);

if (missingEnvironment.length > 0) {
  throw new Error(`Missing required environment variables: ${missingEnvironment.join(", ")}`);
}

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: process.env.FIREBASE_PROJECT_ID,
});

const db = admin.firestore();
const app = express();

app.use(express.json({ limit: "10kb" }));

function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function requireAuthenticatedUser(req, res, next) {
  const authorization = req.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: "A bearer ID token is required." });
  }

  try {
    req.authenticatedUser = await admin.auth().verifyIdToken(match[1]);
    return next();
  } catch (error) {
    if (error.code === "auth/argument-error" || error.code === "auth/id-token-expired" || error.code === "auth/invalid-id-token") {
      return res.status(401).json({ error: "Invalid or expired ID token." });
    }
    return next(error);
  }
}

function getPublicError(error) {
  if (error.code === "auth/email-already-exists") {
    return { status: 409, message: "An account with that email already exists." };
  }
  if (error.code === "auth/invalid-email") {
    return { status: 400, message: "Enter a valid email address." };
  }
  if (error.code === "auth/weak-password") {
    return { status: 400, message: "Password must be at least 6 characters." };
  }
  return null;
}

app.post("/api/auth/register", async (req, res, next) => {
  const { email, password, displayName } = req.body || {};
  if (!isValidEmail(email) || typeof password !== "string" || password.length < 6) {
    return res.status(400).json({ error: "A valid email and password of at least 6 characters are required." });
  }
  if (displayName !== undefined && (typeof displayName !== "string" || displayName.length > 100)) {
    return res.status(400).json({ error: "Display name must be a string of at most 100 characters." });
  }

  let user;
  try {
    user = await admin.auth().createUser({
      email: email.trim(),
      password,
      displayName: displayName ? displayName.trim() : undefined,
    });

    await db.collection("users").doc(user.uid).set({
      email: user.email,
      displayName: user.displayName || "",
      role: "user",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return res.status(201).json({
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || "",
      role: "user",
    });
  } catch (error) {
    if (user) {
      try {
        await admin.auth().deleteUser(user.uid);
      } catch (cleanupError) {
        console.error("Could not remove auth account after profile creation failed:", cleanupError);
      }
    }

    const publicError = getPublicError(error);
    if (publicError) {
      return res.status(publicError.status).json({ error: publicError.message });
    }
    return next(error);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  const { email, password } = req.body || {};
  if (!isValidEmail(email) || typeof password !== "string" || password.length === 0) {
    return res.status(400).json({ error: "A valid email and password are required." });
  }

  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(process.env.FIREBASE_WEB_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, returnSecureToken: true }),
      }
    );
    const result = await response.json();

    if (!response.ok) {
      if (["INVALID_LOGIN_CREDENTIALS", "EMAIL_NOT_FOUND", "INVALID_PASSWORD", "USER_DISABLED"].includes(result.error?.message)) {
        return res.status(401).json({ error: "Invalid email or password." });
      }
      console.error("Firebase sign-in failed:", result.error?.message || response.status);
      return res.status(502).json({ error: "Authentication service is unavailable." });
    }

    const decodedToken = await admin.auth().verifyIdToken(result.idToken);
    return res.json({
      uid: decodedToken.uid,
      email: decodedToken.email,
      role: decodedToken.role === "admin" ? "admin" : "user",
      idToken: result.idToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
    });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/auth/me", async (req, res, next) => {
  const authorization = req.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: "A bearer ID token is required." });
  }

  try {
    const decodedToken = await admin.auth().verifyIdToken(match[1]);
    const profileSnapshot = await db.collection("users").doc(decodedToken.uid).get();
    if (!profileSnapshot.exists) {
      return res.status(404).json({ error: "User profile not found." });
    }

    const profile = profileSnapshot.data();
    return res.json({
      uid: decodedToken.uid,
      email: profile.email,
      displayName: profile.displayName,
      role: decodedToken.role === "admin" ? "admin" : "user",
    });
  } catch (error) {
    if (error.code === "auth/argument-error" || error.code === "auth/id-token-expired" || error.code === "auth/invalid-id-token") {
      return res.status(401).json({ error: "Invalid or expired ID token." });
    }
    return next(error);
  }
});

app.get("/api/users", requireAuthenticatedUser, async (req, res, next) => {
  try {
    const usersSnapshot = await db.collection("users").get();
    const users = usersSnapshot.docs
      .filter((userDocument) => userDocument.id !== req.authenticatedUser.uid)
      .map((userDocument) => {
        const profile = userDocument.data();
        return {
          uid: userDocument.id,
          email: profile.email || "",
          displayName: profile.displayName || "",
        };
      });

    return res.json({ users });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/attendance/today", requireAuthenticatedUser, async (req, res, next) => {
  const date = new Date().toISOString().slice(0, 10);
  const attendanceRef = db.collection("attendance").doc(`${req.authenticatedUser.uid}_${date}`);

  try {
    const attendanceSnapshot = await attendanceRef.get();
    if (!attendanceSnapshot.exists) {
      return res.json({ date, checkedIn: false, checkedInAt: null });
    }

    const attendance = attendanceSnapshot.data();
    return res.json({
      date,
      checkedIn: true,
      checkedInAt: attendance.checkedInAt.toDate().toISOString(),
    });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/attendance/check-in", requireAuthenticatedUser, async (req, res, next) => {
  const date = new Date().toISOString().slice(0, 10);
  const attendanceRef = db.collection("attendance").doc(`${req.authenticatedUser.uid}_${date}`);
  const checkedInAt = admin.firestore.Timestamp.now();

  try {
    await attendanceRef.create({
      uid: req.authenticatedUser.uid,
      date,
      checkedInAt,
    });

    return res.status(201).json({
      date,
      checkedIn: true,
      alreadyCheckedIn: false,
      checkedInAt: checkedInAt.toDate().toISOString(),
    });
  } catch (error) {
    if (error.code === 6 || error.code === "already-exists") {
      const attendanceSnapshot = await attendanceRef.get();
      const attendance = attendanceSnapshot.data();
      return res.json({
        date,
        checkedIn: true,
        alreadyCheckedIn: true,
        checkedInAt: attendance.checkedInAt.toDate().toISOString(),
      });
    }
    return next(error);
  }
});

app.use((error, req, res, next) => {
  console.error("Request failed:", error);
  res.status(500).json({ error: "An unexpected server error occurred." });
});

const port = Number(process.env.PORT) || 3001;
app.listen(port, () => {
  console.log(`TrackIntern backend listening on port ${port}`);
});
