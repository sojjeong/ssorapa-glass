import { z } from 'zod';

export const pieceIdSchema = z.enum([
  'ruby',
  'amber',
  'sapphire',
  'opal-square',
  'opal-triangle',
  'crystal',
  'obsidian',
]);

export const piecePlacementSchema = z.object({
  pieceId: pieceIdSchema,
  x: z.number().int().min(0).max(9),
  y: z.number().int().min(0).max(7),
  rot: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  flip: z.boolean(),
});

export const gameModeSchema = z.enum(['basic', 'crystal', 'obsidian', 'both']);
export const difficultySchema = z.enum(['easy', 'medium', 'hard']);
export const questionKindSchema = z.enum(['beam-exit', 'beam-bounce']);

export const loginIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_]{4,20}$/, '아이디는 영문, 숫자, 밑줄(_) 4~20자로 입력해 주세요.');

export const nicknameSchema = z
  .string()
  .trim()
  .min(2, '닉네임은 2~16자로 입력해 주세요.')
  .max(16, '닉네임은 2~16자로 입력해 주세요.');

export const passwordSchema = z
  .string()
  .min(6, '패스워드는 6자 이상 입력해 주세요.')
  .max(72, '패스워드는 72자 이하로 입력해 주세요.');

export const signupSchema = z.object({
  loginId: loginIdSchema,
  password: passwordSchema,
  nickname: nicknameSchema,
});

export const loginSchema = z.object({
  loginId: loginIdSchema,
  password: z.string().min(1, '패스워드를 입력해 주세요.'),
});

export const resetPasswordSchema = z.object({
  loginId: loginIdSchema,
  nickname: nicknameSchema,
  newPassword: passwordSchema,
});

export const createRoomSchema = z.object({
  difficulty: difficultySchema.default('medium'),
  mode: gameModeSchema.default('basic'),
  maxPlayers: z.number().int().min(2).max(5).default(4),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type CreateRoomInput = z.infer<typeof createRoomSchema>;

export function loginIdToInternalEmail(loginId: string): string {
  return `${loginId.trim().toLowerCase()}@id.ssorapa.app`;
}
