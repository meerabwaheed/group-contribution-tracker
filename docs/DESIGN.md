# Group Project Contribution Tracker - Design Analysis and Implementation Plan

This document records the design visible in the ten supplied UML diagrams. It does not infer missing exact labels or multiplicities. Items that cannot be determined reliably are listed under **Unresolved clarification items**.

## Implementation decisions

The project is built with React, Express.js, and MySQL:

- **Frontend:** React 19 with Vite (`frontend/`).
- **Backend:** Node.js with Express 5 (`backend/`), exposing a JSON API under `/api`.
- **Database:** MySQL 8, accessed with `mysql2` and versioned SQL migration files.
- **Authentication:** bcrypt password hashes and a JWT in an HttpOnly cookie. Roles are administrator, instructor, and student.
- There is no separate repository layer; controllers query MySQL directly.
- The diagrams' Group is represented by a project and its members (`project_members`).
- Task states are `todo`, `in_progress`, and `done`. The diagram's separate Uploaded state is not implemented.
- `tasks.progress` is 0-100. Progress of 100 sets the task to `done`, and `done` sets progress to 100.
- Inactivity alerts are created for students who have unfinished tasks and no activity for 7 days. They are shown to the student and the instructor, and emailed when SMTP is configured.

### Contribution score

Each student's score in a project is out of 100:

`score = 60 x (student's completed tasks / all members' completed tasks) + 40 x (student's commits / all members' matched commits)`

- Commits are matched to students by email address, then by GitHub username.
- Commits that match no project member are left out.
- A part counts as 0 while nobody has completed tasks or matched commits for it.
- The score is calculated when a project is opened and is not stored.
- Students see only their own score. Administrators see every score, and instructors see the scores in their own projects.

## 1. Use case diagram

### Actors

- **User (Student)**: the student/member who works on assigned tasks and views personal contribution history.
- **Instructor (Main)**: the instructor who manages groups, monitors students, compares performance, and generates reports.
- **GitHub REST API**: external GitHub actor used to check repository access, retrieve activities, and support GitHub synchronization.
- **Email Service**: external email actor associated with inactivity alerts.

### Student capabilities visible in the use case diagram

- Login.
- Create Task.
- Upload Task.
- View Assigned Tasks.
- Update Task Progress.
- View My Contribution History.
- Link GitHub Repository.
- Sync GitHub Activity.
- Receive Inactivity Alert.

### Instructor capabilities visible in the use case diagram

- Login.
- Manage Groups.
- Manage Group Members.
- Monitor All Students.
- View Group Progress.
- Compare Student Performance.
- Generate Contribution Reports.
- Sync GitHub Activity.
- Receive Inactivity Alert.

### Use case relationships visible in the diagram

- **Link GitHub Repository** is associated with GitHub REST API.
- **Sync GitHub Activity** includes/uses:
  - Check Repository Access.
  - Retrieve GitHub Activities (Commits, PRs, Logs).
  - Match GitHub Commits with Tasks.
  - Calculate Contribution Score.
- **Receive Inactivity Alert** is associated with Email Service.
- The diagram does not clearly show which human actor receives the inactivity alert.

## 2. Class diagram

The class diagram contains the following classes. Exact attributes and methods that are unreadable are marked unresolved.

### User

Visible attributes:

- `userID: int`
- `name: string`
- `role: string`
- `githubUsername: string`

Visible methods:

- `login()`
- `viewAssignedTasks()`
- `viewContributionHistory()`

The class diagram also appears to show email and password fields, but the exact names/types are unreadable.

### Task

Visible attributes:

- `taskID: int`
- `title: string`
- `description: string`
- `projectID: int`
- `createdBy: int`
- `createdDate: date`
- `dueDate: date`
- `status: string`

Visible methods:

- `createTask()`
- `uploadTask()`
- `updateProgress()`
- `viewTask()`

The exact visibility and spelling of `createdBy`/`createBy` are unresolved.

### Project

Visible attributes:

- `projectID: int`
- `name: string`
- `description: string`
- `startDate: date`
- `endDate: date`
- `status: string`

Visible method:

- `monitorStatus()`

The object diagram shows a possible `budget` attribute, but it is not confirmed in the class diagram.

### Group

Visible attributes:

- `groupID: int`
- `name: string`
- `projectID: int`
- `leaderID: int`

Visible methods appear to include group/member management, but exact method names are unreadable.

### Contribution

Visible attributes:

- `contributionID: int`
- `userID: int`
- `projectID: int`
- `taskID: int`
- `githubRepo: string`
- `linesOfCode: int`
- `commits: int`
- `contributionDate: date`

Visible method:

- `viewHistory()`

The class diagram may show additional contribution score or date fields, but exact labels are unreadable.

### GitHubIntegration

Visible attributes:

- `repoURL: string`
- `pullRequests: int`
- `commitCount: int`
- `lastSync: date`

Visible methods:

- `syncRepository()`
- `fetchCommits()`
- `matchCommits()`
- `calculateContribution()`

The exact class name and exact attribute/method spelling are partially unreadable.

### InactivityAlert

Visible attributes:

- `alertID: int`
- `userID: int`
- `date: date`

Visible method:

- `sendEmailAlert()`

The exact alert type/message fields are unreadable.

### Report

Visible attributes:

- `reportID: int`
- `generatedBy: int`
- `period: string`
- `type: string`
- `createdDate: date`
- `details: string`

Visible methods:

- `generateReport()`
- `exportReport()`

The exact report type and period fields may have different names.

### Relationships visible in the class diagram

The following relationships are visible, but exact relationship names and multiplicities are not:

- User is associated with Group.
- Group is associated with Project.
- Project contains/has Tasks.
- Project is linked with GitHubIntegration.
- User creates/records Contribution.
- Project has/records Contribution.
- Task has/records Contribution.
- Contribution generates Report.
- User generates Report.
- InactivityAlert is sent to/associated with User.
- Group manages Project members.

No multiplicity labels are visible on the class diagram. Standard multiplicities must not be assumed.

## 3. Object diagram

The object diagram shows these object instances:

- `user1: User`
- `user2: User`
- `user3: User`
- `project1: Project`
- `group1: Group`
- `githubIntegration1: GitHubIntegration`
- `task1: Task`
- `contribution1: Contribution`
- `report1: Report`

Visible object values are:

- `user1` appears to be named **Moha**.
- `user2` appears to be named **Arisha**.
- `user3` appears to be named **Amira**.
- `project1` appears to be named **Group Alpha** and described as a Docker project.
- `task1` appears to be **Create Login UI** and is in **In Progress**.
- `group1` appears to be **Group Alpha**.
- `githubIntegration1` appears to be a GitHub integration linked to project1.
- `contribution1` appears to belong to user1 and task1.
- `report1` appears to be an individual report.

Exact IDs, emails, GitHub usernames, dates, project dates/budget/status, repository URL, lines of code, commits, report period/type/details, and relationship endpoints are unreadable or ambiguous. They must be confirmed before implementation.

## 4. Sequence diagram

The sequence diagram has lifelines for:

- User (Student).
- Instructor (Main).
- Group Project Tracker.
- GitHub REST API.
- Email Service.

### Workflow visible in the sequence diagram

1. User logs in.
2. User logs in again/requests login validation.
3. Instructor logs in.
4. Instructor manages groups.
5. Instructor manages group members.
6. User creates a task.
7. User uploads a task.
8. User views assigned tasks.
9. User updates task progress.
10. User links a GitHub repository.
11. Group Project Tracker checks GitHub repository access.
12. GitHub REST API returns repository access/confirmation.
13. GitHub REST API retrieves GitHub activities.
14. Group Project Tracker receives GitHub activities.
15. Group Project Tracker matches commits with tasks.
16. Group Project Tracker calculates the contribution score.
17. User views contribution history.
18. Instructor monitors all student status.
19. Instructor views group progress.
20. Instructor compares student performance.
21. Instructor generates contribution reports.
22. Instructor receives a generated report.
23. Student/instructor receives inactivity alert.
24. Email Service sends the inactivity alert.
25. Group Project Tracker sends/records inactivity alert.
26. The diagram shows a final return/alert acknowledgment.

The exact numbered messages 12–26 and their return directions are unreadable. The above list is a high-level reconstruction only and must be confirmed.

## 5. Collaboration diagram

The collaboration diagram has:

- User (Student).
- Instructor (Main).
- Group Project Tracker.
- GitHub REST API.
- Email Service.

### Workflow visible in the collaboration diagram

1. Login.
2. Manage Groups.
3. Manage Group Members.
4. Sync GitHub Activity.
5. View Group Progress.
6. Compare Student Performance.
7. Link GitHub Repository.
8. View My Contribution History.
9. Link GitHub Repository.
10. Check Repository Access.
11. Retrieve GitHub Activities.
12. Match GitHub Commits with Tasks.
13. Calculate Contribution Score.
14. Generate Contribution Reports.
15. Monitor All Students Status.
16. Student inactive: Send Inactivity Alert.
17. Receive Inactivity Alert.

The exact numbered collaboration messages 10–16 and the exact recipient of step 17 are unreadable. The diagram also appears to show a separate `16.1 Receive Inactivity Alert` message.

## 6. Activity diagram

The activity diagram uses swimlanes for:

- User (Student).
- System.
- Instructor (Main).

### Workflow visible in the activity diagram

1. Start.
2. User logs in.
3. System validates login.
4. User creates a task.
5. User uploads a task.
6. User views assigned tasks.
7. User updates task progress.
8. User views contribution history.
9. User links a GitHub repository.
10. System checks repository access.
11. System retrieves GitHub activities.
12. System matches commits with tasks.
13. System calculates contribution score.
14. Instructor monitors all student status.
15. Instructor views group progress.
16. Instructor compares student performance.
17. Instructor generates contribution reports.
18. System sends inactivity alert.
19. User/instructor receives inactivity alert.
20. End.

Exact activity labels, decision guards, merge/join nodes, and swimlane assignments are unreadable in the supplied image. The above is a high-level reconstruction only.

## 7. State machine diagram

### States

- **Created**
- **Uploaded**
- **In Progress**
- **Completed**

### Initial/final markers

- Initial marker -> Created.
- Completed -> final marker.

### Transitions visible

| From | To | Trigger/guard | Entry/action |
|---|---|---|---|
| Initial | Created | `createTask()` | `entry / saveTask()` |
| Created | Uploaded | `uploadTask()` | `entry / showOnTaskBoard()` |
| Uploaded | In Progress | `updateProgress()` | `do / matchCommits()` |
| In Progress | In Progress | `updateProgress()` with `progress < 100` | self-transition |
| In Progress | Completed | `updateProgress()` with `progress = 100` | `entry / recordCompletion()` |
| Completed | Final | none visible | none visible |

The exact trigger spelling and guard syntax must be confirmed. The diagram also does not show whether Completed has an exit action or whether the final transition is automatic.

## 8. Package diagram

### Packages visible

- **Presentation**
  - Web Frontend.
- **Business Logic**
  - Login.
  - Group.
  - Task Board.
  - Report.
  - GitHub Sync.
  - Monitoring.
- **Data Access**
  - Database.
- **External Services**
  - GitHub REST API.
  - Email Service.

### Dependencies visible

- Presentation -> Business Logic: `«import»`.
- Business Logic -> Data Access: `«access»`.
- GitHub Sync -> GitHub REST API: `«access»`.
- Monitoring -> Email Service: `«access»`.

The package diagram does not show a separate repository/service layer. It also does not show whether every business package accesses Database directly or through a shared data-access package.

## 9. Component diagram

### Components visible

- Web Frontend.
- Login Module.
- Group Module.
- GitHub Sync Module.
- Task Board Module.
- Report Module.
- Monitoring Module.
- Database.
- GitHub REST API.
- Email Service.

### Interfaces visible

- `ILogin`
- `IGroup`
- `IGitHubSync`
- `ITask`
- `IReport`
- `IMonitor`
- `IData`
- `IRepository`
- `INotify`

### Connections visible

- Web Frontend connects to Login, Group, GitHub Sync, Task Board, Report, and Monitoring modules through their interfaces.
- Login/Group/Task Board/Report modules connect to Database through `IData`.
- GitHub Sync connects to GitHub REST API through `IRepository`.
- Monitoring connects to Email Service through `INotify`.
- The component diagram does not show a separate repository component, despite `IRepository`.

## 10. Deployment diagram

### Nodes visible

- Student PC.
- Instructor PC.
- Application Server.
- Web Server.
- GitHub Server.
- Database Server.
- Email Server.

### Artifacts/environments visible

- Web Browser on Student PC.
- Web Browser on Instructor PC.
- Web Server environment on Application Server.
- Login Module, Group Module, GitHub Sync Module, Task Board Module, Monitoring Module, and Report Module artifacts on Web Server.
- GitHub REST API on GitHub Server.
- SQL Server environment on Database Server.
- `tracker_db` artifact/database on Database Server.
- Email Service on Email Server.

### Protocols visible

- Student PC -> Application Server: HTTPS.
- Instructor PC -> Application Server: HTTPS.
- Application Server -> GitHub Server: HTTPS.
- Application Server -> Database Server: TCP/IP.
- Application Server -> Email Server: SMTP.

The deployment diagram shows SQL Server, but the implementation uses MySQL. The diagram's Database Server node should be updated to MySQL.

## 11. Architecture and folder structure

```text
group project contribution trackor/
├── backend/
│   └── src/
│       ├── app.js              Express app and routes
│       ├── server.js           Server start
│       ├── config/             MySQL connection pool
│       ├── controllers/        Auth and project logic
│       ├── db/                 Database creation and migrations
│       ├── middleware/         Authentication, roles, validation
│       ├── routes/             API endpoints
│       ├── services/           Scoring, inactivity alerts, email
│       └── validation/         Zod schemas
├── frontend/
│   └── src/
│       ├── App.jsx             React screens
│       ├── views.jsx           Monitoring, history, reports, alerts
│       ├── brand.js            App name
│       ├── api.js              API requests
│       └── app.css             Styles
├── scripts/
│   └── dev.js                  Starts frontend and backend together
└── docs/
    └── DESIGN.md
```

## 12. Unreadable, missing, or contradictory items

1. **Class attributes/methods unreadable**: exact email/password fields, Group methods, GitHubIntegration exact class spelling, Report exact fields, and additional fields/methods are not reliably readable.
2. **Class multiplicities missing**: no multiplicities are shown on the class diagram.
3. **Object exact values unreadable**: IDs, emails, GitHub usernames, dates, repository URL, lines of code, commits, report details, and relationship endpoints are not reliably readable.
4. **Object multiplicities missing**: object links do not show multiplicity.
5. **Sequence steps 12–26 unreadable**: exact messages, return directions, lifeline activations, and numbered labels are not reliably readable.
6. **Collaboration steps 10–16 unreadable**: exact numbered messages and the `16.1` receive-alert message are not reliably readable.
7. **Activity labels/guards unreadable**: exact decision guards, merge/join nodes, and swimlane assignments are not reliably readable.
8. **Use case alert recipient contradiction**: the use case diagram associates Receive Inactivity Alert with Email Service but does not clearly link it to Student or Instructor. Collaboration/sequence text suggests a student receives the alert.
9. **Use case actor capabilities conflict**: the use case diagram shows Instructor with Sync GitHub Activity, while the sequence/collaboration workflow appears to have the student linking/synchronizing GitHub. Exact actor ownership must be confirmed.
10. **State machine trigger/guard exactness**: exact trigger names and guard syntax are not reliably readable.
11. **State machine final transition**: Completed -> final marker is shown, but the trigger is not shown.
12. **Package data access ambiguity**: Business Logic -> Data Access `«access»` is shown, but the component diagram shows modules connecting directly to Database via `IData`.
13. **Component repository ambiguity**: `IRepository` is shown, but no repository component is shown.
14. **Deployment database mismatch**: the deployment diagram shows SQL Server, but the implementation uses MySQL.
15. **Database name mismatch**: the deployment diagram shows `tracker_db`, while the default MySQL database is `group_project_tracker`.
16. **Class/object relationship set incomplete**: exact relationship names and endpoints are not reliably readable.
17. **Project budget/status**: object diagram appears to show budget and status values, but the class diagram does not confirm `budget`.
18. **Task createdBy/createBy spelling**: exact attribute spelling is unreadable.
19. **GitHubIntegration vs GitHub Sync naming**: class diagram uses GitHubIntegration, component/package use GitHub Sync, and use case uses Sync GitHub Activity.
20. **Report period/type**: exact report period and type values are unreadable.

## 13. Implementation status

### Done

1. React and Express.js project setup with MySQL migrations.
2. Login, logout, roles, and account management.
3. Projects and project members.
4. Task creation by instructors and students, with progress updates.
5. GitHub commit synchronization (latest 100 commits), matched to students and tasks.
6. Contribution score for each student in a project.
7. Student contribution history.
8. Instructor monitoring and comparison.
9. Inactivity alerts after 7 days, with optional email.
10. Dashboard and a printable report with scores.
11. Unit tests for scoring and commit matching.

### Differences from the diagrams

1. Creating a task puts it on the task board immediately, so there is no separate Upload step.
2. Pull requests and lines of code are not collected; only commits are.
3. The GitHub repository is linked by the instructor.
