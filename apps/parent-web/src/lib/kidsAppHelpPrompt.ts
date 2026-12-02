export function kidsAppHelpPrompt(phoneModel: string): string {
  const model = phoneModel.trim();
  const phone = model ? `an Android phone (${model})` : 'an Android phone';
  return [
    `I'm a parent and I want to install a parental-control app called "Kids" from The Parent App on my child's phone, which is ${phone}.`,
    '',
    "The app is not in the Play Store. It comes as an APK file I download from a link, so I need to install it myself (sideload it). After it's installed, I will open it and scan a QR code from the parent web app to connect it.",
    '',
    'Please walk me through it one step at a time, in plain words, and wait for me to say "done" before the next step:',
    '1. How to download the APK file on the phone and find it afterwards.',
    '2. How to allow this one install ("Install unknown apps" for the browser or Files app), using the exact menu names on this phone.',
    '3. What to do if Google Play Protect or the phone warns me about the app.',
    '4. How to turn the "Install unknown apps" permission back off once the app is installed.',
    '5. How to give the app camera access so it can scan the QR code.',
    '',
    "If a menu on my screen doesn't match your steps, ask me what I see instead of guessing.",
  ].join('\n');
}
