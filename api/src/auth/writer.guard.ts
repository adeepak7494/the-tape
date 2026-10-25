import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

@Injectable()
export class WriterGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ headers: { authorization?: string }; user?: unknown }>();
    const user = this.auth.userFromHeader(request.headers.authorization);
    if (!user || user.role !== 'writer') throw new UnauthorizedException('Sign in as the writer.');
    request.user = user;
    return true;
  }
}
