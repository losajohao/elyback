import { Injectable, UnauthorizedException } from '@nestjs/common';
import argon2 from 'argon2';
import type { HashOptions } from 'argon2';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AuthRepository, type LoginCandidate } from './auth.repository.js';

const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_COOKIE_NAME =
  process.env['NODE_ENV'] === 'production'
    ? '__Host-ely_session'
    : 'ely_session';
const ARGON2_OPTIONS: HashOptions = {
  type: 2 as const,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

export interface AuthenticatedIdentity {
  id: string;
  email: string | null;
  fullName: string;
  type: 'student' | 'staff';
  institution?: { id: string; code: string; membershipId: string };
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function identityFrom(candidate: LoginCandidate): AuthenticatedIdentity {
  const identity: AuthenticatedIdentity = {
    id: candidate.userId,
    email: candidate.email,
    fullName: candidate.fullName,
    type: candidate.membershipId === null ? 'staff' : 'student',
  };
  if (
    candidate.membershipId &&
    candidate.institutionCode &&
    candidate.institutionId
  ) {
    identity.institution = {
      id: candidate.institutionId,
      code: candidate.institutionCode,
      membershipId: candidate.membershipId,
    };
  }
  return identity;
}

@Injectable()
export class AuthService {
  private readonly dummyHash = argon2.hash(randomBytes(24), ARGON2_OPTIONS);

  constructor(private readonly repository: AuthRepository) {}

  static get cookieName(): string {
    return SESSION_COOKIE_NAME;
  }

  static get sessionLifetimeMs(): number {
    return SESSION_LIFETIME_MS;
  }

  cookieOptions() {
    return {
      httpOnly: true,
      sameSite: 'strict' as const,
      secure: process.env['NODE_ENV'] === 'production',
      path: '/',
      maxAge: SESSION_LIFETIME_MS,
    };
  }

  async loginStudent(
    institutionCode: string,
    username: string,
    password: string,
  ): Promise<{
    token: string;
    identity: AuthenticatedIdentity;
  }> {
    const candidate = await this.repository.findStudent(
      institutionCode,
      username,
    );
    const passwordMatches = await this.verifyPassword(
      password,
      candidate?.passwordHash ?? null,
    );
    if (
      !candidate ||
      !passwordMatches ||
      !candidate.membershipActive ||
      !candidate.institutionActive ||
      !candidate.hasRequiredRole
    ) {
      throw new UnauthorizedException('Invalid credentials.');
    }
    return this.createSession(candidate, candidate.membershipId);
  }

  async loginStaff(
    email: string,
    password: string,
  ): Promise<{ token: string; identity: AuthenticatedIdentity }> {
    const candidate = await this.repository.findStaff(email.toLowerCase());
    const passwordMatches = await this.verifyPassword(
      password,
      candidate?.passwordHash ?? null,
    );
    if (!candidate || !passwordMatches || !candidate.hasRequiredRole) {
      throw new UnauthorizedException('Invalid credentials.');
    }
    return this.createSession(candidate, null);
  }

  async authenticate(
    token: string | undefined,
  ): Promise<AuthenticatedIdentity> {
    if (!token) {
      throw new UnauthorizedException('Invalid session.');
    }
    const session = await this.repository.findSession(hashToken(token));
    if (
      !session ||
      !session.membershipActive ||
      !session.institutionActive ||
      !session.hasRequiredRole
    ) {
      throw new UnauthorizedException('Invalid session.');
    }
    return {
      id: session.userId,
      email: session.email,
      fullName: session.fullName,
      type: session.membershipId === null ? 'staff' : 'student',
      ...(session.membershipId &&
      session.institutionId &&
      session.institutionCode
        ? {
            institution: {
              id: session.institutionId,
              code: session.institutionCode,
              membershipId: session.membershipId,
            },
          }
        : {}),
    };
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) {
      await this.repository.deleteSession(hashToken(token));
    }
  }

  private async verifyPassword(
    password: string,
    passwordHash: string | null,
  ): Promise<boolean> {
    const hash = passwordHash ?? (await this.dummyHash);
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }

  private async createSession(
    candidate: LoginCandidate,
    membershipId: string | null,
  ) {
    const token = randomBytes(32).toString('base64url');
    await this.repository.createSession(
      randomUUID(),
      candidate.userId,
      membershipId,
      hashToken(token),
      new Date(Date.now() + SESSION_LIFETIME_MS),
    );
    return { token, identity: identityFrom(candidate) };
  }
}
