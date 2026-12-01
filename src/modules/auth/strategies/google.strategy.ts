import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy } from 'passport-google-oauth20';
import type { StateStore } from 'passport-oauth2';
import { getGoogleConfig } from '../config/google.config';
import type { GoogleProfile } from '../interface/google-profile.interface';
import { CookieStateStore } from './cookie-state.store';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    const google = getGoogleConfig(config);
    super({
      // Placeholders keep the app booting without Google keys; GoogleOAuthGuard answers 503 then.
      clientID: google.clientID || 'not-configured',
      clientSecret: google.clientSecret || 'not-configured',
      callbackURL: google.callbackURL,
      scope: ['email', 'profile'],
      // passport-oauth2 dispatches by arity: store(req, cb) / verify(req, state, cb)
      store: new CookieStateStore() as unknown as StateStore,
    });
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): GoogleProfile {
    const email = profile.emails?.[0];
    return {
      googleId: profile.id,
      email: email?.value?.toLowerCase() ?? null,
      emailVerified: Boolean(email?.verified),
    };
  }
}
