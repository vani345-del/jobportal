# Professional Guide for Running CareerPanda Locally

This document provides exact, step-by-step instructions for your client to set up and run the CareerPanda project on a local computer.

## Part 1: Installing Required Software

Before doing anything else, your client must install these 3 tools:

1.  **Node.js**:
    - Go to [https://nodejs.org/](https://nodejs.org/).
    - Download and install the version labeled "LTS" (this stands for Long Term Support).
    - After installing, open a terminal (Command Prompt) and type `node -v`. It should show a version number starting with 22.

2.  **PostgreSQL (Database)**:
    - Go to [https://www.postgresql.org/download/](https://www.postgresql.org/download/).
    - Download the version for your operating system (Windows, Mac, or Linux).
    - During installation, remember the password you set for the "postgres" user.
    - Once installed, use the "pgAdmin" tool (included with PostgreSQL) to create a new database named `careerpanda`.

3.  **Redis**:
    - The project uses "Redis" for processing background jobs.
    - For Windows: Go to [https://github.com/microsoftarchive/redis/releases](https://github.com/microsoftarchive/redis/releases) and download the latest `.msi` file to install it.
    - After installation, ensure the Redis service is "Running" in your system services.

---

## Part 2: Setting Up the Backend (Server)

Follow these steps exactly to start the backend server:

1.  Open your terminal or command prompt.
2.  Navigate to the project folder, then go into the backend folder:
    `cd backend`
3.  Install all required packages by typing:
    `npm install`
4.  Create the environment file:
    - Locate the file named `.env.example`.
    - Rename it to just `.env` (or copy it and name the copy `.env`).
5.  Edit the `.env` file:
    - Find the line `DATABASE_URL`.
    - Change it to: `postgresql://postgres:YOUR_PASSWORD@localhost:5432/careerpanda` (Replace `YOUR_PASSWORD` with the password you chose during PostgreSQL installation).
    - Enter your `CLERK_SECRET_KEY` and `APIFY_TOKEN` in the designated lines.
6.  Setup the database tables:
    `npm run migration:run`
7.  Start the backend server:
    `npm run start:dev`
    - You will see a message saying "Backend running on port 3000".

---

## Part 3: Setting Up the Frontend (User Interface)

Open a **second terminal window** (keep the backend terminal running) and follow these steps:

1.  Navigate to the project folder, then go into the frontend folder:
    `cd frontend`
2.  Install all required packages by typing:
    `npm install`
3.  Create the environment file:
    - Locate the file named `.env.example`.
    - Rename it to just `.env`.
4.  Edit the `.env` file:
    - Enter your `VITE_CLERK_PUBLISHABLE_KEY`.
    - Enter your Cloudinary and Google Maps/Geoapify keys if you have them.
5.  Start the frontend application:
    `npm run dev`
    - You will see a message saying "Local: http://localhost:5173/".
6.  Open your web browser and go to `http://localhost:5173/`.

---

## Part 4: List of Installed Packages (For Information)

Here is a summary of what the client is installing during the `npm install` steps:

### Backend Key Packages:
- **@nestjs/core**: The main framework for the server.
- **TypeORM**: Connects the server to the PostgreSQL database.
- **pg**: The driver that allows Node.js to talk to PostgreSQL.
- **BullMQ & Redis**: Used for tasks that run in the background (like fetching new jobs).
- **@clerk/clerk-sdk-node**: Handles user accounts and security.
- **apify-client**: Used to pull job data from LinkedIn.

### Frontend Key Packages:
- **React**: The main framework for building the website pages.
- **Vite**: The tool that makes the website load fast during development.
- **Redux Toolkit**: Manages information across different parts of the website.
- **Tailwind CSS**: Used for styling and making the website look professional.
- **Framer Motion**: Adds smooth animations to the website.
- **Lucide React**: Provides the icons used on the website.

---

## Troubleshooting Guide

- **Error: "DATABASE_URL" not found**: Ensure you renamed `.env.example` to `.env`.
- **Error: "Connection refused" to Redis**: Ensure your Redis service is started.
- **Backend crashes on startup**: Check that you ran `npm run migration:run` to create the database tables.
