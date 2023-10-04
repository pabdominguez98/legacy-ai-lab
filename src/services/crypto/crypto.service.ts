import crypto from 'crypto';

export class CryptoService {
  private readonly CRYPTO_SECRET_KEY: string;
  constructor() {
    this.CRYPTO_SECRET_KEY = process.env.CRYPTO_SECRET_KEY ?? '';
  }

  public encrypt(stringToCrypt: string): string {
    const iv: Buffer = crypto.randomBytes(16);
    const cipher: any = crypto.createCipheriv(
      'aes-256-gcm',
      Buffer.from(this.CRYPTO_SECRET_KEY, 'hex'),
      iv
    );
    let encrypted = cipher.update(stringToCrypt, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    return iv.toString('hex') + ':' + encrypted + ':' + authTag;
  }

  public decrypt(hash: string): string {
    const [iv, encrypted, authTag] = hash.split(':');
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      Buffer.from(this.CRYPTO_SECRET_KEY, 'hex'),
      Buffer.from(iv, 'hex')
    );
    decipher.setAuthTag(Buffer.from(authTag, 'hex'));
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }
}
