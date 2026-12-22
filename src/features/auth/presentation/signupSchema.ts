import { z } from 'zod';

const firebasePasswordSymbols = new Set([
  '^',
  '$',
  '*',
  '.',
  '[',
  ']',
  '{',
  '}',
  '(',
  ')',
  '?',
  '"',
  '!',
  '@',
  '#',
  '%',
  '&',
  '/',
  '\\',
  ',',
  '>',
  '<',
  "'",
  ':',
  ';',
  '|',
  '_',
  '~',
  '`',
  '-',
]);

export const signupPasswordHint =
  'Use pelo menos 8 caracteres, com maiúscula, minúscula, número e símbolo.';

const passwordSchema = z.string().refine(
  (password) =>
    password.length >= 8 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    [...password].some((character) => firebasePasswordSymbols.has(character)),
  signupPasswordHint,
);

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, 'Informe seu nome.'),
    email: z.email('Informe um e-mail válido.'),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirme sua senha.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'As senhas não coincidem.',
    path: ['confirmPassword'],
  });

export type SignupValues = z.infer<typeof signupSchema>;
