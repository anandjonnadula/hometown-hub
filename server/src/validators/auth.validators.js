import { z, locationSchema } from './common.js';

export const emailField = z
  .string({ error: 'Please enter your email address' })
  .trim()
  .toLowerCase()
  .min(1, 'Please enter your email address')
  .max(120, 'That email address is too long')
  .pipe(z.email({ error: 'Please enter a valid email address' }));

/** 8-72 characters (bcrypt limit), at least one letter and one number. */
export const passwordField = z
  .string({ error: 'Please enter a password' })
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), {
    message: 'Password must include at least one letter and one number',
  });

export const nameField = z
  .string({ error: 'Please enter your name' })
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(60, 'Name must be at most 60 characters');

export const registerBody = z.object({
  name: nameField,
  email: emailField,
  password: passwordField,
  hometown: locationSchema.optional(),
  currentCity: z.string().trim().max(80, 'Current city must be at most 80 characters').optional(),
});

export const loginBody = z.object({
  email: emailField,
  password: z.string({ error: 'Please enter your password' }).min(1, 'Please enter your password').max(200),
});

export const changePasswordBody = z.object({
  currentPassword: z
    .string({ error: 'Please enter your current password' })
    .min(1, 'Please enter your current password')
    .max(200),
  newPassword: passwordField,
});
