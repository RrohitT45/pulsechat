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

  it('firestore.rules enforces email privacy, about/avatar limits, sorted participant chat IDs, attachment limits, and edit/soft-delete', () => {
    const rules = readFileSync(resolve(rootDir, 'firestore.rules'), 'utf-8');

    expect(rules).toContain('match /users/{userId}');
    expect(rules).toContain("!('email' in request.resource.data)");
    expect(rules).toContain('request.resource.data.about.size() <= 140');
    expect(rules).toContain('request.resource.data.photoURL.size() <= 300000');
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
    expect(rules).toContain("request.resource.data.type == 'group'");
    expect(rules).toContain("in ['image', 'file', 'audio']");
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
    expect(rules).toContain('function validOptionalAttachment()');
    expect(rules).toContain('&& validOptionalAttachment()');
    expect(rules).toContain('request.resource.data.attachment.url.size() <= 950000');
  });
});
