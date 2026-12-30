# REST API

Base URL http://127.0.0.1:3000/api. Send JSON with Content-Type application/json. All routes after authentication require Authorization: Bearer TOKEN. Read endpoints return JSON objects or arrays. Successful creates return HTTP 201. Other successes return 200. Resource writes return an ID, for example `{"id":1}`. Fetch the resource again for the latest version. For safe retries include the same unique Idempotency-Key with the same resource write. Login and registration do not use this key.

## Example session in a blank database

GET /setup returns `{"first":true}` before the first registration.

POST /auth/register with a new email and an 8–128 character password. Substitute your own password.

```json
{"name":"Sam","email":"sam@example.test","password":"<your password>"}
```

POST /auth/login accepts the same email and password without the name. Both auth endpoints return `{"token":"<JWT>"}`. The following examples assume Sam is the first user and the database is empty.

POST /projects

```json
{"name":"Launch","description":"First release","start_date":"2027-01-01","deadline":"2027-01-30","members":[1]}
```

POST /tasks

```json
{"project_id":1,"assigned_to":1,"title":"Design","description":"Draft layout","priority":"High","due_date":"2027-01-12"}
```

GET /tasks?project=1&search=des&size=10&page=1

```json
{"page":1,"size":10,"total":1,"items":[{"id":1,"project_id":1,"assigned_to":1,"title":"Design","description":"Draft layout","priority":"High","due_date":"2027-01-12","status":"To Do","version":1,"project":"Launch","assignee":"Sam"}]}
```

PATCH /tasks/1/status with `{"status":"In Progress","version":1}` returns `{"id":1}`. POST /tasks/1/comments with `{"comment":"Draft ready"}` returns the comment ID.

## Route reference

| Route | Input or response |
|---|---|
| GET /dashboard | Caller, today in India, scoped projects with progress, total, pending, completed, overdue and nonempty status groups |
| GET /users | Admin only. Array of account IDs, names, emails, roles and active flags |
| PATCH /users/:id | Admin only. Send {"active":false} or {"active":true} |
| GET /projects | Accessible projects with members and counts |
| GET /projects/:id | Project fields, version and members |
| POST /projects | Admin only. Use the project example above |
| PUT /projects/:id | Admin only. Same fields plus current version. Supply the entire member ID array |
| DELETE /projects/:id | Admin only. JSON body with current version, e.g. {"version":1} |
| GET /tasks | Optional search, project, assignee, status, priority, pending=1, overdue=1, sort=desc, page and size (max 100). Default earliest first |
| GET /tasks/:id | Task fields plus project name, assignee and comments with UTC timestamps |
| POST /tasks | Admin only. See example. Priority Low, Medium or High |
| PUT /tasks/:id | Admin only. Title, description, priority, due_date, assigned_to and current version. Project fixed |
| PATCH /tasks/:id/status | Admin or assignee. Send status and current version |
| POST /tasks/:id/comments | Any viewer of this task. Send comment up to 2000 characters |

Errors return JSON e.g. HTTP 400 `{"error":"Invalid status transition"}`. Other codes include 401 for expired or missing authentication, 403 for insufficient permissions, 404 for unavailable resources, 409 for conflicts, 413 for oversized bodies and 500 for unexpected errors. On a version conflict, reload before retrying. Empty results are HTTP 200 with an empty array or empty items list.
