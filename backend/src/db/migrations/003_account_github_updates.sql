ALTER TABLE users ADD COLUMN github_username VARCHAR(39) NULL;
ALTER TABLE users ADD INDEX users_github_username_idx (github_username);

ALTER TABLE tasks MODIFY COLUMN status VARCHAR(20) NOT NULL DEFAULT 'todo';
UPDATE tasks SET status = 'in_progress' WHERE status = 'in_progress';
UPDATE tasks SET status = 'done' WHERE status = 'completed';
UPDATE tasks SET status = 'todo' WHERE status IN ('todo', 'created', 'uploaded');
ALTER TABLE tasks MODIFY COLUMN status ENUM('todo', 'in_progress', 'done') NOT NULL DEFAULT 'todo';

ALTER TABLE github_commits ADD COLUMN user_id BIGINT UNSIGNED NULL;
ALTER TABLE github_commits ADD CONSTRAINT github_commits_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE github_commits ADD INDEX github_commits_project_user_idx (project_id, user_id);
