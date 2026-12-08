# Splitzy (React + Node.js + Express + MongoDB)

Full-stack expense-splitting web application migrated from Next.js + Convex + Clerk to **React (Vite)** + **Node.js / Express** + **MongoDB (Mongoose)** + **JWT Authentication**.

## Tech Stack
- **Frontend (`client/`)**: React 19, Vite, React Router, Tailwind CSS v4, Radix UI / Shadcn components, Recharts, React Hook Form + Zod, Lucide Icons, Sonner
- **Backend (`server/`)**: Node.js, Express, MongoDB + Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, Zod

## Local Development

1. **Install dependencies** (root, server, and client):
   ```bash
   npm install
   npm run install:all
   ```

2. **Configure environment variables**:
   Edit `server/.env` (created from `server/.env.example`):
   ```env
   PORT=5001
   MONGODB_URI=mongodb://127.0.0.1:27017/splitzy
   JWT_SECRET=your-secret-key
   CLIENT_URL=http://localhost:5173
   NODE_ENV=development
   ```

3. **Run in development**:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5001`

---

## Deploying to Render (Backend) + Vercel (Frontend)

### 1. Create a MongoDB Atlas Database
1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user and allow network access (`0.0.0.0/0` for Render).
3. Copy your connection string (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/splitzy?retryWrites=true&w=majority`).

### 2. Deploy the Backend (`server/`) on Render
Push this project to a GitHub repository, then in Render:
- **Option A (Blueprint)**: Connect your repo and Render will read `render.yaml` automatically.
- **Option B (Manual Web Service)**:
  - **Root Directory**: `server`
  - **Build Command**: `npm install --omit=dev`
  - **Start Command**: `npm start`
  - **Health Check Path**: `/api/health`
  - **Environment Variables**:
    - `NODE_ENV` = `production`
    - `MONGODB_URI` = your MongoDB Atlas URI
    - `JWT_SECRET` = a long random secret string
    - `CLIENT_URL` = your Vercel URL (e.g. `https://splitzy.vercel.app`) — you can add this right after deploying Vercel and redeploy/save.

Copy your Render service URL (e.g. `https://splitzy-api.onrender.com`).

### 3. Deploy the Frontend (`client/`) on Vercel
In Vercel, import the same GitHub repository:
- **Framework Preset**: `Vite`
- **Root Directory**: `client`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variables**:
  - `VITE_API_URL` = `https://splitzy-api.onrender.com` (your Render backend URL)

`client/vercel.json` is included so client-side routes (e.g. `/dashboard`, `/contacts`, `/groups/:id`) work on direct loads and page refreshes.

### 4. Connect CORS
Make sure `CLIENT_URL` in Render's environment variables matches your exact Vercel production domain (comma-separated if you want multiple allowed origins, e.g. `https://splitzy.vercel.app,https://splitzy-git-main.vercel.app`).
