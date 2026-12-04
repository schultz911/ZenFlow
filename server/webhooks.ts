import fs from 'node:fs';
import path from 'node:path';
import { decryptSecret, encryptSecret } from './crypto';

export interface WebhookRegistration { id: string; secret: string; endpoint: string }

export interface WebhookDb {
  collection(name: string): {
    doc(id: string): {
      get(): Promise<{ data(): Record<string, unknown> | undefined }>;
      set(data: Record<string, unknown>): Promise<unknown>;
    };
  };
}

export class WebhookRegistry {
  private registrations = new Map<string, WebhookRegistration>();
  constructor(private file: string) {}

  async load(db?: WebhookDb | null) {
    const disk = await fs.promises.readFile(this.file, 'utf8').then(JSON.parse).catch((error: unknown) => {
      if ((error as { code?: string })?.code !== 'ENOENT') console.warn('[Webhook] Cannot load local registrations');
      return [];
    });
    const cloud = db
      ? await db
          .collection('server_secrets')
          .doc('clickup_webhooks')
          .get()
          .then(snapshot => (Array.isArray(snapshot.data()?.registrations) ? snapshot.data()?.registrations as WebhookRegistration[] : []))
          .catch(() => [] as WebhookRegistration[])
      : [];
    const items = [...(Array.isArray(disk) ? disk : []), ...cloud];
    for (const item of items) {
      if (item && typeof item.id === 'string' && typeof item.secret === 'string' && item.secret) {
        const decrypted = decryptSecret(item.secret);
        if (decrypted) {
          this.registrations.set(item.id, { ...item, secret: decrypted });
        }
      }
    }
  }

  get(id: unknown) {
    return typeof id === 'string' ? this.registrations.get(id) : undefined;
  }

  latest() {
    return [...this.registrations.values()].at(-1);
  }

  async save(registration: WebhookRegistration, db?: WebhookDb | null) {
    const previous = this.registrations.get(registration.id);
    this.registrations.set(registration.id, registration);
    try {
      await this.persist(db);
    } catch (error) {
      if (previous) this.registrations.set(registration.id, previous);
      else this.registrations.delete(registration.id);
      throw error;
    }
  }

  async remove(id: string, db?: WebhookDb | null) {
    this.registrations.delete(id);
    await this.persist(db);
  }

  private async persist(db?: WebhookDb | null) {
    const registrations = [...this.registrations.values()].map(reg => ({
      ...reg,
      secret: encryptSecret(reg.secret) ?? '',
    }));
    // Cloud copy survives redeployment; private local copy supports local-only deployments.
    if (db) await db.collection('server_secrets').doc('clickup_webhooks').set({ registrations });
    await fs.promises.mkdir(path.dirname(this.file), { recursive: true });
    const temporary = `${this.file}.tmp`;
    await fs.promises.writeFile(temporary, JSON.stringify(registrations), { mode: 0o600 });
    await fs.promises.rename(temporary, this.file);
  }
}
