import { Injectable } from '@nestjs/common';
import { hashPassword, verifyPassword } from './password-hasher.js';

@Injectable()
export class PasswordService {
  /** Used when the email is unknown, so a missing account costs the same time as a wrong password. */
  private dummyHash: Promise<string> | undefined;

  hash(password: string): Promise<string> {
    return hashPassword(password);
  }

  verify(passwordHash: string, password: string): Promise<boolean> {
    return verifyPassword(passwordHash, password);
  }

  async burn(password: string): Promise<void> {
    this.dummyHash ??= hashPassword('nexus-dummy-password-for-timing');
    await verifyPassword(await this.dummyHash, password);
  }
}
