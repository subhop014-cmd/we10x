# Hostinger VPS Deployment & Database Guide (WE10X Digital Bookstore)

This guide walks you through hosting the WE10X Digital Bookstore on an **Ubuntu Hostinger VPS** with a persistent VPS SQLite database, private PDF/cover file storage, PM2 auto-restart, Nginx reverse proxy, and free HTTPS SSL.

---

## 1. Connect to Your Hostinger VPS & Install Node.js 22 + Nginx + PM2

```bash
ssh root@YOUR_VPS_IP

# Update system packages
apt update && apt upgrade -y

# Install Node.js 22 (required for built-in node:sqlite)
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs nginx certbot python3-certbot-nginx git sqlite3

# Verify Node 22+
node -v

# Install PM2 globally to keep the server running 24/7
npm install -g pm2
```

---

## 2. Create Persistent VPS App, Database & Storage Folders

Keep the database and uploaded PDFs/covers inside persistent VPS folders so future code updates never overwrite your data:

```bash
mkdir -p /var/www/we10x/app
mkdir -p /var/www/we10x/data
mkdir -p /var/www/we10x/storage/covers
mkdir -p /var/www/we10x/storage/pdfs
mkdir -p /var/www/we10x/backups
```

Upload or clone your project files into `/var/www/we10x/app`, then install dependencies and build the frontend:

```bash
cd /var/www/we10x/app
npm install
npm run build
```

---

## 3. Configure `.env` (VPS Database, Secrets, Payments)

Generate strong random keys for session signing and SMTP password encryption:

```bash
openssl rand -hex 32
openssl rand -hex 32
```

Create `/var/www/we10x/app/.env`:

```env
NODE_ENV=production
PORT=3002
APP_URL=https://we10x.tech

# Persistent VPS Database & File Storage
DATABASE_PATH=/var/www/we10x/data/we10x.db
STORAGE_DIR=/var/www/we10x/storage

# Security Secrets (paste the two 64-char hex strings generated above)
SESSION_SECRET=PASTE_FIRST_HEX_SECRET_HERE
SMTP_ENCRYPTION_KEY=PASTE_SECOND_HEX_SECRET_HERE

# Admin Account (recommended: set a strong password before going live)
ADMIN_EMAIL=support@we10x.tech
ADMIN_PASSWORD=YOUR_STRONG_ADMIN_PASSWORD

# Live Razorpay Keys (from Razorpay Dashboard -> Settings -> API Keys)
RAZORPAY_KEY_ID=rzp_live_XXXXXXXX
RAZORPAY_KEY_SECRET=YOUR_RAZORPAY_LIVE_SECRET
```

Restrict `.env` file permissions:

```bash
chmod 600 /var/www/we10x/app/.env
```

---

## 4. Start the App with PM2 & Verify VPS Database Connection

```bash
cd /var/www/we10x/app
pm2 start "npm run start" --name we10x-store
pm2 save
pm2 startup
```

Check health & database status:

```bash
curl http://127.0.0.1:3002/api/health
# Expected: {"status":"ok","database":"connected"}

ls -lh /var/www/we10x/data/we10x.db
```

---

## 5. Point Domain & Configure Nginx + Free SSL (HTTPS)

1. In **Hostinger hPanel → DNS Zone**, create an **A record** pointing `@` and `www` to your VPS IP address.
2. Create `/etc/nginx/sites-available/we10x.tech`:

```nginx
server {
    listen 80;
    server_name we10x.tech www.we10x.tech;

    # Allow large PDF e-book & cover uploads from Admin Panel
    client_max_body_size 60M;

    location / {
        proxy_pass http://127.0.0.1:3002;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

3. Enable the site and issue an automatic SSL certificate:

```bash
ln -s /etc/nginx/sites-available/we10x.tech /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
certbot --nginx -d we10x.tech -d www.we10x.tech
```

---

## 6. Automated Daily VPS Database Backup (Cron)

Add a daily safe SQLite backup using `crontab -e`:

```cron
0 3 * * * sqlite3 /var/www/we10x/data/we10x.db ".backup '/var/www/we10x/backups/we10x-$(date +\%F).db'" && find /var/www/we10x/backups -name "we10x-*.db" -mtime +14 -delete
```

---

## 7. Post-Launch Checklist Inside `/admin`

1. Sign in at `https://we10x.tech/admin`.
2. **Site Content → SEO & Meta Tags**: Verify Meta Titles & Meta Descriptions for every page.
3. **Books → Edit**: Customize per-book Meta Title, Meta Description, cover (`1024 × 1536`, 2:3 vertical), and upload your final PDFs.
4. **SMTP & Integrations → SMTP Mail Setup**: Click **Hostinger (Port 465 SSL)**, enter your Hostinger mailbox password, save, and click **Send Test Email**.
5. **SMTP & Integrations → Google Site Kit**: Paste your Google Search Console verification code & GA4 Measurement ID, then submit `https://we10x.tech/sitemap.xml` inside Google Search Console.

---

## 8. Updating an Existing Hostinger VPS Deployment

When uploading a new version of WE10X to an already-running Hostinger VPS, keep your `.env`, `/var/www/we10x/data/we10x.db`, and `/var/www/we10x/storage` untouched so no customers, orders, coupons, reviews, or uploaded PDFs are lost.

```bash
# 1. Back up the live database first
sqlite3 /var/www/we10x/data/we10x.db ".backup '/var/www/we10x/backups/we10x-pre-update-$(date +%F-%H%M).db'"

# 2. Pull or upload the new project code into /var/www/we10x/app
#    (Exclude .env, node_modules, data/, and storage/)
cd /var/www/we10x/app
# If deploying via Git:
git pull origin main

# 3. Install any updated dependencies and build the fresh production bundle
npm install
npm run build

# 4. Restart the app with PM2
pm2 restart we10x-store
pm2 logs we10x-store --lines 30

# 5. Verify health and database connectivity
curl http://127.0.0.1:3002/api/health
```

After restarting, open `/admin` to verify or customize the latest features:
- **Love & Relationships collection** is automatically seeded at `/love` with its editorial cover artwork (`src/assets/images/` syncs into `/var/www/we10x/storage/covers` without overwriting existing files).
- **Site Content → Home, Brand & Footer** contains the editable **Top Header Marquee Banner**.
- **Site Content → Popup** contains the editable, mobile-friendly **Storefront Popup** with live preview.

