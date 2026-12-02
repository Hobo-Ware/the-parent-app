import { describe, expect, it } from 'bun:test';
import { kidsAppHelpPrompt } from './kidsAppHelpPrompt';

describe('kidsAppHelpPrompt', () => {
  it('should name the phone model when one is given', () => {
    expect(kidsAppHelpPrompt('  Samsung Galaxy A15 ')).toContain('an Android phone (Samsung Galaxy A15).');
  });

  it('should fall back to a plain Android phone when the model is blank', () => {
    const prompt = kidsAppHelpPrompt('   ');
    expect(prompt).toContain('which is an Android phone.');
    expect(prompt).not.toContain('()');
  });

  it('should ask for the sideload, unknown-apps and camera steps', () => {
    const prompt = kidsAppHelpPrompt('');
    expect(prompt).toContain('APK');
    expect(prompt).toContain('Install unknown apps');
    expect(prompt).toContain('camera');
  });
});
