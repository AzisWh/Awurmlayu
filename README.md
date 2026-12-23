# Awurawurun

Full-stack running community management platform with an ASP.NET Core (`.NET 10`) REST API, a Vue 3 web operations dashboard (Owner & Admin), and a React Native (Expo) mobile app for runners (Members) with `$0` native GPS run tracking, OpenStreetMap route maps, GPX import, event RSVP, and community leaderboards.

---

## Project Structure

| Folder | Stack | Audience / Purpose |
| --- | --- | --- |
| `Backend/` | ASP.NET Core `.NET 10` (C#), EF Core 10, MySQL (`awurawurun_dotnet`) | REST API for Web & Mobile (`Awurun.Api`) + xUnit integration tests (`Awurun.Tests`) + Insomnia collection (`awurun-insomnia-collection.json`) |
| `frontendweb/` | Vue 3, TypeScript, Pinia, Vue Router, Tailwind CSS v4 | Web operations dashboard strictly for **Community Owners & Admins** |
| `frontendmobile/` | React Native (Expo SDK 58), TypeScript, Zustand, TanStack React Query, `expo-location`, OpenStreetMap/Leaflet | Mobile app for **Members / Runners** (GPS run recorder, GPX import, schedules, event registration, leaderboards) |
| `administrator/` | Legacy Laravel 13 + Inertia + React | Original reference implementation (kept untouched) |

---

## Running BE, FE Web, and FE Mobile at the Same Time

### Step 0: Make Sure MySQL Is Running
```bash
brew services list | grep mysql
# If not started:
brew services start mysql
```

Open **3 separate terminal tabs** and run each service below:

### Terminal 1 - Backend API (`.NET 10` on port `5050`)
Bind to `0.0.0.0:5050` so both your Mac browser (`localhost:5050`) and your physical phone on Wi-Fi can connect:
```bash
cd /Users/mymac/Dev/Awurun/Backend/Awurun.Api
dotnet run --urls http://0.0.0.0:5050
```
- Health check: `http://localhost:5050/health`
- Interactive API docs (Scalar): `http://localhost:5050/docs`

### Terminal 2 - Frontend Web (`Vue 3` on port `5173`)
```bash
cd /Users/mymac/Dev/Awurun/frontendweb
npm run dev
```
- Open in browser: `http://localhost:5173`
- Web login is restricted to **Owner** and **Admin** accounts.

### Terminal 3 - Frontend Mobile (`React Native / Expo Go`)
```bash
cd /Users/mymac/Dev/Awurun/frontendmobile
npx expo start
```
- Open the **Camera** app on your iPhone (with **Expo Go** installed from the App Store) and scan the QR code.
- If iOS asks for **Local Network** permission for Expo Go, tap **Allow**.

---

## Connecting Your Physical Phone to the Backend

### Option A: Same Wi-Fi (Home / Office)
1. Check your Mac's current Wi-Fi IP address:
   ```bash
   ifconfig en0 | grep "inet "
   ```
2. In the Expo app on your phone, tap **Change** next to **API server** on the Login screen (or **Profile -> Change or test API server URL**).
3. Enter `http://<YOUR_MAC_IP>:5050` (for example `http://192.168.18.22:5050`).
4. Tap **Test** -> confirm green `Connected to Awurun.Api (.NET 10).` -> tap **Save URL**.

### Option B: Testing Outside on 4G/5G (Off Wi-Fi)
1. Open a 4th terminal tab and expose port `5050`:
   - Using **ngrok**:
     ```bash
     ngrok http 5050
     ```
   - Or using **Cloudflare Quick Tunnel** (free, no account needed):
     ```bash
     cloudflared tunnel --url http://localhost:5050
     ```
2. Verify the tunnel from your Mac:
   ```bash
   curl -H "ngrok-skip-browser-warning: true" https://YOUR-TUNNEL-URL/health
   ```
3. If you also want Expo Go to load over 4G/5G, start Expo with:
   ```bash
   cd /Users/mymac/Dev/Awurun/frontendmobile
   npx expo start --tunnel
   ```
4. In the mobile app (**API server -> Change**), paste `https://YOUR-TUNNEL-URL` -> tap **Test** -> **Save URL**.
   *(The mobile API client sends `ngrok-skip-browser-warning: true` automatically.)*

---

## Local Seeded Accounts

| Role | Email | Password | Where to Sign In |
| --- | --- | --- | --- |
| **Owner** | `owner@awurawurun.test` | `OwnerPassword123!` | Web (`http://localhost:5173`) |
| **Admin** | `admin@awurawurun.test` | `AdminPassword123!` | Web (`http://localhost:5173`) |
| **Member** | `member@awurawurun.test` | `MemberPassword123!` | Mobile (Expo Go) |

> **Tip for testing Event Registration on Mobile:** Members only see **Published** events. To publish an event, sign in as Owner/Admin on `http://localhost:5173`, edit a draft event to upload a poster image, and click **Publish**.

---

## Common Dev Commands

### Backend (`.NET 10`)
```bash
# Run integration tests (SQLite in-memory)
cd /Users/mymac/Dev/Awurun/Backend
dotnet test

# Add a new EF Core migration and apply to MySQL
cd /Users/mymac/Dev/Awurun/Backend/Awurun.Api
dotnet ef migrations add <MigrationName>
dotnet ef database update
```
- **Insomnia collection:** Import `/Users/mymac/Dev/Awurun/Backend/awurun-insomnia-collection.json`.

### Frontend Web (`Vue 3`)
```bash
cd /Users/mymac/Dev/Awurun/frontendweb
npm run build   # Type-checks (vue-tsc) and builds production bundle
```

### Frontend Mobile (`Expo`)
```bash
cd /Users/mymac/Dev/Awurun/frontendmobile
npx tsc --noEmit                                # TypeScript check
npm run bump 1.0.2                              # Bump version + iOS/Android build numbers
npx expo export --platform ios --output-dir /tmp/awurun-check  # Verify iOS bundle
```

---

## Live Demo Deployment ($0 Stack)

### 1. Backend API (`.NET 10` on MonsterASP.NET)
- Live endpoint: `https://mlayu-api-dev.runasp.net`
- Health check: `https://mlayu-api-dev.runasp.net/health`

### 2. Admin Web (`Vue 3` on Vercel)
1. Import this repository in [Vercel](https://vercel.com) (`main` branch).
2. Set **Root Directory** to `frontendweb`, **Build Command** to `npm run build`, and **Output Directory** to `dist`.
3. Deploy — [frontendweb/vercel.json](frontendweb/vercel.json) automatically handles Vue Router SPA rewrites and proxies `/api/*` directly to `https://mlayu-api-dev.runasp.net` with zero CORS issues.

### 3. Mobile App (`playon-app dev` Android APK via Expo EAS Free Tier)
```bash
cd /Users/mymac/Dev/Awurun/frontendmobile
npx eas-cli login
npx eas-cli build --platform android --profile preview
```
- Downloads a standalone `.apk` pre-configured for `https://mlayu-api-dev.runasp.net` (defined in [frontendmobile/eas.json](frontendmobile/eas.json)). Attach it to a GitHub Release for recruiters to install directly on Android.

---

## Quick Troubleshooting
- **Switched Wi-Fi networks:** Re-run `ifconfig en0 | grep "inet "` and update the IP inside the mobile app under **API server -> Change** (no need to restart `.NET 10` as long as it runs on `0.0.0.0:5050`).
- **Phone cannot reach Mac on Wi-Fi:** Confirm both devices are on the same Wi-Fi, allow incoming connections if macOS Firewall prompts for `dotnet` or `node`, and allow Local Network access for Expo Go in iPhone Settings.
- **No GPS movement while testing indoors:** Use **Record -> Log manual / treadmill run** to test saving activities and updating the community leaderboard from your desk.
