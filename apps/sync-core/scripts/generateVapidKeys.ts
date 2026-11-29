import { generateVapidKeys } from '../src/vapid';

const keys = await generateVapidKeys();

console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log('VAPID_SUBJECT=mailto:you@example.com');
console.log('');
console.log('Replace the subject with a contact address you read, then set all three:');
console.log('  Cloudflare: wrangler secret put VAPID_PUBLIC_KEY (repeat for the other two)');
console.log('  Self-host: export them before starting the server.');
console.log('Keep the private key secret. After a new pair is set, each parent has to switch notifications off and on again.');
