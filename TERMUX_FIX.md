# PrivateMarks AR: Termux fix

This phase removes Prisma from the local Termux backend.

Why:

- Prisma generated an x86_64 engine on Android/Termux.
- The phone CPU is AARCH64.
- Android/Termux is not a normal glibc Linux environment.
- For the MVP backend on a phone, direct PostgreSQL access through `pg` is simpler and more reliable.

## Clean current backend

```bash
cd ~/ar_privatemarks/backend
rm -rf node_modules package-lock.json prisma dist
```

## Install packages

```bash
npm config set registry https://registry.npmjs.org/
npm install --legacy-peer-deps --no-audit --no-fund
```

## Install and start PostgreSQL in Termux

```bash
pkg update
pkg install postgresql
initdb $PREFIX/var/lib/postgresql
pg_ctl -D $PREFIX/var/lib/postgresql -l $PREFIX/var/lib/postgresql/logfile start
createdb privatemarks
```

If `initdb` says the directory already exists, skip `initdb` and run only `pg_ctl`.

## Create .env

```bash
cd ~/ar_privatemarks/backend
cat > .env <<'ENVFILE'
DATABASE_URL="postgresql://USER_NAME@127.0.0.1:5432/privatemarks"
PORT=3000
ENVFILE
```

Replace `USER_NAME` with the output of:

```bash
whoami
```

## Start backend

```bash
npm run dev
```

## Check in the second Termux window

```bash
curl http://127.0.0.1:3000/health
```

Expected:

```json
{"ok":true,"service":"privatemarks-backend"}
```

## Run demo flow

```bash
chmod +x scripts/demo-flow.sh
./scripts/demo-flow.sh
```
