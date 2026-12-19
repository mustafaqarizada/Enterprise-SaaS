import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PasswordService } from './password.service.js';

const RESET_TTL_MS = 60 * 60 * 1000; // one hour
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

@Injectable()
export class PasswordResetService {
  private readonly appUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly mail: MailService,
    config: ConfigService<Env, true>,
  ) {
    this.appUrl = config.getOrThrow('APP_URL').replace(/\/$/, '');
  }

  /** Always succeeds from the caller's view, so the endpoint cannot be used to find out who has an account. */
  async request(email: string): Promise<void> {
    const user = await this.prisma.client.user.findUnique({ where: { email } });
    if (!user || user.status !== 'ACTIVE') return;

    const token = randomBytes(32).toString('base64url');
    await this.prisma.client.$transaction([
      this.prisma.client.passwordResetToken.deleteMany({
        where: { userId: user.id, usedAt: null },
      }),
      this.prisma.client.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + RESET_TTL_MS),
        },
      }),
    ]);
    await this.mail.send({
      to: user.email,
      subject: 'Reset your Nexus password',
      text: `Use this link within 1 hour to choose a new password:\n${this.appUrl}/reset-password?token=${token}\n\nIf you did not ask for this, ignore this email.`,
    });
  }

  /** Sets the new password, unlocks the account and signs the user out everywhere. */
  async reset(token: string, newPassword: string): Promise<void> {
    const invalid = new BadRequestException('This reset link is invalid or has expired');
    const row = await this.prisma.client.passwordResetToken.findUnique({
      where: { tokenHash: sha256(token) },
    });
    if (!row || row.usedAt || row.expiresAt <= new Date()) throw invalid;

    const passwordHash = await this.passwords.hash(newPassword);
    await this.prisma.client.$transaction(async (tx) => {
      // Only one request can mark the token used; a second concurrent use finds count = 0.
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: row.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (claimed.count !== 1) throw invalid;
      await tx.user.update({
        where: { id: row.userId },
        data: { passwordHash, failedLoginCount: 0, lockedUntil: null },
      });
      await tx.session.updateMany({
        where: { userId: row.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }
}
