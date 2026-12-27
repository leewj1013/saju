CREATE INDEX IF NOT EXISTS auth_session_expiry ON auth_session (expires_at);
CREATE INDEX IF NOT EXISTS pending_save_expiry ON pending_save (expires_at);
CREATE INDEX IF NOT EXISTS share_link_expiry ON share_link (expires_at);
CREATE INDEX IF NOT EXISTS match_share_expiry ON match_share (expires_at);
