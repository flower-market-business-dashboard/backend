import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Response } from 'express';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../prisma/prisma.service';
import { generateToken, sha256 } from '../../utils/hash.utils';
import {
  ACCESS_TOKEN_COOKIE,
  baseCookieOptions,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_PATH,
} from './config/cookie.config';
import type { AuthTokens } from './interface/auth-tokens.interface';
import type { JwtPayload } from './interface/jwt-payload.interface';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Sessions = rows in `sessions`.
 * Access token: short-lived JWT { sub, sid }.
 * Refresh token: opaque "<sessionId>.<secret>", only its sha256 is stored; rotated on every refresh.
 */
@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private get refreshTtlMs() {
    return (this.config.get<number>('REFRESH_TOKEN_TTL_DAYS') ?? 30) * DAY_MS;
  }

  private get accessTtlMs() {
    return (this.config.get<number>('JWT_ACCESS_TTL_SECONDS') ?? 900) * 1000;
  }

  private signAccessToken(userId: string, sessionId: string) {
    const payload: JwtPayload = { sub: userId, sid: sessionId };
    return this.jwt.sign(payload);
  }

  async create(userId: string, userAgent?: string): Promise<AuthTokens> {
    const secret = generateToken();
    const session = await this.prisma.session.create({
      data: {
        userId,
        refreshTokenHash: sha256(secret),
        userAgent: userAgent?.slice(0, 255),
        expiresAt: new Date(Date.now() + this.refreshTtlMs),
      },
    });
    return {
      accessToken: this.signAccessToken(userId, session.id),
      refreshToken: `${session.id}.${secret}`,
    };
  }

  async rotate(refreshToken: string | undefined): Promise<AuthTokens> {
    const unauthorized = new AppException(
      HttpStatus.UNAUTHORIZED,
      'UNAUTHORIZED',
      'Session expired',
    );
    const [sessionId, secret] = refreshToken?.split('.') ?? [];
    if (!sessionId || !secret) throw unauthorized;

    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });
    if (!session || session.revokedAt || session.expiresAt < new Date())
      throw unauthorized;

    if (session.refreshTokenHash !== sha256(secret)) {
      // An old (already rotated) token was replayed — assume it leaked, kill the session.
      await this.revoke(session.id);
      throw unauthorized;
    }

    const nextSecret = generateToken();
    await this.prisma.session.update({
      where: { id: session.id },
      data: {
        refreshTokenHash: sha256(nextSecret),
        expiresAt: new Date(Date.now() + this.refreshTtlMs),
      },
    });
    return {
      accessToken: this.signAccessToken(session.userId, session.id),
      refreshToken: `${session.id}.${nextSecret}`,
    };
  }

  sessionIdFromRefreshToken(refreshToken: string | undefined) {
    return refreshToken?.split('.')[0] || null;
  }

  async revoke(sessionId: string) {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string) {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  setCookies(res: Response, tokens: AuthTokens) {
    res.cookie(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
      ...baseCookieOptions(),
      maxAge: this.accessTtlMs,
    });
    res.cookie(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
      ...baseCookieOptions(),
      path: REFRESH_TOKEN_PATH,
      maxAge: this.refreshTtlMs,
    });
  }

  clearCookies(res: Response) {
    res.clearCookie(ACCESS_TOKEN_COOKIE, baseCookieOptions());
    res.clearCookie(REFRESH_TOKEN_COOKIE, {
      ...baseCookieOptions(),
      path: REFRESH_TOKEN_PATH,
    });
  }
}
