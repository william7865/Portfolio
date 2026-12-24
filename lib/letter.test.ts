import { describe, expect, it } from 'vitest';
import fr from '../messages/fr.json';
import en from '../messages/en.json';
import { LETTER_MAX, letterSchema, MESSAGE_MIN, stillShort } from './letter';

const letter = { name: 'Camille Martin', email: 'camille@exemple.fr', message: 'Bonjour, un projet de site à vous confier.' };

describe('a letter', () => {
  it('leaves when it is whole, without the spaces around it', () => {
    expect(letterSchema.parse({ ...letter, name: '  Camille Martin ', email: ' camille@exemple.fr ' })).toEqual(letter);
  });

  it('stays when something is missing', () => {
    for (const wrong of [{ name: ' C ' }, { email: 'camille@' }, { message: 'Bonjour' }, { message: ' '.repeat(40) }]) {
      expect(letterSchema.safeParse({ ...letter, ...wrong }).success, JSON.stringify(wrong)).toBe(false);
    }
  });

  it('is never longer than what the server takes', () => {
    expect(letterSchema.safeParse({ ...letter, message: 'a'.repeat(LETTER_MAX.message) }).success).toBe(true);
    expect(letterSchema.safeParse({ ...letter, message: 'a'.repeat(LETTER_MAX.message + 1) }).success).toBe(false);
    expect(letterSchema.safeParse({ ...letter, name: 'a'.repeat(LETTER_MAX.name + 1) }).success).toBe(false);
  });

  it('says how much is missing exactly as it checks it', () => {
    for (const message of ['', 'Bonjour', '  Bonjour à vous  ', 'a'.repeat(MESSAGE_MIN - 1), 'a'.repeat(MESSAGE_MIN), 'a'.repeat(90)]) {
      expect(stillShort(message) === 0, message).toBe(letterSchema.safeParse({ ...letter, message }).success);
    }
  });

  it('has the same words in both languages', () => {
    expect(Object.keys(fr.palace.letter).sort()).toEqual(Object.keys(en.palace.letter).sort());
  });
});
