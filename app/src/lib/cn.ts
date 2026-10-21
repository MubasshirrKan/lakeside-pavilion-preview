import { clsx, type ClassValue } from 'clsx';

/** Class name joiner (clsx). */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
