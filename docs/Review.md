# Practical review notes

## Trace one action

Open client/main.jsx and find TaskForm. It selects active members from a project, then calls save. client/api.js attaches the JWT. In server/app.js, authentication reloads the user from SQLite, including the current session epoch. Deactivating an account increments that epoch so old tokens stop working. Passwords use scrypt with a separate random salt per account. Tokens expire after eight hours.

The Admin creates projects and manages tasks. Project members can view and comment on all tasks within joined projects. Only the assignee or Admin can change a task's status. scope limits SQL reads, including single-ID lookups and dashboard queries. Changing an ID cannot grant membership. A project owner must also join the project to receive assignments.

## Relationships and consistency

Users and projects form a many-to-many relationship through project_members. Its composite primary key prevents duplicate membership. The task's project and assignee must match a membership pair. Comments reference a task and a user. Deleting a project cascades to tasks, comments and memberships. Removing a single member requires reassigning all their tasks first. An account with open work cannot be disabled.

server/db.js uses BEGIN IMMEDIATE for synchronous writes. If a membership change fails halfway, rollback restores the project and all members. A task or project edit includes its previously read version. When two requests share that version, the first committed edit increments it. The next sees a mismatch and returns 409. Reusing a request key after a network failure replays the saved ID. A different payload with the same key returns 409. Separate submissions with new keys may intentionally have identical titles.

## Business rules

To Do → In Progress → Review → Completed. Review can also return to In Progress for revisions. Completed is final. The workflow map checks the next status on the server. New tasks start in To Do. Editing ordinary fields cannot skip the status endpoint.

Project progress equals round(100 × completed / total). A left join preserves empty projects. COUNT(t.id) ignores the missing side and COALESCE returns zero for no tasks. Two completed tasks out of five give 40%. Dashboard completion uses all accessible tasks, so larger projects contribute more. Pending includes every unfinished task. Overdue is the subset whose due date precedes today's calendar date in Asia/Kolkata. A task due today stays on time all day.

The memberships index supports visibility checks by user. project_tasks helps lookups by project or membership. task_dates and task_status support sorting and filtering. discussion supports reading a task's comments in order. Substring searches may scan rows.

## Practice changes

- Add a Critical priority by migrating the SQLite CHECK constraint, updating priorities in server/app.js and client/main.jsx, adding a CSS color and testing create, edit and filters. Editing CREATE TABLE IF NOT EXISTS alone leaves an existing database unchanged.
- To debug overdue counts, test yesterday, today and tomorrow with both open and completed records. Check the same predicate in the dashboard and list.
- To demonstrate permissions, run npm test and open test/api.test.js. Explain why the API rejects a Member's DELETE even when the UI hides that button.
