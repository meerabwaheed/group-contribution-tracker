ALTER TABLE tasks
  ADD COLUMN created_by BIGINT UNSIGNED NULL,
  ADD COLUMN completed_at DATETIME NULL,
  ADD CONSTRAINT tasks_creator_fk FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;
UPDATE tasks SET completed_at = updated_at, updated_at = updated_at WHERE status = 'done';
ALTER TABLE github_commits
  ADD COLUMN task_id BIGINT UNSIGNED NULL,
  ADD CONSTRAINT github_commits_task_fk FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL;
ALTER TABLE inactivity_alerts ADD COLUMN emailed_at DATETIME NULL;
