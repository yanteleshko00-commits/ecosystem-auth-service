ALTER TABLE usage_events ADD COLUMN IF NOT EXISTS project_job_id UUID;
ALTER TABLE usage_events ADD COLUMN IF NOT EXISTS project_title TEXT;
CREATE INDEX IF NOT EXISTS usage_events_project_history_idx ON usage_events(user_id, created_at DESC) WHERE product='project' AND status='succeeded';
