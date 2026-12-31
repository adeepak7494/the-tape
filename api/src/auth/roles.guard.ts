import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService, type AuthUser } from './auth.service';

export type Role = AuthUser['role'];

const ROLES = 'roles';

/** Which roles may call a route. Use with RolesGuard. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly auth: AuthService, private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const allowed = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, [context.getHandler(), context.getClass()]);
    const request = context.switchToHttp().getRequest<{ headers: { authorization?: string }; user?: AuthUser }>();
    const user = this.auth.userFromHeader(request.headers.authorization);
    if (!user) throw new UnauthorizedException('Sign in first.');
    // A guarded route with no listed role is closed to everyone.
    if (!allowed?.includes(user.role)) throw new ForbiddenException('Your account cannot do this.');
    request.user = user;
    return true;
  }
}
