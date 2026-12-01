import type { ConfigService } from '@nestjs/config';

export const getGoogleConfig = (config: ConfigService) => {
  const clientID = config.get<string>('GOOGLE_CLIENT_ID') ?? '';
  const clientSecret = config.get<string>('GOOGLE_CLIENT_SECRET') ?? '';
  const callbackURL =
    config.get<string>('GOOGLE_CALLBACK_URL') ??
    `${config.getOrThrow<string>('FRONTEND_URL')}/api/auth/google/callback`;

  return {
    enabled: Boolean(clientID && clientSecret),
    clientID,
    clientSecret,
    callbackURL,
  };
};
