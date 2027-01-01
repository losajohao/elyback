import type { Request } from 'express';
import { AuthService } from './auth.service.js';

export function sessionTokenFromRequest(request: Request): string | undefined {
  const prefix = `${AuthService.cookieName}=`;
  const pair = request.headers.cookie
    ?.split(';')
    .map((value) => value.trim())
    .find((value) => value.startsWith(prefix));
  if (!pair) return undefined;
  try {
    return decodeURIComponent(pair.slice(prefix.length));
  } catch {
    return undefined;
  }
}
