import { apiRequest, clearAuthToken, getAuthToken, setAuthToken } from './apiClient';
import { normalizeUser } from './normalizers';
import {
  clearTabSession,
  debugSessionLog,
  getOrCreateTabSecret,
  readStoredTabSession,
  revokeSessionOnServer,
} from './sessionSecurity';

export function isAuthenticated() {
  return Boolean(getAuthToken());
}

export async function getCurrentUser() {
  if (!getAuthToken()) return { user: null, authError: null };
  try {
    const res = await apiRequest('/auth/me');
    return { user: normalizeUser(res.data?.user), authError: null };
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      clearAuthToken();
      return {
        user: null,
        authError: {
          status: err.status,
          code: err.code || 'SESSION_EXPIRED',
          message: err.message || 'Your session has expired. Please sign in again.',
        },
      };
    }
    return { user: null, authError: null };
  }
}

export async function updateCurrentUserProfile(updates = {}) {
  const payload = {};

  if (updates.name !== undefined) payload.name = String(updates.name).trim();
  if (updates.email !== undefined) payload.email = String(updates.email).trim().toLowerCase();
  if (updates.mobile !== undefined) {
    payload.mobile = updates.mobile ? String(updates.mobile).replace(/\D/g, '') : '';
  }
  if (updates.avatar !== undefined || updates.profileImage !== undefined) {
    payload.avatar = updates.avatar ?? updates.profileImage ?? '';
  }
  if (updates.headline !== undefined || updates.title !== undefined) {
    payload.headline = updates.headline ?? updates.title ?? '';
  }
  if (updates.bio !== undefined) payload.bio = updates.bio;
  if (updates.location !== undefined) payload.location = updates.location;
  if (updates.hourlyRate !== undefined) {
    payload.hourlyRate = String(updates.hourlyRate);
  }
  if (updates.responseTime !== undefined) payload.responseTime = updates.responseTime;
  if (updates.skills !== undefined) payload.skills = updates.skills;
  if (updates.services !== undefined) {
    payload.services = (updates.services || []).map((srv) =>
      typeof srv === 'string'
        ? { title: srv, price: Number(updates.hourlyRate) || 150, duration: '60 min Consultation' }
        : srv
    );
  }
  if (updates.experience !== undefined) payload.experience = updates.experience;
  if (updates.education !== undefined) payload.education = updates.education;
  if (updates.certifications !== undefined) payload.certifications = updates.certifications;
  if (updates.portfolio !== undefined) payload.portfolio = updates.portfolio;
  if (updates.preferences !== undefined) payload.preferences = updates.preferences;
  if (updates.resumeProfile !== undefined) payload.resumeProfile = updates.resumeProfile;
  if (updates.savedThoughts !== undefined) payload.savedThoughts = updates.savedThoughts;
  if (updates.savedJobIds !== undefined) payload.savedJobIds = updates.savedJobIds;
  if (updates.mutedThoughtIds !== undefined) payload.mutedThoughtIds = updates.mutedThoughtIds;
  if (updates.assessmentPassed !== undefined) {
    payload.assessmentPassed = Boolean(updates.assessmentPassed);
  }
  if (updates.assessmentScore !== undefined) {
    payload.assessmentScore = String(updates.assessmentScore);
  }
  if (updates.isVerified !== undefined) {
    payload.isVerified = Boolean(updates.isVerified);
  }

  const res = await apiRequest('/auth/me', {
    method: 'PATCH',
    body: payload,
  });

  return normalizeUser(res.data?.user);
}

export function redirectByRole(role) {
  if (role === 'consultant' || role === 'admin') {
    return 'browse_thoughts';
  }
  return 'chat';
}

export async function registerUser(userData) {
  const normalizedEmail = (userData.email || '').trim().toLowerCase();
  const cleanMobile = (userData.mobile || '').trim().replace(/\D/g, '');

  if (!userData.name || !userData.name.trim()) {
    return { success: false, error: 'Full name is required.' };
  }
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    return { success: false, error: 'A valid email address is required.' };
  }
  if (cleanMobile && (cleanMobile.length < 10 || cleanMobile.length > 15)) {
    return { success: false, error: 'Mobile number must be between 10 and 15 digits.' };
  }
  if (!userData.password || userData.password.length < 6) {
    return { success: false, error: 'Password must be at least 6 characters in length.' };
  }
  const role = userData.role || 'client';
  if (!['user', 'client', 'consultant'].includes(role)) {
    return { success: false, error: 'Please select an account type (Client or Consultant).' };
  }

  const payload = {
    name: userData.name.trim(),
    email: normalizedEmail,
    password: userData.password,
    role,
  };

  if (cleanMobile) payload.mobile = cleanMobile;
  if (userData.headline || userData.title) {
    payload.headline = userData.headline || userData.title;
  }
  if (userData.bio) payload.bio = userData.bio;
  if (userData.location) payload.location = userData.location;
  if (userData.hourlyRate !== undefined) payload.hourlyRate = String(userData.hourlyRate);
  if (Array.isArray(userData.skills) && userData.skills.length > 0) {
    payload.skills = userData.skills;
  }
  if (Array.isArray(userData.services) && userData.services.length > 0) {
    payload.services = userData.services;
  }
  if (userData.avatar || userData.profileImage) {
    payload.avatar = userData.avatar || userData.profileImage;
  }

  try {
    const tabSecret = getOrCreateTabSecret();
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: { ...payload, tabSecret },
      headers: tabSecret ? { 'X-Tab-Secret': tabSecret } : {},
      skipAuth: true,
    });

    const token = res.data?.token;
    const session = res.data?.session;
    const user = normalizeUser(res.data?.user);

    if (token && session?.sid) {
      setAuthToken(token, {
        sid: session.sid,
        expiresAt: session.expiresAt,
        tabSecret,
        userId: user?.id || null,
      });
    }

    return {
      success: true,
      token,
      session,
      user,
      role: user?.role || role,
      redirectTo: redirectByRole(user?.role || role),
    };
  } catch (err) {
    return {
      success: false,
      error: err.message || 'Registration failed. Please try again.',
    };
  }
}

export async function loginUser(identifier, password) {
  if (!identifier || !identifier.trim()) {
    return { success: false, error: 'Please enter your registered email address or mobile number.' };
  }
  if (!password) {
    return { success: false, error: 'Please enter your password.' };
  }

  try {
    const tabSecret = getOrCreateTabSecret();
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: {
        identifier: identifier.trim(),
        password,
        tabSecret,
      },
      headers: tabSecret ? { 'X-Tab-Secret': tabSecret } : {},
      skipAuth: true,
    });

    const token = res.data?.token;
    const session = res.data?.session;
    const user = normalizeUser(res.data?.user);

    if (token && session?.sid) {
      setAuthToken(token, {
        sid: session.sid,
        expiresAt: session.expiresAt,
        tabSecret,
        userId: user?.id || null,
      });
    }

    return {
      success: true,
      token,
      session,
      user,
      role: user?.role || 'client',
      redirectTo: redirectByRole(user?.role || 'client'),
    };
  } catch (err) {
    return {
      success: false,
      error: err.message || 'Authentication failed. Please check your credentials.',
    };
  }
}

export async function resetUserPassword({ email, mobile, newPassword }) {
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanMobile = (mobile || '').trim().replace(/\D/g, '');

  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { success: false, error: 'Please enter a valid registered email address.' };
  }
  if (cleanMobile.length < 10 || cleanMobile.length > 15) {
    return { success: false, error: 'Please enter your registered 10 to 15 digit mobile number.' };
  }
  if (!newPassword || newPassword.length < 8) {
    return { success: false, error: 'New password must be at least 8 characters long.' };
  }

  try {
    const res = await apiRequest('/auth/reset-password', {
      method: 'POST',
      body: {
        email: cleanEmail,
        mobile: cleanMobile,
        newPassword,
      },
      skipAuth: true,
    });
    return {
      success: true,
      message: res.message || 'Password updated successfully.',
    };
  } catch (err) {
    return {
      success: false,
      error: err.message || 'Could not reset password. Please check your details.',
    };
  }
}

export function logoutUser(reason = 'manual_logout', { useKeepalive = false } = {}) {
  const snapshot = readStoredTabSession();
  clearTabSession({ rotateSecret: true });
  if (snapshot?.sid || snapshot?.token) {
    debugSessionLog('CLIENT_LOGOUT', { sid: snapshot.sid, reason });
    revokeSessionOnServer(snapshot, reason, { useKeepalive });
  }
  return { success: true };
}

const DEMO_CONSULTANT_STORAGE_KEY = 'overthink_demo_consultant_creds';

const DEMO_CONSULTANT_PROFILE = {
  role: 'consultant',
  name: 'Demo Consultant',
  email: 'demo.consultant@overthink.app',
  mobile: '9999900001',
  password: 'DemoConsultant@2026',
  headline: 'Verified Strategy & Tech Consultant (Demo)',
  bio: 'Pre-verified demo consultant account for testing OverThink client submissions, live consultation chat, and solution delivery.',
  location: 'Remote',
  hourlyRate: 150,
  skills: ['System Architecture', 'Career Transition', 'Go-To-Market', 'Product Strategy'],
};

function readStoredDemoConsultantCreds() {
  try {
    const raw = localStorage.getItem(DEMO_CONSULTANT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.email && parsed?.password) return parsed;
  } catch {
    return null;
  }
  return null;
}

function saveStoredDemoConsultantCreds(creds) {
  try {
    localStorage.setItem(
      DEMO_CONSULTANT_STORAGE_KEY,
      JSON.stringify({
        email: creds.email,
        mobile: creds.mobile,
        password: creds.password,
      })
    );
  } catch {
    // Ignore storage errors in restricted browsers
  }
}

export async function loginDemoConsultantAccount() {
  const stored = readStoredDemoConsultantCreds();
  const baseCreds = stored || {
    email: DEMO_CONSULTANT_PROFILE.email,
    mobile: DEMO_CONSULTANT_PROFILE.mobile,
    password: DEMO_CONSULTANT_PROFILE.password,
  };

  let authRes = await loginUser(baseCreds.email, baseCreds.password);

  if (!authRes?.success) {
    authRes = await registerUser({
      ...DEMO_CONSULTANT_PROFILE,
      email: baseCreds.email,
      mobile: baseCreds.mobile,
      password: baseCreds.password,
    });

    if (authRes?.success) {
      saveStoredDemoConsultantCreds(baseCreds);
    } else if (/exist|already|duplicate|registered|taken/i.test(authRes?.error || '')) {
      const suffix = `${Date.now().toString(36)}${Math.floor(10 + Math.random() * 90)}`;
      const uniqueCreds = {
        email: `demo.consultant.${suffix}@overthink.app`,
        mobile: `99${String(Math.floor(10000000 + Math.random() * 89999999))}`,
        password: DEMO_CONSULTANT_PROFILE.password,
      };
      authRes = await registerUser({
        ...DEMO_CONSULTANT_PROFILE,
        ...uniqueCreds,
      });
      if (authRes?.success) {
        saveStoredDemoConsultantCreds(uniqueCreds);
      }
    }
  }

  if (!authRes?.success || !authRes?.user) {
    return authRes || { success: false, error: 'Could not open demo consultant session.' };
  }

  let verifiedUser = authRes.user;
  if (!verifiedUser.assessmentPassed || !verifiedUser.isVerified) {
    try {
      const updated = await updateCurrentUserProfile({
        assessmentPassed: true,
        isVerified: true,
        assessmentScore: '10/10',
      });
      if (updated) verifiedUser = updated;
    } catch (err) {
      console.warn('[thinkAuth] Demo consultant verification patch failed:', err.message);
    }
  }

  if (!verifiedUser.assessmentPassed) {
    verifiedUser = { ...verifiedUser, assessmentPassed: true, isVerified: true };
  }

  return {
    ...authRes,
    user: verifiedUser,
    role: verifiedUser.role || 'consultant',
    redirectTo: redirectByRole(verifiedUser.role || 'consultant'),
  };
}
