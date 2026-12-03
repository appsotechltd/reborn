-- Google Play review: the reviewer account (play-review@iamreborn.app) gets
-- Premium for a year so reviewers can reach every feature, as Play's
-- "Sign in details" declaration requires. Does nothing if the account
-- doesn't exist. Remove the grant once the app is approved, if wanted.
INSERT INTO premium_grants (id, user_id, reason, starts_at, expires_at)
SELECT lower(hex(randomblob(16))), id, 'play-review',
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+1 year')
FROM users
WHERE email = 'play-review@iamreborn.app'
  AND NOT EXISTS (SELECT 1 FROM premium_grants g WHERE g.user_id = users.id AND g.reason = 'play-review');
