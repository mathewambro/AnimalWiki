# AnimalWiki

AnimalWiki is a simple full-stack animal encyclopedia. Users can create an account, add and manage animal profiles, and look up extra information from Wikipedia.

## Technologies
- Frontend: HTML, CSS, vanilla JavaScript
- Backend: Node.js and Express
- Database: PostgreSQL
- Authentication: bcrypt password hashing and JSON Web Tokens
- External API: Wikimedia REST API / Wikipedia page summaries

## Features
- Register, log in, and log out
- Passwords are hashed before storage
- Protected user-specific animal entries
- Create, read, update, and delete animal profiles
- Wikipedia lookup for animal descriptions and thumbnails
- Responsive layout

## Local setup
1. Install Node.js 18 or newer.
2. Create a PostgreSQL database (a hosted Neon database works too).
3. Install packages with `npm install`.
4. Copy `.env.example` to `.env`.
5. Set `DATABASE_URL` to your PostgreSQL connection string.
6. Set `JWT_SECRET` to a long random secret.
7. Run `npm start`.
8. Open `http://localhost:3000`.

The server creates the `users` and `animals` tables automatically.

## API routes

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Log in |
| GET | `/api/auth/me` | Check current user |
| GET | `/api/animals` | List the user's animals |
| POST | `/api/animals` | Add an animal |
| PUT | `/api/animals/:id` | Edit an animal |
| DELETE | `/api/animals/:id` | Delete an animal |
| GET | `/api/wiki/:animal` | Look up an animal on Wikipedia |
| GET | `/api/health` | Check server status |

All animal routes and the Wikipedia lookup require a logged-in user.

## Deployment on Render
1. Push the project to GitHub.
2. Create a Render Web Service connected to the repository.
3. Build command: `npm install`
4. Start command: `npm start`
5. Add environment variables:
   - `DATABASE_URL`: hosted PostgreSQL connection string
   - `JWT_SECRET`: long private random value
   - `NODE_ENV`: `production`
6. Deploy and test the public URL.

Never commit `.env` or share database credentials.

## Reflection
I chose HTML, CSS, and vanilla JavaScript because they let me create a responsive frontend without adding a complicated framework. I used Node.js and Express to create the backend routes and handle requests. PostgreSQL stores user accounts and animal profiles so the information remains available after the application is closed.

The database has two related tables: users and animals. Each animal entry is connected to the user who created it. I used GET, POST, PUT, and DELETE routes to read, create, update, and remove animal entries. I also integrated the Wikimedia REST API so users can look up additional animal information instead of relying only on entries stored in the database.

One challenge was connecting the frontend, backend, and database while protecting user-specific information. I used token-based authentication, password hashing, parameterized SQL queries, and error handling to address these concerns. This project helped me understand how the parts of a full-stack application communicate. With more time, I would add categories, animal images for saved entries, favorites, and more detailed species information.
