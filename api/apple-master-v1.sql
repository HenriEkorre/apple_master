DROP TABLE IF EXISTS password_reset_tokens CASCADE;
DROP TABLE IF EXISTS reviews CASCADE;
DROP TABLE IF EXISTS list_movies CASCADE;
DROP TABLE IF EXISTS list_groups CASCADE;
DROP TABLE IF EXISTS lists CASCADE;
DROP TABLE IF EXISTS group_members CASCADE;
DROP TABLE IF EXISTS groups CASCADE;
DROP TABLE IF EXISTS users CASCADE;

DROP TYPE IF EXISTS group_type_enum CASCADE;
DROP TYPE IF EXISTS group_role_enum CASCADE;
DROP TYPE IF EXISTS member_status_enum CASCADE;
DROP TYPE IF EXISTS owner_type_enum CASCADE;
DROP TYPE IF EXISTS visibility_type_enum CASCADE;

CREATE TYPE group_type_enum AS ENUM ('public', 'closed');
CREATE TYPE group_role_enum AS ENUM ('admin', 'member');
CREATE TYPE member_status_enum AS ENUM ('active', 'pending');
CREATE TYPE owner_type_enum AS ENUM ('user', 'group');
CREATE TYPE visibility_type_enum AS ENUM ('private', 'shared', 'public');

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(255) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE password_reset_tokens (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE groups (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    type group_type_enum NOT NULL,
    creator_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE group_members (
    id SERIAL PRIMARY KEY,
    group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role group_role_enum NOT NULL DEFAULT 'member',
    status member_status_enum NOT NULL DEFAULT 'pending',
    CONSTRAINT uk_group_user UNIQUE (group_id, user_id)
);

CREATE TABLE lists (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    owner_type owner_type_enum NOT NULL,
    owner_id INTEGER NOT NULL,
    is_public_link BOOLEAN NOT NULL DEFAULT FALSE,
    visibility visibility_type_enum NOT NULL DEFAULT 'private',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_list_owner_visibility
    CHECK (
        (owner_type = 'user' AND visibility IN ('private', 'shared', 'public'))
    OR
        (owner_type = 'group' AND visibility IN ('private', 'public'))
    )
);

CREATE TABLE list_movies (
    id SERIAL PRIMARY KEY,
    list_id INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
    tmdb_movie_id INTEGER NOT NULL,
    added_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    added_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_list_movie UNIQUE (list_id, tmdb_movie_id)
);

CREATE TABLE list_groups (
    list_id INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
    group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    shared_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_list_groups PRIMARY KEY (list_id, group_id)
);

CREATE TABLE reviews (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tmdb_movie_id INTEGER NOT NULL,
    rating DECIMAL NOT NULL CHECK (rating >= 0.5 AND rating <= 5),
    comment TEXT,
    visibility visibility_type_enum NOT NULL DEFAULT 'public',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_user_movie_review UNIQUE (user_id, tmdb_movie_id)
);

CREATE TABLE suggestions (
    id SERIAL PRIMARY KEY,
    group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tmdb_movie_id INTEGER NOT NULL,
    description_md TEXT NOT NULL CHECK (char_length(description_md) <= 5000),
    created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ(3),
    deleted_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_suggestions_group_created
    ON suggestions (group_id, created_at DESC, id DESC)
    WHERE deleted_at IS NULL;

CREATE TABLE suggestion_replies (
    id SERIAL PRIMARY KEY,
    suggestion_id INTEGER NOT NULL REFERENCES suggestions(id) ON DELETE CASCADE,
    author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body_md TEXT NOT NULL CHECK (
        char_length(btrim(body_md)) BETWEEN 1 AND 5000
    ),
    created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ(3),
    deleted_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_suggestion_replies_suggestion_created
    ON suggestion_replies (suggestion_id, created_at, id)
    WHERE deleted_at IS NULL;

CREATE TABLE suggestion_interests (
    suggestion_id INTEGER NOT NULL REFERENCES suggestions(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_suggestion_interests PRIMARY KEY (suggestion_id, user_id)
);


CREATE INDEX idx_password_reset_tokens_user_id ON password_reset_tokens(user_id);
CREATE INDEX idx_groups_creator_id ON groups(creator_id);
CREATE INDEX idx_group_members_group_id ON group_members(group_id);
CREATE INDEX idx_group_members_user_id ON group_members(user_id);
CREATE INDEX idx_lists_owner ON lists(owner_type, owner_id);
CREATE INDEX idx_list_movies_list_id ON list_movies(list_id);
CREATE INDEX idx_list_movies_added_by ON list_movies(added_by);
CREATE INDEX idx_list_groups_group_id ON list_groups(group_id);
CREATE INDEX idx_reviews_user_id ON reviews(user_id);
CREATE INDEX idx_reviews_tmdb_movie_id ON reviews(tmdb_movie_id);