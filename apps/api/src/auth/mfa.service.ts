import { createHash, randomBytes } from 'node:crypto';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { decryptSecret, deriveKey, encryptSecret } from './mfa-crypto.js';
import { PasswordService } from './password.service.js';

const PERIOD = 30;
const RECOVERY_CODE_COUNT = 10;
const ISSUER = 'Nexus Enterprise';

const hashCode = (code: string) =>
  createHash('sha256').update(code.replace(/[\s-]/g, '').toLowerCase()).digest('hex');

/** Ten codes like "k3x9a-p2m7q": 10 random base32-ish chars, shown once, stored hashed. */
function newRecoveryCode(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = randomBytes(10);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  return `${chars.slice(0, 5)}-${chars.slice(5)}`;
}

@Injectable()
export class MfaService {
  private readonly key: Buffer;

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    config: ConfigService<Env, true>,
  ) {
    this.key = deriveKey(
      config.get('MFA_ENCRYPTION_KEY', { infer: true }) ?? config.getOrThrow('JWT_ACCESS_SECRET'),
    );
  }

  private totp(secretBase32: string, email: string): OTPAuth.TOTP {
    return new OTPAuth.TOTP({
      issuer: ISSUER,
      label: email,
      algorithm: 'SHA1', // the only algorithm every authenticator app supports
      digits: 6,
      period: PERIOD,
      secret: OTPAuth.Secret.fromBase32(secretBase32),
    });
  }

  /** Step 1: create a secret and show it as a QR code. Two-factor is not active until enable(). */
  async setup(userId: string) {
    const user = await this.prisma.client.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.mfaEnabled) throw new ConflictException('Two-factor authentication is already on');
    const secret = new OTPAuth.Secret({ size: 20 }).base32;
    await this.prisma.client.user.update({
      where: { id: userId },
      data: { mfaSecretEnc: encryptSecret(this.key, secret), mfaLastStep: null },
    });
    const otpauthUrl = this.totp(secret, user.email).toString();
    return {
      secret,
      otpauthUrl,
      qrDataUrl: await QRCode.toDataURL(otpauthUrl, { margin: 1, width: 220 }),
    };
  }

  /** Step 2: the user proves their app works by entering a code. Returns recovery codes (shown once). */
  async enable(userId: string, code: string): Promise<{ recoveryCodes: string[] }> {
    const user = await this.prisma.client.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.mfaEnabled) throw new ConflictException('Two-factor authentication is already on');
    if (
      !user.mfaSecretEnc ||
      !(await this.checkTotp(user.id, user.email, user.mfaSecretEnc, code))
    ) {
      throw new UnauthorizedException('Invalid code');
    }
    const recoveryCodes = Array.from({ length: RECOVERY_CODE_COUNT }, newRecoveryCode);
    await this.prisma.client.$transaction([
      this.prisma.client.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.client.mfaRecoveryCode.createMany({
        data: recoveryCodes.map((c) => ({ userId, codeHash: hashCode(c) })),
      }),
      this.prisma.client.user.update({ where: { id: userId }, data: { mfaEnabled: true } }),
    ]);
    return { recoveryCodes };
  }

  /** Turning it off needs the password AND a valid code, so a stolen session cannot remove it. */
  async disable(userId: string, password: string, code: string): Promise<void> {
    const user = await this.prisma.client.user.findUniqueOrThrow({ where: { id: userId } });
    const passwordOk = user.passwordHash
      ? await this.passwords.verify(user.passwordHash, password)
      : false;
    if (!passwordOk || !user.mfaEnabled || !(await this.verify(user.id, code))) {
      throw new UnauthorizedException('Invalid password or code');
    }
    await this.prisma.client.$transaction([
      this.prisma.client.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.client.user.update({
        where: { id: userId },
        data: { mfaEnabled: false, mfaSecretEnc: null, mfaLastStep: null },
      }),
    ]);
  }

  /** Accepts an authenticator code or an unused recovery code. */
  async verify(userId: string, code: string): Promise<boolean> {
    const user = await this.prisma.client.user.findUnique({ where: { id: userId } });
    if (!user?.mfaEnabled || !user.mfaSecretEnc) return false;
    if (/^\d{6}$/.test(code.trim())) {
      return this.checkTotp(user.id, user.email, user.mfaSecretEnc, code.trim());
    }
    // Recovery code: the update only matches an unused row, so each code works once.
    const used = await this.prisma.client.mfaRecoveryCode.updateMany({
      where: { userId, codeHash: hashCode(code), usedAt: null },
      data: { usedAt: new Date() },
    });
    return used.count === 1;
  }

  async remainingRecoveryCodes(userId: string): Promise<number> {
    return this.prisma.client.mfaRecoveryCode.count({ where: { userId, usedAt: null } });
  }

  /** Allows one step of clock drift either way, and refuses a step that was already used. */
  private async checkTotp(
    userId: string,
    email: string,
    secretEnc: string,
    code: string,
  ): Promise<boolean> {
    const delta = this.totp(decryptSecret(this.key, secretEnc), email).validate({
      token: code,
      window: 1,
    });
    if (delta === null) return false;
    const step = Math.floor(Date.now() / 1000 / PERIOD) + delta;
    const claimed = await this.prisma.client.$executeRaw`
      UPDATE users SET mfa_last_step = ${step}
      WHERE id = ${userId}::uuid AND (mfa_last_step IS NULL OR mfa_last_step < ${step})`;
    return claimed === 1;
  }
}
