import { z } from 'zod';

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Please enter your registered email address or mobile number.'),
  password: z.string().min(1, 'Please enter your password.'),
});

export const registerStep2Schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter your full name (at least 2 characters).')
    .max(100, 'Your name cannot exceed 100 characters.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.'),
  mobile: z
    .string()
    .refine((val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    }, 'Please enter a valid 10 to 15 digit mobile number.'),
});

export const registerStep3Schema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long.')
      .max(128, 'Password cannot exceed 128 characters.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match. Please re-enter your password.',
    path: ['confirmPassword'],
  });

export const forgotPasswordStep1Schema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter your valid registered email address.'),
  mobile: z
    .string()
    .refine((val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    }, 'Please enter your registered 10 to 15 digit mobile number.'),
});

export const forgotPasswordStep2Schema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters long.')
      .max(128, 'Password cannot exceed 128 characters.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const newThoughtSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, 'Please enter a descriptive title (at least 4 characters).')
    .max(200, 'Title cannot exceed 200 characters.'),
  description: z
    .string()
    .trim()
    .min(10, 'Please provide problem context (at least 10 characters).')
    .max(3000, 'Description cannot exceed 3000 characters.'),
  category: z.string().min(1, 'Please select a category.'),
  urgency: z.enum(['Standard', 'Priority', 'Urgent']),
});

export const profileSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(100, 'Full name cannot exceed 100 characters.'),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  mobile: z
    .string()
    .optional()
    .refine((val) => {
      if (!val || !val.trim()) return true;
      const digits = val.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    }, 'Mobile number must be between 10 and 15 digits.'),
  title: z.string().trim().max(120).optional(),
  location: z.string().trim().max(120).optional(),
  bio: z.string().trim().max(1000).optional(),
});

export const consultantReplySchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, 'Please write a clear, actionable solution for the client.'),
  checklistText: z.string().optional(),
});

export const easyApplyContactSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  phone: z
    .string()
    .refine((val) => val.replace(/\D/g, '').length >= 7, 'Please enter a valid contact phone number.'),
  city: z.string().trim().optional(),
});
