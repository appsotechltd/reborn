-- Reborn on Cloudflare D1 (SQLite). This is the Postgres schema in
-- backend/internal/db/migrations folded into one file and translated:
--   uuid        -> TEXT (made in the Worker with crypto.randomUUID())
--   timestamptz -> TEXT, ISO 8601 UTC with milliseconds ('2026-12-02T20:00:00.000Z')
--   date        -> TEXT 'YYYY-MM-DD'
--   text[]      -> TEXT holding a JSON array
--   jsonb       -> TEXT holding JSON
--   boolean     -> INTEGER 0/1
--   tsvector    -> the cards_fts FTS5 table below
--   vector      -> Cloudflare Vectorize (index reborn-cards); cards.embedding_model
--                  records which model embedded the card.

CREATE TABLE topics (
    slug       TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    sort_order INTEGER NOT NULL
);

CREATE TABLE sources (
    id           TEXT PRIMARY KEY,
    title        TEXT NOT NULL,
    authors      TEXT NOT NULL DEFAULT '[]',
    kind         TEXT NOT NULL,
    url          TEXT NOT NULL,
    licence      TEXT NOT NULL,
    licence_url  TEXT NOT NULL,
    attribution  TEXT NOT NULL,
    publisher    TEXT,
    year         INTEGER,
    language     TEXT NOT NULL DEFAULT 'en',
    translator   TEXT,
    retrieved_at TEXT NOT NULL,
    notes        TEXT,
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Every source's author names, one row each, so "books by author" is an index lookup.
CREATE TABLE source_authors (
    source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    name      TEXT NOT NULL,
    position  INTEGER NOT NULL,
    PRIMARY KEY (source_id, name)
);
CREATE INDEX source_authors_name_idx ON source_authors (name);

CREATE TABLE users (
    id                   TEXT PRIMARY KEY,
    email                TEXT NOT NULL UNIQUE,
    password_hash        TEXT NOT NULL,
    display_name         TEXT NOT NULL,
    role                 TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'moderator')),
    topics               TEXT NOT NULL DEFAULT '[]',
    created_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    handle               TEXT NOT NULL,
    bio                  TEXT NOT NULL DEFAULT '',
    timezone             TEXT NOT NULL DEFAULT 'UTC',
    daily_goal           INTEGER NOT NULL DEFAULT 3 CHECK (daily_goal BETWEEN 1 AND 50),
    notify               TEXT NOT NULL DEFAULT '{"daily": true, "replies": true, "follows": true, "circles": true}',
    last_daily_push      TEXT,
    referral_code        TEXT NOT NULL,
    referred_by          TEXT REFERENCES users(id) ON DELETE SET NULL,
    referral_rewarded_at TEXT,
    stripe_customer_id   TEXT
);
CREATE UNIQUE INDEX users_handle_idx ON users (lower(handle));
CREATE UNIQUE INDEX users_referral_code_idx ON users (referral_code);
CREATE INDEX users_referred_by_idx ON users (referred_by) WHERE referred_by IS NOT NULL;
CREATE INDEX users_created_idx ON users (created_at);

CREATE TABLE member_categories (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE UNIQUE INDEX member_categories_name_idx ON member_categories (user_id, lower(name));

CREATE TABLE cards (
    id              TEXT PRIMARY KEY,
    source_id       TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    topic           TEXT NOT NULL REFERENCES topics(slug),
    tags            TEXT NOT NULL DEFAULT '[]',
    title           TEXT NOT NULL,
    body            TEXT NOT NULL,
    quote           TEXT,
    apply_it        TEXT NOT NULL,
    locator         TEXT,
    health          INTEGER NOT NULL DEFAULT 0,
    language        TEXT NOT NULL DEFAULT 'en',
    quiz            TEXT,
    status          TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden', 'private', 'deleted')),
    contributed_by  TEXT REFERENCES users(id) ON DELETE SET NULL,
    content_hash    TEXT NOT NULL,
    embedding_model TEXT,
    created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    published_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    author_id       TEXT REFERENCES users(id) ON DELETE CASCADE,
    category_id     TEXT REFERENCES member_categories(id) ON DELETE SET NULL,
    media           TEXT NOT NULL DEFAULT '{}',
    audience        TEXT NOT NULL DEFAULT 'everyone' CHECK (audience IN ('everyone', 'followers', 'subscribers')),
    -- A fixed random number per card; the daily shuffles mix it with the day.
    shuffle         INTEGER NOT NULL DEFAULT (abs(random()) % 2147483647)
);
CREATE INDEX cards_source_idx ON cards (source_id);
CREATE INDEX cards_topic_idx ON cards (topic) WHERE status = 'published';
CREATE INDEX cards_published_idx ON cards (published_at DESC) WHERE status = 'published';
CREATE INDEX cards_contributor_idx ON cards (contributed_by) WHERE contributed_by IS NOT NULL;
CREATE INDEX cards_author_idx ON cards (author_id, created_at DESC) WHERE author_id IS NOT NULL;
CREATE INDEX cards_status_idx ON cards (status, author_id);

-- Full-text search over library cards (Postgres used a weighted tsvector).
CREATE VIRTUAL TABLE cards_fts USING fts5(
    title, body, apply_it, quote,
    content='cards', content_rowid='rowid',
    tokenize='porter unicode61'
);
CREATE TRIGGER cards_fts_ai AFTER INSERT ON cards BEGIN
    INSERT INTO cards_fts (rowid, title, body, apply_it, quote)
    VALUES (new.rowid, new.title, new.body, new.apply_it, coalesce(new.quote, ''));
END;
CREATE TRIGGER cards_fts_ad AFTER DELETE ON cards BEGIN
    INSERT INTO cards_fts (cards_fts, rowid, title, body, apply_it, quote)
    VALUES ('delete', old.rowid, old.title, old.body, old.apply_it, coalesce(old.quote, ''));
END;
CREATE TRIGGER cards_fts_au AFTER UPDATE OF title, body, apply_it, quote ON cards BEGIN
    INSERT INTO cards_fts (cards_fts, rowid, title, body, apply_it, quote)
    VALUES ('delete', old.rowid, old.title, old.body, old.apply_it, coalesce(old.quote, ''));
    INSERT INTO cards_fts (rowid, title, body, apply_it, quote)
    VALUES (new.rowid, new.title, new.body, new.apply_it, coalesce(new.quote, ''));
END;

-- Library cards that have a video or a picture (from the media manifests), for ?media= filters.
CREATE TABLE card_media_flags (
    card_id   TEXT PRIMARY KEY,
    has_video INTEGER NOT NULL DEFAULT 0,
    has_image INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE card_views (
    user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    card_id   TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    viewed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    read_at   TEXT,
    PRIMARY KEY (user_id, card_id)
);

CREATE TABLE stashes (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    is_public   INTEGER NOT NULL DEFAULT 0,
    UNIQUE (user_id, name)
);
CREATE INDEX stashes_public_idx ON stashes (user_id) WHERE is_public = 1;

CREATE TABLE stash_cards (
    stash_id TEXT NOT NULL REFERENCES stashes(id) ON DELETE CASCADE,
    card_id  TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (stash_id, card_id)
);

CREATE TABLE reviews (
    user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    card_id          TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    ease             REAL NOT NULL DEFAULT 2.5,
    interval_days    INTEGER NOT NULL DEFAULT 0,
    reps             INTEGER NOT NULL DEFAULT 0,
    lapses           INTEGER NOT NULL DEFAULT 0,
    due_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    last_reviewed_at TEXT,
    PRIMARY KEY (user_id, card_id)
);
CREATE INDEX reviews_due_idx ON reviews (user_id, due_at);

CREATE TABLE contributions (
    id             TEXT PRIMARY KEY,
    user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    source         TEXT NOT NULL,
    topic          TEXT NOT NULL REFERENCES topics(slug),
    title          TEXT NOT NULL,
    body           TEXT NOT NULL,
    apply_it       TEXT NOT NULL,
    tags           TEXT NOT NULL DEFAULT '[]',
    quiz           TEXT,
    moderator_id   TEXT REFERENCES users(id) ON DELETE SET NULL,
    moderator_note TEXT,
    card_id        TEXT REFERENCES cards(id) ON DELETE SET NULL,
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    decided_at     TEXT
);
CREATE INDEX contributions_pending_idx ON contributions (created_at) WHERE status = 'pending';

CREATE TABLE password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    used_at    TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX password_resets_user_idx ON password_resets (user_id);

CREATE TABLE follows (
    follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind        TEXT NOT NULL CHECK (kind IN ('user', 'source', 'author')),
    target      TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (follower_id, kind, target)
);
CREATE INDEX follows_target_idx ON follows (kind, target);

CREATE TABLE favorites (
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    card_id    TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (user_id, card_id)
);
CREATE INDEX favorites_card_idx ON favorites (card_id);

CREATE TABLE reactions (
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    card_id    TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL CHECK (kind IN ('like', 'love', 'insightful', 'inspiring', 'helpful')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (user_id, card_id)
);
CREATE INDEX reactions_card_idx ON reactions (card_id);

CREATE TABLE comments (
    id         TEXT PRIMARY KEY,
    card_id    TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_id  TEXT REFERENCES comments(id) ON DELETE CASCADE,
    body       TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX comments_card_idx ON comments (card_id, created_at);

CREATE TABLE comment_reports (
    comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason     TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (comment_id, user_id)
);

CREATE TABLE shares (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id    TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    user_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
    channel    TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX shares_card_idx ON shares (card_id);

CREATE TABLE gifts (
    id           TEXT PRIMARY KEY,
    user_id      TEXT REFERENCES users(id) ON DELETE SET NULL,
    card_id      TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    tier         TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    currency     TEXT NOT NULL,
    provider     TEXT NOT NULL CHECK (provider IN ('stripe', 'apple', 'google')),
    provider_ref TEXT,
    status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'refunded')),
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    paid_at      TEXT,
    author_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
    fee_cents    INTEGER NOT NULL DEFAULT 0,
    author_cents INTEGER NOT NULL DEFAULT 0,
    UNIQUE (provider, provider_ref)
);
CREATE INDEX gifts_card_idx ON gifts (card_id) WHERE status = 'paid';
CREATE INDEX gifts_author_idx ON gifts (author_id, paid_at DESC) WHERE author_id IS NOT NULL AND status = 'paid';

CREATE TABLE devices (
    token      TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    platform   TEXT NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX devices_user_idx ON devices (user_id);

CREATE TABLE circles (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    source_id   TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    owner_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX circles_source_idx ON circles (source_id);

CREATE TABLE circle_members (
    circle_id TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
    user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role      TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
    joined_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (circle_id, user_id)
);
CREATE INDEX circle_members_user_idx ON circle_members (user_id);

CREATE TABLE circle_messages (
    id         TEXT PRIMARY KEY,
    circle_id  TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    card_id    TEXT REFERENCES cards(id) ON DELETE SET NULL,
    body       TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX circle_messages_circle_idx ON circle_messages (circle_id, created_at);

CREATE TABLE notifications (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL CHECK (kind IN ('daily', 'reply', 'follow', 'circle', 'reward', 'gift', 'subscriber')),
    actor_id   TEXT REFERENCES users(id) ON DELETE CASCADE,
    card_id    TEXT REFERENCES cards(id) ON DELETE CASCADE,
    comment_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
    circle_id  TEXT,
    text       TEXT NOT NULL,
    read_at    TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);

CREATE TABLE activity_days (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day     TEXT NOT NULL,
    ideas   INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
);
CREATE INDEX activity_days_day_idx ON activity_days (day);

CREATE TABLE blocks (
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL CHECK (kind IN ('block', 'mute')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (user_id, blocked_id),
    CHECK (user_id <> blocked_id)
);
CREATE INDEX blocks_blocked_idx ON blocks (blocked_id);

CREATE TABLE subscriptions (
    id           TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider     TEXT NOT NULL CHECK (provider IN ('stripe', 'apple', 'google')),
    provider_ref TEXT NOT NULL,
    plan         TEXT NOT NULL,
    status       TEXT NOT NULL,
    expires_at   TEXT NOT NULL,
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (provider, provider_ref)
);
CREATE INDEX subscriptions_user_idx ON subscriptions (user_id, expires_at DESC);

CREATE TABLE premium_grants (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason     TEXT NOT NULL,
    starts_at  TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX premium_grants_user_idx ON premium_grants (user_id, expires_at DESC);

CREATE TABLE ai_wallets (
    user_id        TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    period_start   TEXT NOT NULL,
    allowance_used INTEGER NOT NULL DEFAULT 0 CHECK (allowance_used >= 0),
    topup_units    INTEGER NOT NULL DEFAULT 0 CHECK (topup_units >= 0),
    updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE ai_conversations (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX ai_conversations_user_idx ON ai_conversations (user_id, updated_at DESC);

CREATE TABLE ai_messages (
    id              TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
    role            TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content         TEXT NOT NULL,
    voice           INTEGER NOT NULL DEFAULT 0,
    citations       TEXT NOT NULL DEFAULT '[]',
    attachments     TEXT NOT NULL DEFAULT '[]',
    units           INTEGER NOT NULL DEFAULT 0,
    created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX ai_messages_conversation_idx ON ai_messages (conversation_id, created_at);

CREATE TABLE ai_usage (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind           TEXT NOT NULL CHECK (kind IN ('text', 'chart', 'voice', 'sketch', 'illustration', 'picture', 'audio', 'video')),
    units          INTEGER NOT NULL CHECK (units > 0),
    from_allowance INTEGER NOT NULL,
    from_topup     INTEGER NOT NULL,
    message_id     TEXT REFERENCES ai_messages(id) ON DELETE SET NULL,
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX ai_usage_user_idx ON ai_usage (user_id, created_at DESC);

CREATE TABLE ai_topups (
    id           TEXT PRIMARY KEY,
    user_id      TEXT REFERENCES users(id) ON DELETE SET NULL,
    pack         TEXT NOT NULL,
    units        INTEGER NOT NULL CHECK (units > 0),
    amount_cents INTEGER NOT NULL,
    currency     TEXT NOT NULL,
    provider     TEXT NOT NULL CHECK (provider IN ('stripe', 'apple', 'google')),
    provider_ref TEXT,
    status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'refunded')),
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    paid_at      TEXT,
    UNIQUE (provider, provider_ref)
);

CREATE TABLE summaries (
    id           TEXT PRIMARY KEY,
    kind         TEXT NOT NULL CHECK (kind IN ('book', 'topic')),
    title        TEXT NOT NULL,
    description  TEXT NOT NULL DEFAULT '',
    topic        TEXT NOT NULL REFERENCES topics(slug),
    source_id    TEXT REFERENCES sources(id),
    source_ids   TEXT NOT NULL DEFAULT '[]',
    authors      TEXT NOT NULL DEFAULT '[]',
    card_ids     TEXT NOT NULL,
    words        INTEGER NOT NULL DEFAULT 0,
    status       TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
    published_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    shuffle      INTEGER NOT NULL DEFAULT (abs(random()) % 2147483647)
);
CREATE INDEX summaries_topic_idx ON summaries (topic) WHERE status = 'published';
CREATE INDEX summaries_source_idx ON summaries (source_id) WHERE source_id IS NOT NULL;

CREATE TABLE summary_progress (
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    summary_id  TEXT NOT NULL REFERENCES summaries(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
    started_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    finished_at TEXT,
    updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (user_id, summary_id)
);

CREATE TABLE card_reports (
    card_id    TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason     TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (card_id, user_id)
);

CREATE TABLE writer_plans (
    user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    tier       TEXT NOT NULL,
    enabled    INTEGER NOT NULL DEFAULT 1,
    pitch      TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE writer_subscriptions (
    id            TEXT PRIMARY KEY,
    subscriber_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    writer_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tier          TEXT NOT NULL,
    provider      TEXT NOT NULL CHECK (provider IN ('stripe', 'apple', 'google')),
    stripe_ref    TEXT UNIQUE,
    renews        INTEGER NOT NULL DEFAULT 0,
    expires_at    TEXT NOT NULL,
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (subscriber_id, writer_id)
);
CREATE INDEX writer_subscriptions_writer_idx ON writer_subscriptions (writer_id, expires_at);

CREATE TABLE writer_payments (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    writer_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
    subscriber_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    tier          TEXT NOT NULL,
    amount_cents  INTEGER NOT NULL,
    currency      TEXT NOT NULL,
    fee_cents     INTEGER NOT NULL,
    author_cents  INTEGER NOT NULL,
    provider      TEXT NOT NULL,
    provider_ref  TEXT NOT NULL,
    paid_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (provider, provider_ref)
);
CREATE INDEX writer_payments_writer_idx ON writer_payments (writer_id, paid_at DESC);

CREATE TABLE subjects (
    id          TEXT PRIMARY KEY,
    title       TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    topics      TEXT NOT NULL,
    summary_ids TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
    updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Rate limits (Postgres-era Redis counters): one row per key and window.
CREATE TABLE rate_limits (
    key        TEXT PRIMARY KEY,
    count      INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
);

INSERT INTO sources (id, title, authors, kind, url, licence, licence_url, attribution, retrieved_at)
VALUES ('reborn-members', 'Written by Reborn members', '[]', 'member', '', 'Member card', '', 'a Reborn member', date('now'));
