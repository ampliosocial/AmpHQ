import { z } from 'zod';

export const UserRoleEnum = z.enum(['super_admin', 'agency_owner', 'manager', 'editor', 'client']);

export const CreateUserSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(50, 'Username cannot exceed 50 characters')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username can only contain letters, numbers, underscores, dashes, and periods'),
  fullName: z.string().optional(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: UserRoleEnum,
});

export type CreateUserFormValues = z.input<typeof CreateUserSchema>;

export const UpdateUserSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
  username: z.string().min(3).optional(),
  fullName: z.string().optional(),
  password: z.string().min(6).optional().or(z.literal('')),
  role: UserRoleEnum.optional(),
});

export type UpdateUserFormValues = z.input<typeof UpdateUserSchema>;
