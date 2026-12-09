# Put ForgeMind on the internet

Result: people open `https://forgemind.yourcompany.com`, sign in, and use it. No install on their side.

You need: a **domain name**, a **small Linux server (VPS)** with at least 2 GB of memory, and
about 30 minutes. Any provider works (DigitalOcean, Hetzner, AWS Lightsail, Azure, ...).
Expect a few dollars to tens of dollars a month for the server, plus model usage if you use one.

## 1. Server and domain
1. Create a server with **Ubuntu 24.04**. Note its public IP address.
2. At your domain registrar add a DNS **A record**: `forgemind` -> the server IP.
3. In the provider's firewall allow inbound ports **22, 80 and 443** only.

## 2. Install Docker
```bash
ssh root@SERVER_IP
curl -fsSL https://get.docker.com | sh
```

## 3. Get the code and configure
```bash
git clone https://github.com/Prajwal2757/ForgeMind.git && cd ForgeMind
cp .env.example .env && chmod 600 .env
nano .env
```
Set at least:
- `FORGEMIND_SECRET`: 32+ random characters (`openssl rand -hex 32`)
- `FORGEMIND_DOMAIN`: `forgemind.yourcompany.com`
- `FORGEMIND_BOOTSTRAP_PASSWORD`: a strong password (12+ characters) for the first admin
- For real answers: `FORGEMIND_LLM=anthropic` and `ANTHROPIC_API_KEY=...`

## 4. Start
```bash
docker compose up -d --build --wait
```
Caddy fetches an HTTPS certificate automatically once the DNS record has spread (minutes to
an hour). Open `https://forgemind.yourcompany.com` and sign in with organisation `acme`
(or your `FORGEMIND_BOOTSTRAP_TENANT`), user `admin`, and the bootstrap password.

## 5. Right after the first sign-in
1. Delete the `FORGEMIND_BOOTSTRAP_PASSWORD` line from `.env`, then `docker compose up -d`.
2. Turn on two-step sign-in for the admin.
3. Add your users in "Manage users". There is no public sign-up; only admins create accounts.
4. Schedule backups (see OPERATIONS.md) and copy them off the server.
5. Run the smoke test from your own computer:
   `FORGEMIND_PASSWORD=... python3 scripts/smoke.py https://forgemind.yourcompany.com acme admin`

## Before real company data goes in
- Use a real model and test quality (docs/EVALUATION.md). Offline mode gives weak answers.
- Remember documents and questions are sent to the model provider you choose.
- Keep the server patched (`apt upgrade`, rebuild after `git pull`) and turn on provider disk
  encryption and snapshots.
- Read docs/SECURITY.md, including what has not been tested.

## Platform-as-a-service hosts
Hosts such as Render, Railway or Fly.io can run the `Dockerfile`, but this has **not been
tested**. If you try: the app needs a persistent disk mounted at `/data` (without one, all
data is lost on every deploy), the port is 8000, and set `FORWARDED_ALLOW_IPS=*` so login
limits see real visitor addresses. The disk must be writable by user ID 1000.
