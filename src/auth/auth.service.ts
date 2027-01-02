import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import {
  AuthRepository,
  type IdentitySource,
  type LoginCandidate,
  type StaffInstitutionIdentity,
} from './auth.repository.js';
import { hashPassword, verifyPassword } from './password-hasher.js';

const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_COOKIE_NAME =
  process.env['NODE_ENV'] === 'production'
    ? '__Host-ely_session'
    : 'ely_session';

export interface AuthenticatedIdentity {
  id: string;
  email: string | null;
  fullName: string;
  type: 'student' | 'staff';
  isPlatformAdmin: boolean;
  institution?: {
    id: string;
    name: string;
    code: string;
    membershipId: string;
  };
  institutions?: StaffInstitutionIdentity[];
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function identityFrom(source: IdentitySource): AuthenticatedIdentity {
  const type = source.membershipId === null ? 'staff' : 'student';
  const identity: AuthenticatedIdentity = {
    id: source.userId,
    email: source.email,
    fullName: source.fullName,
    type,
    isPlatformAdmin: source.isPlatformAdmin,
  };
  if (type === 'student' && source.institution) {
    identity.institution = {
      id: source.institution.id,
      name: source.institution.name,
      code: source.institution.code,
      membershipId: source.institution.membershipId,
    };
  }
  if (type === 'staff') {
    identity.institutions = source.institutions;
  }
  return identity;
}

@Injectable()
export class AuthService {
  private readonly dummyHash = hashPassword(randomBytes(24).toString('hex'));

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
    return identityFrom(session);
  }

  async changePassword(
    userId: string,
    email: string | null,
    currentPassword: string,
    newPassword: string,
    currentToken: string | undefined,
  ): Promise<void> {
    if (!currentToken) {
      throw new UnauthorizedException('Invalid session.');
    }
    const minimumLength = email === null ? 8 : 12;
    if (newPassword.length < minimumLength) {
      throw new BadRequestException(
        `New password must be at least ${minimumLength} characters.`,
      );
    }
    const account = await this.repository.findPasswordAccount(userId);
    const passwordMatches = await this.verifyPassword(
      currentPassword,
      account?.passwordHash ?? null,
    );
    if (!account || !passwordMatches) {
      throw new BadRequestException('Current password is incorrect.');
    }
    const passwordHash = await hashPassword(newPassword);
    await this.repository.changePassword(
      userId,
      passwordHash,
      hashToken(currentToken),
    );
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
    return verifyPassword(password, passwordHash, this.dummyHash);
  }

  private async createSession(
    candidate: LoginCandidate,
    membershipId: string | null,
  ) {
    const token = randomBytes(32).toString('base64url');
    await this.repository.createSession(
      candidate.userId,
      membershipId,
      hashToken(token),
      new Date(Date.now() + SESSION_LIFETIME_MS),
    );
    return { token, identity: identityFrom(candidate) };
  }
}
