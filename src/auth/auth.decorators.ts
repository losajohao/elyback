import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_ROUTE = 'ely.auth.public';
export const REQUIRED_INSTITUTION_ROLE = 'ely.auth.institution-role';

export type InstitutionRole = 'admin' | 'teacher' | 'student';

export const Public = () => SetMetadata(IS_PUBLIC_ROUTE, true);
export const RequireInstitutionRole = (role: InstitutionRole) =>
  SetMetadata(REQUIRED_INSTITUTION_ROLE, role);
