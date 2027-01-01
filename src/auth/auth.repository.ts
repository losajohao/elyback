import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { Pool } from 'pg';

export interface LoginCandidate {
  userId: string;
  email: string | null;
  fullName: string;
  passwordHash: string | null;
  membershipId: string | null;
  institutionId: string | null;
  institutionCode: string | null;
  membershipActive: boolean;
  institutionActive: boolean;
  hasRequiredRole: boolean;
}

export interface SessionIdentity {
  userId: string;
  email: string | null;
  fullName: string;
  membershipId: string | null;
  institutionId: string | null;
  institutionCode: string | null;
  membershipActive: boolean;
  institutionActive: boolean;
  hasRequiredRole: boolean;
}

@Injectable()
export class AuthRepository implements OnApplicationShutdown {
  private readonly pool = new Pool({
    connectionString: process.env['DATABASE_URL'],
  });

  async findStudent(institutionCode: string, username: string) {
    const result = await this.pool.query<LoginCandidate>(
      `SELECT u.id AS "userId", u.email, u.full_name AS "fullName",
              u.password_hash AS "passwordHash", m.id AS "membershipId",
              i.id AS "institutionId", i.slug AS "institutionCode",
              (m.status = 'active') AS "membershipActive",
              (i.status = 'active') AS "institutionActive",
              EXISTS (
                SELECT 1 FROM public.membership_roles mr
                WHERE mr.institution_id = m.institution_id
                  AND mr.membership_id = m.id AND mr.role = 'student'
              ) AS "hasRequiredRole"
       FROM public.institutions i
       JOIN public.memberships m ON m.institution_id = i.id
       JOIN public.users u ON u.id = m.user_id
       WHERE i.slug = $1 AND m.username = $2
       LIMIT 1`,
      [institutionCode, username],
    );
    return result.rows[0];
  }

  async findStaff(email: string) {
    const result = await this.pool.query<LoginCandidate>(
      `SELECT u.id AS "userId", u.email, u.full_name AS "fullName",
              u.password_hash AS "passwordHash", NULL::uuid AS "membershipId",
              NULL::uuid AS "institutionId", NULL::text AS "institutionCode",
              true AS "membershipActive", true AS "institutionActive",
              EXISTS (
                SELECT 1 FROM public.memberships m
                JOIN public.institutions i ON i.id = m.institution_id
                JOIN public.membership_roles mr
                  ON mr.institution_id = m.institution_id
                 AND mr.membership_id = m.id
                WHERE m.user_id = u.id AND m.status = 'active'
                  AND i.status = 'active' AND mr.role IN ('admin', 'teacher')
              ) AS "hasRequiredRole"
       FROM public.users u
       WHERE u.email = $1
       LIMIT 1`,
      [email],
    );
    return result.rows[0];
  }

  async createSession(
    id: string,
    userId: string,
    membershipId: string | null,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO public.sessions (id, user_id, membership_id, token_hash, expires_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, userId, membershipId, tokenHash, expiresAt],
    );
  }

  async findSession(tokenHash: string): Promise<SessionIdentity | undefined> {
    const result = await this.pool.query<SessionIdentity>(
      `SELECT u.id AS "userId", u.email, u.full_name AS "fullName",
              m.id AS "membershipId", i.id AS "institutionId",
              i.slug AS "institutionCode",
              COALESCE(m.status = 'active', true) AS "membershipActive",
              COALESCE(i.status = 'active', true) AS "institutionActive",
              CASE WHEN s.membership_id IS NULL THEN EXISTS (
                SELECT 1 FROM public.memberships sm
                JOIN public.institutions si ON si.id = sm.institution_id
                JOIN public.membership_roles sr
                  ON sr.institution_id = sm.institution_id AND sr.membership_id = sm.id
                WHERE sm.user_id = u.id AND sm.status = 'active'
                  AND si.status = 'active' AND sr.role IN ('admin', 'teacher')
              ) ELSE EXISTS (
                SELECT 1 FROM public.membership_roles cr
                WHERE cr.institution_id = m.institution_id
                  AND cr.membership_id = m.id AND cr.role = 'student'
              ) END AS "hasRequiredRole"
       FROM public.sessions s
       JOIN public.users u ON u.id = s.user_id
       LEFT JOIN public.memberships m ON m.id = s.membership_id
       LEFT JOIN public.institutions i ON i.id = m.institution_id
       WHERE s.token_hash = $1 AND s.expires_at > now()
       LIMIT 1`,
      [tokenHash],
    );
    return result.rows[0];
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.pool.query('DELETE FROM public.sessions WHERE token_hash = $1', [
      tokenHash,
    ]);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
