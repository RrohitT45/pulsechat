import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = resolve(__dirname, '../..');

describe('Firebase security rules', () => {
  it('database.rules.json is valid JSON and protects /status and /typing', () => {
    const raw = readFileSync(resolve(rootDir, 'database.rules.json'), 'utf-8');
    const parsed = JSON.parse(raw);

    expect(parsed.rules['.read']).toBe(false);
    expect(parsed.rules['.write']).toBe(false);
    expect(parsed.rules.status['$uid']['.read']).toBe('auth != null');
    expect(parsed.rules.status['$uid']['.write']).toBe(
      'auth != null && auth.uid === $uid'
    );
    expect(parsed.rules.typing['$chatId']['.read']).toContain('auth.uid');
    expect(parsed.rules.typing['$chatId']['$uid']['.write']).toContain(
      'auth.uid === $uid'
    );
  });

  it('firestore.rules enforces email privacy, about validation, sorted participant chat IDs, unconditional attachment validation, and edit/soft-delete', () => {
    const rules = readFileSync(resolve(rootDir, 'firestore.rules'), 'utf-8');

    expect(rules).toContain('match /users/{userId}');
    expect(rules).toContain("!('email' in request.resource.data)");
    expect(rules).toContain('request.resource.data.about.size() <= 140');
    expect(rules).toContain('match /chats/{chatId}');
    expect(rules).toContain('allow list:');
    expect(rules).toContain('allow get:');
    expect(rules).toContain('resource == null');
    expect(rules).toContain(
      'request.resource.data.participants[0] < request.resource.data.participants[1]'
    );
    expect(rules).toContain(
      "chatId == request.resource.data.participants[0] + '_' + request.resource.data.participants[1]"
    );
    expect(rules).toContain('match /messages/{messageId}');
    expect(rules).toContain(
      'exists(/databases/$(database)/documents/chats/$(chatId))'
    );
    expect(rules).toContain('request.resource.data.senderId == request.auth.uid');
    expect(rules).toContain(
      "!('deletedAt' in resource.data) || resource.data.deletedAt == null"
    );
    expect(rules).toContain("affectedKeys().hasOnly(['text', 'editedAt'])");
    expect(rules).toContain(
      "affectedKeys().hasOnly(['text', 'attachment', 'deletedAt'])"
    );
    // Unconditional attachment validation (not bypassed when caption text is non-empty)
    expect(rules).toContain('function validOptionalAttachment()');
    expect(rules).toContain('&& validOptionalAttachment()');
    expect(rules).toContain('request.resource.data.attachment.size <= 10485760');
  });

  it('storage.rules protects /avatars and /chats using create, update (not write) alongside delete', () => {
    const storageRules = readFileSync(resolve(rootDir, 'storage.rules'), 'utf-8');

    expect(storageRules).toContain('match /avatars/{userId}/{allPaths=**}');
    expect(storageRules).toContain('allow create, update:');
    expect(storageRules).not.toContain('allow write:');
    expect(storageRules).toContain('request.auth.uid == userId');
    expect(storageRules).toContain('5 * 1024 * 1024');
    expect(storageRules).toContain("contentType.matches('image/.*')");
    expect(storageRules).toContain('match /chats/{chatId}/{fileName}');
    expect(storageRules).toContain('isChatMember()');
    expect(storageRules).toContain('10 * 1024 * 1024');
  });
});
