import { ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import { AppException } from '../../../common/exceptions/app.exception';
import { getGoogleConfig } from '../config/google.config';
import type { GoogleProfile } from '../interface/google-profile.interface';

@Injectable()
export class GoogleOAuthGuard extends AuthGuard('google') {
  constructor(private readonly config: ConfigService) {
    super();
  }

  canActivate(context: ExecutionContext) {
    if (!getGoogleConfig(this.config).enabled) {
      throw new AppException(
        HttpStatus.SERVICE_UNAVAILABLE,
        'GOOGLE_NOT_CONFIGURED',
        'Google sign-in is not configured',
      );
    }
    return super.canActivate(context);
  }

  /** Never throw on the callback — the controller redirects to /login?error=google instead. */
  handleRequest<TUser = GoogleProfile | null>(
    _err: unknown,
    user: TUser | false,
  ): TUser {
    return (user || null) as TUser;
  }
}
