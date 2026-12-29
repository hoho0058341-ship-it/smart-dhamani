import assert from 'node:assert/strict';
import { shouldFallbackToRedirect } from './googleAuth';

// The exact error Hassan saw on smart-dhamani.github.io must fall back to
// the redirect flow instead of dead-ending the Google sign-in.
assert.equal(shouldFallbackToRedirect('auth/internal-error'), true);
assert.equal(shouldFallbackToRedirect('auth/popup-blocked'), true);
assert.equal(
  shouldFallbackToRedirect('auth/operation-not-supported-in-this-environment'),
  true
);
assert.equal(shouldFallbackToRedirect('auth/web-storage-unsupported'), true);
// User cancelling or a real credential problem must not redirect-loop.
assert.equal(shouldFallbackToRedirect('auth/popup-closed-by-user'), false);
assert.equal(shouldFallbackToRedirect('auth/account-exists-with-different-credential'), false);
assert.equal(shouldFallbackToRedirect(''), false);

console.log('googleAuth tests passed');
