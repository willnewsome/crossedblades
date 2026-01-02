# Crossed Blades — Online Multiplayer

A strategic turn-based dueling game for two players.

## Quick Deploy to Render (Recommended)

1. **Create a GitHub Repository**
   - Go to github.com and create a new repository
   - Upload all files from this folder (keep the folder structure)

2. **Deploy on Render**
   - Go to [render.com](https://render.com) and sign up/log in
   - Click **New +** → **Web Service**
   - Connect your GitHub account and select the repository
   - Configure:
     - **Name:** crossed-blades (or whatever you want)
     - **Runtime:** Node
     - **Build Command:** `npm install`
     - **Start Command:** `npm start`
   - Click **Create Web Service**

3. **Wait for Deploy**
   - Takes 2-3 minutes
   - You'll get a URL like `https://crossed-blades.onrender.com`

4. **Play!**
   - Share the URL with your friend
   - One person creates a room, shares the 4-letter code
   - Other person joins with the code

### Note on Free Tier
Render's free tier spins down after 15 minutes of inactivity. First load after sleeping takes ~30 seconds. Totally fine for casual play.

---

## Alternative: Deploy to Fly.io

1. **Install Fly CLI**
   ```bash
   # macOS
   brew install flyctl
   
   # Windows
   powershell -Command "iwr https://fly.io/install.ps1 -useb | iex"
   
   # Linux
   curl -L https://fly.io/install.sh | sh
   ```

2. **Login and Launch**
   ```bash
   fly auth signup   # or 'fly auth login' if you have an account
   cd crossed-blades-online
   fly launch
   ```

3. **Follow the prompts**
   - Choose a name and region
   - Say **no** to PostgreSQL and Redis
   - Say **yes** to deploy now

4. **Done!**
   - Get your URL like `https://crossed-blades.fly.dev`

---

## Local Testing

```bash
npm install
npm start
```

Open `http://localhost:3000` in your browser.

---

## Game Rules

### Stats
- **Health:** 15 — Reach 0 and you lose
- **Momentum:** 0-3 — Resource for Thrust

### Moves
| Move | Effect |
|------|--------|
| **Strike** | 3 damage, +1 momentum. *Beaten by Parry.* |
| **Thrust** | 3 + momentum damage, resets momentum. Requires momentum > 0. *Beaten by Sidestep.* |
| **Parry** | Vs Strike: block, 2 counter-damage, +2 momentum |
| **Sidestep** | Vs Thrust: dodge, +2 momentum. Vs Strike: take damage |
| **Feint** | Vs Parry/Sidestep: 4 damage, +1 momentum |

---

## File Structure

```
crossed-blades-online/
├── package.json      # Dependencies
├── server.js         # Node.js + Socket.io server
├── public/
│   └── index.html    # Game UI (medieval theme)
└── README.md         # This file
```

---

Enjoy your duels! ⚔️
