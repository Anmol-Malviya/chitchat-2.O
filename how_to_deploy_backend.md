# Guide: How to Deploy the Node.js Backend to Render

To make your ChatApp work 24/7 even when your laptop is turned off, you must deploy your Node.js backend to a cloud hosting platform. 

We recommend **Render.com** because it is completely free, easy to use, and works perfectly with MongoDB Atlas.

---

## 🛠️ Step 1: Create a GitHub Repository
Render deploys your code directly from GitHub.
1. Create a free account at [github.com](https://github.com) if you don't have one.
2. Create a new **Private** or **Public** repository named `chatapp-backend`.
3. In your terminal, initialize git in the `backend` directory and push your code:
   ```bash
   cd backend
   git init
   git add .
   git commit -m "Initial backend commit"
   git remote add origin <YOUR_GITHUB_REPOSITORY_URL>
   git branch -M main
   git push -u origin main
   ```

---

## 🚀 Step 2: Create a Web Service on Render
1. Go to [render.com](https://render.com) and sign up with your GitHub account.
2. In the Render Dashboard, click **New +** → **Web Service**.
3. Connect your GitHub account and select your `chatapp-backend` repository.

---

## ⚙️ Step 3: Configure Build & Start Settings
Fill in the following details on the creation page:
- **Name**: `chatapp-backend`
- **Region**: Choose the closest region to you (e.g., Singapore for Asia).
- **Branch**: `main`
- **Runtime**: `Node`
- **Build Command**: `npm install`
- **Start Command**: `node server.js`
- **Instance Type**: **Free**

---

## 🔑 Step 4: Add Environment Variables
Scroll down and click **Advanced** → **Add Environment Variable**. Add all keys from your local `.env` file:

| Key | Value |
|---|---|
| `PORT` | `10000` *(Render default)* |
| `MONGODB_URI` | `mongodb://anmol:4328@ac-yhnl6jl-shard-00-00.nwyuwqt.mongodb.net:27017...` *(your connection string)* |
| `JWT_SECRET` | `chatapp_super_secret_jwt_key_2024` |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `587` |
| `SMTP_USER` | `anmolcloud02@gmail.com` |
| `SMTP_PASS` | `rfjfgbehydugwgzq` |

Click **Create Web Service**. Render will now automatically install dependencies, connect to MongoDB, and start your live server.

---

## 🔗 Step 5: Update your Mobile App Frontend URL
Once the deployment finishes, Render will provide a public URL like:
`https://chatapp-backend-xxxx.onrender.com`

Update this URL in your React Native project:
1. Open **[frontend/context/AuthContext.tsx](file:///c:/Users/anmol/.gemini/antigravity-ide/scratch/flet_dashboard/frontend/context/AuthContext.tsx)**.
2. Replace the `BACKEND_URL` parameter:
   ```typescript
   export const BACKEND_URL = 'https://chatapp-backend-xxxx.onrender.com';
   ```
3. Run `eas build -p android --profile preview` to build the final production-ready APK!
