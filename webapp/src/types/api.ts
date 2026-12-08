/**
 * Types for API responses, matching backend/prisma/schema.prisma and the
 * backend DTOs. Add a model's type here when the feature that uses it is
 * ported, checked against the real response, not guessed.
 */

export type UserRole = 'DIRECTOR' | 'OFFICE' | 'ENGINEER' | 'SUBCONTRACTOR';

export type JobType = 'CALL' | 'SERVICE' | 'PROJECT' | 'INSTALL' | 'QUOTE';

export type JobStatus =
  | 'NEW'
  | 'ALLOCATED'
  | 'PROGRESS'
  | 'PARTS'
  | 'COMPLETED'
  | 'REQINV'
  | 'INVOICED'
  | 'ARCHIVED';

/** GET /api/auth/me — UserResponseDto */
export type User = {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  initials: string;
  avatarColor: string;
  engineerId?: number | null;
};

/** POST /api/auth/login — AuthResponseDto */
export type AuthResponse = {
  access_token: string;
  sessionId: string;
  user: User;
};

