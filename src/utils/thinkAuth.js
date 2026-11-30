import { apiRequest, clearAuthToken, getAuthToken, setAuthToken } from './apiClient';
import { normalizeUser } from './normalizers';

export function isAuthenticated() {
  return Boolean(getAuthToken());
}

export async function getCurrentUser() {
  if (!getAuthToken()) return null;
  try {
    const res = await apiRequest('/auth/me');
    return normalizeUser(res.data?.user);
  } catch (err) {
    if (err.status === 401) {
      clearAuthToken();
    }
    return null;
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
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });

    const token = res.data?.token;
    if (token) {
      setAuthToken(token, true);
    }

    const user = normalizeUser(res.data?.user);

    return {
      success: true,
      token,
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

export async function loginUser(identifier, password, options = {}) {
  const { rememberMe = true } = options;

  if (!identifier || !identifier.trim()) {
    return { success: false, error: 'Please enter your registered email address or mobile number.' };
  }
  if (!password) {
    return { success: false, error: 'Please enter your password.' };
  }

  try {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: {
        identifier: identifier.trim(),
        password,
      },
      skipAuth: true,
    });

    const token = res.data?.token;
    if (token) {
      setAuthToken(token, rememberMe);
    }

    const user = normalizeUser(res.data?.user);

    return {
      success: true,
      token,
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

export function logoutUser() {
  clearAuthToken();
  return { success: true };
}
