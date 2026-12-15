# Apple Master

> A community movie app for discovering films, sharing recommendations and coordinating movie nights with friends.

**[Live demo: https://apple-master-cvgwawe3egcscwej.swedencentral-01.azurewebsites.net/](https://apple-master-cvgwawe3egcscwej.swedencentral-01.azurewebsites.net/)**

![Apple Master home page](docs/screenshots/home.png)

## Description

Apple Master is a community movie application for discovering films, sharing recommendations, and coordinating movie watching with friends and groups.

Recommendations and movie ideas easily get lost in WhatsApp group chats, and long public toplists feel impersonal. Apple Master keeps everything in one place: small friend groups collect shared watchlists, rate movies with short reviews and keep the discussion around the movies they actually care about. The app does not stream movies; it is a recommendation and coordination platform.

Apple Master combines a React and Vite frontend with an Express and Node.js backend and a PostgreSQL database. Users can search for movies through TMDB, view movie details, create and browse groups, maintain shared movie lists, and write ratings and reviews. The application can be started as a complete development environment with Docker Compose.

## Features

Implemented:

- **Movies:** Browse popular movies on the home page without logging in, search movies by title (live suggestions in the header and a full results page), and view details with poster, genres, runtime and trailer.
- **Accounts:** Registration, login and logout. Sessions use an HttpOnly cookie; passwords are hashed with Argon2.
- **Personal lists:** Create, rename and delete your own movie lists, add and remove movies, and add a movie to a list directly from its page. A movie cannot be added to the same list twice.
- **Groups:** Create public or closed groups, browse and search groups with pagination, and join public groups directly. Closed groups are invite-only: admins invite users by username, and invited users accept or decline.
- **Group management:** Admin and member roles, removing members, granting and revoking admin rights, leaving a group (the last admin must appoint a successor first, and a group is deleted when its last member leaves).
- **Group lists:** Shared movie lists that belong to a group and are visible to its members.
- **Reviews:** 1–5 star rating with a short comment (max 280 characters, with a live character counter) saved as one review. Edit or delete your own review (deletion asks for confirmation), see your review among the others, and see all your reviews on the "Arvostelusi" page. There are no like buttons.
- **UI:** Light and dark theme, responsive layout with a mobile bottom navigation, loading skeletons and a Finnish-language interface.

## Screenshots

| | |
|---|---|
| ![Movie details](docs/screenshots/movie-details.png) | ![Browse groups](docs/screenshots/groups-browse.png) |
| Movie page | Browse groups |
| ![Group page](docs/screenshots/group-detail.png) | ![Movie lists](docs/screenshots/lists.png) |
| Group page (admin view) | Personal and group lists |

### Reviews

A review is a 1–5 star rating with a short comment (max 280 characters, with a live character counter). Your own review is highlighted at the top of the list and can be edited or deleted. There are no like buttons.

![Writing a review with star rating and character counter](docs/screenshots/review-form.png)

![Reviews of a movie with the user's own review highlighted](docs/screenshots/reviews-list.png)

### Group discussion

One or two sentences describing how the discussion works, for example: Members discuss in the group page and reply to movie suggestions. Admins can remove inappropriate messages.

![Group discussion](docs/screenshots/group-discussion.png)

### Themes and mobile

<p>
  <img src="docs/screenshots/theme-light.png" width="49%" alt="Light theme">
  <img src="docs/screenshots/theme-dark.png" width="49%" alt="Dark theme">
</p>

<p>
  <img src="docs/screenshots/mobile.png" width="32%" alt="Mobile home page with bottom navigation">
  <img src="docs/screenshots/mobile-light.png" width="32%" alt="Mobile movie page with reviews">
  <img src="docs/screenshots/mobile2.png" width="32%" alt="Mobile groups view">
</p>

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, React Router, Axios, Tailwind CSS |
| Backend | Node.js 24, Express, `pg` (node-postgres), `jsonwebtoken`, `argon2` |
| Database | PostgreSQL |
| External API | [TMDB](https://www.themoviedb.org/) (movie data, posters via TMDB's CDN) |
| Tooling | Docker and Docker Compose, ESLint |

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>React SPA (Vite, :5173)"] -->|"/api (REST, cookie session)"| API["Express API (:3000)"]
    API --> DB[("PostgreSQL")]
    API -->|"movie data"| TMDB["TMDB API"]
    Browser -.->|"posters"| CDN["TMDB image CDN"]
```

In development the Vite dev server proxies `/api` requests to the backend. In production the Express server also serves the built frontend from `dist/`.

## Getting Started

### Dependencies

- Docker Desktop with Docker Compose
- Node.js 24.x and npm (for running the application without Docker)
- A TMDB API key
- Git

### Installing

Clone the repository and enter the project directory:

```bash
git clone https://github.com/HenriEkorre/apple_master.git
cd apple_master
```

Create a local environment file:

```bash
cp .env.example .env
```

Add your TMDB API key to `.env`:

```text
TMDB_API_KEY=your_tmdb_api_key
```

Do not commit `.env` or expose API keys and JWT secrets in source control.

On Windows PowerShell use `Copy-Item .env.example .env` instead of `cp`.

### Executing program

#### Docker Compose

1. Start Docker Desktop.
2. Build and start the frontend, backend, and PostgreSQL services:

```bash
docker compose up --build
```

3. Open the application at [http://localhost:5173](http://localhost:5173).
4. Check the backend and database connection at [http://localhost:3000/api/health](http://localhost:3000/api/health).

To stop the services:

```bash
docker compose down
```

#### Local development

1. Install the dependencies:

```bash
npm ci
```

2. Start PostgreSQL and configure the database values in `.env`.
3. Start the backend in one terminal:

```bash
npm run dev:api
```

4. Start the frontend in another terminal:

```bash
npm run dev:web
```

The frontend is available at [http://localhost:5173](http://localhost:5173), and the backend runs on port `3000`.

### Environment variables

Besides `TMDB_API_KEY`, the backend reads the following values from `.env`:

| Variable | Required | Description |
|---|---|---|
| `TMDB_API_KEY` | yes | Your TMDB API key. |
| `JWT_SECRET` | yes | Secret used to sign session tokens. Use a long random value, for example `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. |
| `APP_ORIGIN` | production | Public origin of the app (must use HTTPS in production). The backend rejects state-changing requests from other origins. Defaults to `http://127.0.0.1:5173` in development. |
| `NODE_ENV` | no | `production` enables secure cookies, the HTTPS redirect and serving the built frontend. |
| `PORT` | no | Backend port (default `3000`). |
| `DB_EXPOSED_PORT` | no | Host port of the PostgreSQL container in Docker Compose. |
| database settings | yes | Database host, name, user and password. See `.env.example` for the exact variable names. |

### Database setup

The database schema is defined in the SQL file in the repository root ([schema file name], for example `apple-master-v1.sql`). When running without Docker, create the tables once with:

```bash
psql -U <user> -d <database> -f <schema file>.sql
```

> **Warning:** the schema file begins with `DROP TABLE` statements. Running it against a database that already contains data deletes that data.

## Project structure

```text
apple_master/
├── api/                    Express backend
│   ├── app.js              App setup, middleware and route mounting
│   ├── index.js            Server entry point
│   ├── controllers/        Request handlers (auth, movies, groups, lists, reviews, ...)
│   ├── middleware/         Authentication and error handling
│   ├── models/             Database connection
│   └── routes/             Express routers
├── src/                    React frontend
│   ├── components/         Reusable UI components (Sidebar, Header, MovieCard, ...)
│   ├── pages/              Route-level pages (Home, MovieDetails, Groups, Lists, ...)
│   ├── AuthProvider.jsx    Login state (React Context)
│   ├── ThemeProvider.jsx   Light / dark theme
│   └── App.jsx             Routes and layout
├── [schema file].sql       Database schema
├── docker-compose.yml
├── .env.example
└── README.md
```

## Database

PostgreSQL is the only data store. Movie data is not copied into the database: rows keep only the TMDB movie id, and the details and posters are fetched from TMDB.

```mermaid
erDiagram
    users {
        int id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        boolean two_factor_enabled
        timestamptz created_at
    }

    password_reset_tokens {
        int id PK
        int user_id FK
        varchar token_hash UK
        timestamptz expires_at
        timestamptz used_at
        timestamptz created_at
    }

    groups {
        int id PK
        varchar name
        text description
        group_type_enum type
        int creator_id FK
        timestamptz created_at
    }

    group_members {
        int id PK
        int group_id FK
        int user_id FK
        group_role_enum role
        member_status_enum status
    }

    lists {
        int id PK
        varchar title
        owner_type_enum owner_type
        int owner_id
        boolean is_public_link
        visibility_type_enum visibility
        timestamptz created_at
    }

    list_groups {
        int list_id PK
        int group_id PK
        timestamptz shared_at
    }

    list_movies {
        int id PK
        int list_id FK
        int tmdb_movie_id
        int added_by FK
        timestamptz added_at
    }

    reviews {
        int id PK
        int user_id FK
        int tmdb_movie_id
        decimal rating
        text comment
        visibility_type_enum visibility
        timestamptz created_at
    }

    suggestions {
        int id PK
        int group_id FK
        int author_id FK
        int tmdb_movie_id
        text description_md "max 5000 characters"
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        int deleted_by FK
    }

    suggestion_replies {
        int id PK
        int suggestion_id FK
        int author_id FK
        text body_md "1-5000 trimmed characters"
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        int deleted_by FK
    }

    suggestion_interests {
        int suggestion_id PK, FK
        int user_id PK, FK
        timestamptz created_at
    }

    users ||--o{ password_reset_tokens : "requests"
    users ||--o{ groups : "creates"
    users ||--o{ group_members : "joins"
    groups ||--o{ group_members : "contains"
    users |o..o{ lists : "owns_user"
    groups |o..o{ lists : "owns_group"
    lists ||--o{ list_groups : "shared_with"
    groups ||--o{ list_groups : "receives_shared"
    lists ||--o{ list_movies : "contains"
    users ||--o{ list_movies : "adds"
    users ||--o{ reviews : "writes"
    groups ||--o{ suggestions : "contains"
    users ||--o{ suggestions : "writes"
    suggestions ||--o{ suggestion_replies : "has"
    users ||--o{ suggestion_replies : "writes"
    suggestions ||--o{ suggestion_interests : "receives"
    users ||--o{ suggestion_interests : "marks"
```

| Table | Purpose |
|---|---|
| `users` | Accounts. The email address is private and never shown to other users. |
| `password_reset_tokens` | Single-use, expiring tokens for the password reset flow (stored as hashes). |
| `groups` | Public or closed groups and their creator. |
| `group_members` | Membership with a role (`admin` / `member`) and a status. A `pending` status is an invitation that has not been accepted yet. |
| `lists` | Movie lists owned by a user or a group (`owner_type` + `owner_id`). |
| `list_groups` | Which groups a user's list is shared with (only used for user-owned lists with `shared` visibility). |
| `list_movies` | Movies on a list, stored as TMDB ids. A movie can be on a list only once. |
| `reviews` | One review per user and movie: star rating, short comment and visibility (`private`, `group`, `public`). |
| `suggestions`, `suggestion_replies`, `suggestion_interests` | Group movie suggestions with Markdown descriptions, replies and "interested" marks. Deletion is soft (`deleted_at`, `deleted_by`), and one user can mark interest in a suggestion only once (composite primary key). |

### List visibility

A `CHECK` constraint limits which owner type can use which visibility:

| Owner | Allowed visibility |
|---|---|
| User | `private` (owner only), `shared` (owner and members of the selected groups), `public` |
| Group | `private` (group members only), `public` |

A group-owned list cannot be `shared`. The groups of a group-owned list are always defined by `lists.owner_id`, and `list_groups` is used only when a user's own list is shared with one or more groups.

### Notes

- `lists.owner_id` points to a user or a group depending on `owner_type`, so it is not a foreign key. Deleting a group or a user therefore needs explicit clean-up of their lists in the application code.
- Some tables support features that are still in progress (see [Features](#features)).
- The [technical specification](docs/tekninenmäärittely.md) describes the data model and the planned API in more detail.

## API overview

All endpoints are under `/api`. "Optional" means that the endpoint works without logging in but returns more for a logged-in user.

| Area | Endpoint | Login | Description |
|---|---|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | -/ required for `me` | Registration, session handling and current user |
| Movies | `GET /movies/popular`, `GET /movies/search?q=`, `GET /movies/:id` | - | Popular movies, title search and movie details |
| Groups | `GET /groups/my`, `GET /groups/browse`, `GET /groups/search`, `GET /groups/invitations`, `GET /groups/:groupId` | required | Own groups, paginated browsing, search, received invitations and group details |
| Groups | `POST /groups`, `POST /groups/:groupId/join`, `POST /groups/:groupId/invitations`, `POST /groups/:groupId/accept` | required | Create, join a public group, invite a user, accept an invitation |
| Groups | `DELETE /groups/:groupId/membership`, `DELETE` and `PATCH /groups/:groupId/members/:userId` | required | Leave a group, remove a member, change a member's role |
| Lists | `GET /lists/my`, `GET /lists/group/:groupId`, `GET /lists/:id` | required | Own lists, a group's lists, a single list with its movies |
| Lists | `POST /lists`, `PATCH /lists/:id`, `DELETE /lists/:id` | required | Create, rename and delete a list |
| Lists | `POST /lists/:id/movies`, `DELETE /lists/:id/movies/:tmdbMovieId` | required | Add or remove a movie |
| Reviews | `GET /reviews/movie/:tmdbId` | optional | Reviews, summary and your own review |
| Reviews | `PUT` and `DELETE /reviews/movie/:tmdbId`, `GET /reviews/my` | required | Create or edit your review, delete it, list all your reviews |
| System | `GET /health` | - | Backend and database health check |

The routers in `api/routes` are the source of truth for the full list.

## Testing and linting

```bash
npm run test
npm run lint
```

## Security

- Passwords are hashed with Argon2 and are never returned by the API.
- The session JWT is stored in an HttpOnly, SameSite=Lax cookie (Secure in production) and expires after 30 minutes.
- The `Origin` header is validated for all state-changing requests (POST, PUT, PATCH, DELETE), and production traffic is redirected to HTTPS.
- All database queries are parameterised, input is validated on the server, and ownership and role checks are enforced on the backend.
- Email addresses are never shown to other users.
- Secrets live in `.env` and are kept out of the repository.

## Documentation

- [Requirements specification](docs/vaatimusmäärittely.md) (in Finnish), including the use case diagram
- [Technical specification](docs/tekninenmäärittely.md) (in Finnish)

## Help

If a service does not start, inspect its status and logs:

```bash
docker compose ps
docker compose logs backend
docker compose logs database
```

If port `5432` is already in use, stop the local PostgreSQL service or change `DB_EXPOSED_PORT` in `.env`. To reset the Docker database, including all stored data, run:

```bash
docker compose down -v
```

For development checks, run:

```bash
npm run test
npm run lint
```

If the movie lists are empty or the backend answers with errors, check that `TMDB_API_KEY` in `.env` is valid.

## Known limitations

- Sessions last 30 minutes and are not refreshed automatically.
- Movie details are fetched from TMDB on every request. There is no caching layer yet.
- A list can contain up to 50 movies, and a movie page shows up to 50 reviews.
- The interface is available in Finnish only.


## Scrum & Project Management

Development followed an iterative Scrum process managed in **GitHub Projects**. Features were broken down into issues in the product backlog, prioritized for sprints and tracked through to completion.

| GitHub Projects Insights | Product Backlog |
|---|---|
| ![GitHub Projects Insights](docs/screenshots/project-insights.png) | ![GitHub Projects Backlog](docs/screenshots/backlog.png) |
| Sprint progress and task status breakdown | Prioritized issues and sprint assignments |