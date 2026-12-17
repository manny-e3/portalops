// Deploy-script presets for targets, and helpers that pick one for a server.
// Used by AddTargetModal and EditTargetModal.

export const FRAMEWORK_LABELS = {
  node: 'Node.js / PM2',
  laravel: 'PHP / Laravel',
  react: 'Static / SPA (React / Vite)',
  custom: 'Custom / Static',
}

export const TARGET_PRESETS = [
  {
    id: 'atomic-laravel',
    framework: 'laravel',
    label: '🔄 Atomic Symlink (Laravel)',
    badge: 'Zero-Downtime',
    desc: 'Zero downtime /releases/[ts] + /current symlink with shared .env & storage',
    architecture: 'atomic-symlink',
    isWindows: false,
    script: `# -------------------------------------------------------------
# Atomic Zero-Downtime Symlink Deployment (Laravel / PHP)
# -------------------------------------------------------------
# Ensure Node, npm, and Composer are in PATH for non-interactive SSH
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh" 2>/dev/null || true
for d in $(ls -d $HOME/.nvm/versions/node/* 2>/dev/null | sort -V -r); do
  [ -d "$d/bin" ] && export PATH="$d/bin:$PATH" && break
done
for p in /opt/cpanel/ea-nodejs22/bin /opt/cpanel/ea-nodejs20/bin /opt/alt/alt-nodejs22/root/usr/bin /opt/alt/alt-nodejs20/root/usr/bin /usr/local/bin /usr/bin; do
  [ -d "$p" ] && export PATH="$PATH:$p"
done

APP_DIR="$(pwd)"
RELEASE_TIMESTAMP=$(date +%Y%m%d%H%M%S)
RELEASE_DIR="$APP_DIR/releases/$RELEASE_TIMESTAMP"
SHARED_DIR="$APP_DIR/shared"

echo "Creating atomic release directory: $RELEASE_DIR"
mkdir -p "$RELEASE_DIR" "$SHARED_DIR/storage" "$SHARED_DIR/storage/framework/sessions" "$SHARED_DIR/storage/framework/views" "$SHARED_DIR/storage/framework/cache" "$SHARED_DIR/storage/logs"

# Keep shared .env in sync with deployment .env
if [ -f "$APP_DIR/.env" ]; then
  cp -f "$APP_DIR/.env" "$SHARED_DIR/.env"
elif [ ! -f "$SHARED_DIR/.env" ] && [ -f "$APP_DIR/.env.example" ]; then
  cp "$APP_DIR/.env.example" "$SHARED_DIR/.env"
fi

# Copy release artifacts to isolated release directory
cp -a * "$RELEASE_DIR/" 2>/dev/null || true
rm -rf "$RELEASE_DIR/releases" "$RELEASE_DIR/shared" "$RELEASE_DIR/current" 2>/dev/null || true

# Symlink persistent shared environment and storage
ln -sfn "$SHARED_DIR/.env" "$RELEASE_DIR/.env"
rm -rf "$RELEASE_DIR/storage"
ln -sfn "$SHARED_DIR/storage" "$RELEASE_DIR/storage"

# Persistent SQLite database support
mkdir -p "$SHARED_DIR/database"
if [ ! -f "$SHARED_DIR/database/database.sqlite" ]; then
  touch "$SHARED_DIR/database/database.sqlite"
  chmod 666 "$SHARED_DIR/database/database.sqlite" 2>/dev/null || true
fi
chmod 777 "$SHARED_DIR/database" 2>/dev/null || true
mkdir -p "$RELEASE_DIR/database"
ln -sfn "$SHARED_DIR/database/database.sqlite" "$RELEASE_DIR/database/database.sqlite"

# Build & optimize inside the isolated release directory
cd "$RELEASE_DIR"
composer install --no-interaction --prefer-dist --optimize-autoloader --no-dev 2>/dev/null || true

# Ensure APP_KEY exists and has a valid base64 key in shared .env
if [ -f "$SHARED_DIR/.env" ]; then
  if ! grep -q "^APP_KEY=base64:" "$SHARED_DIR/.env"; then
    echo "Generating application encryption key..."
    NEW_KEY="base64:$(head -c 32 /dev/urandom | base64)"
    sed -i -E '/^APP_KEY=/d' "$SHARED_DIR/.env" 2>/dev/null || true
    echo "APP_KEY=\${NEW_KEY}" >> "$SHARED_DIR/.env"
  fi
fi

# Storage & framework cache permissions
chmod -R 775 "$SHARED_DIR/storage" "$RELEASE_DIR/bootstrap/cache" 2>/dev/null || true
chmod -R 777 "$SHARED_DIR/storage/framework" "$SHARED_DIR/storage/logs" 2>/dev/null || true

# Native storage symlink (bypasses Hostinger disabled PHP exec() function)
mkdir -p "$SHARED_DIR/storage/app/public"
rm -rf "$RELEASE_DIR/public/storage"
ln -sfn "$SHARED_DIR/storage/app/public" "$RELEASE_DIR/public/storage" 2>/dev/null || true

# Run database migrations for sessions/cache/app
php artisan migrate --force 2>/dev/null || true

# Clear stale caches and optimize
php artisan optimize:clear 2>/dev/null || true
php artisan config:cache 2>/dev/null || true
php artisan route:cache 2>/dev/null || true
php artisan view:cache 2>/dev/null || true

# Safe frontend asset build (avoids crashing if npm is missing on shared hosting)
if [ -f "package.json" ]; then
  if command -v npm >/dev/null 2>&1; then
    echo "Compiling frontend assets with npm..."
    (npm ci --prefer-offline 2>/dev/null || npm install --no-audit 2>/dev/null || true)
    (npm run build 2>/dev/null || true)
  else
    echo "Notice: npm not found in PATH on server. Skipping remote build (ensure assets in public/build are committed if required)."
  fi
fi

# ATOMIC SWITCH: Update /current symlink in a single atomic filesystem operation
echo "Activating release atomically..."
ln -sfn "$RELEASE_DIR" "$APP_DIR/current"

# Ensure root bridge index.php and .htaccess route to active release
cat << 'INDEX_PHP' > "$APP_DIR/index.php"
<?php
$currentPublic = __DIR__ . '/current/public';
if (file_exists($currentPublic . '/index.php')) {
    $uri = urldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/');
    if ($uri !== '/' && file_exists($currentPublic . $uri)) {
        return false;
    }
    require_once $currentPublic . '/index.php';
} elseif (file_exists(__DIR__ . '/public/index.php')) {
    require_once __DIR__ . '/public/index.php';
}
INDEX_PHP

cat << 'HTACCESS' > "$APP_DIR/.htaccess"
<IfModule mod_rewrite.c>
    RewriteEngine On

    # Serve static assets directly from active release public folder
    RewriteCond %{DOCUMENT_ROOT}/current/public/$1 -f
    RewriteRule ^(.+)$ current/public/$1 [L]

    RewriteCond %{DOCUMENT_ROOT}/public/$1 -f
    RewriteRule ^(.+)$ public/$1 [L]

    # Route all requests to index.php
    RewriteCond %{REQUEST_FILENAME} !-f
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteRule ^(.*)$ index.php [L]
</IfModule>
HTACCESS

# Prune older releases, keeping the last 5 for instant 1-second rollbacks
cd "$APP_DIR/releases"
ls -dt "$APP_DIR/releases"/* | tail -n +6 | xargs rm -rf 2>/dev/null || true
echo "Release $RELEASE_TIMESTAMP active with ZERO downtime."`
  },
  {
    id: 'atomic-node',
    framework: 'node',
    label: '🔄 Atomic Symlink (Node.js)',
    badge: 'Zero-Downtime',
    desc: 'Zero downtime /releases/[ts] + /current symlink with PM2 reload',
    architecture: 'atomic-symlink',
    isWindows: false,
    script: `# -------------------------------------------------------------
# Atomic Zero-Downtime Symlink Deployment (Node.js / Express API)
# -------------------------------------------------------------
export NO_UPDATE_NOTIFIER=1

# Auto-discover modern Node.js & PM2 across Hostinger, cPanel, NVM, and Linux VPS
for p in /opt/alt/alt-nodejs22/root/usr/bin /opt/alt/alt-nodejs20/root/usr/bin /opt/cpanel/ea-nodejs22/bin /opt/cpanel/ea-nodejs20/bin "$HOME/.local/bin" "$HOME/.npm-global/bin" /usr/local/bin; do
  [ -d "$p" ] && export PATH="$p:$PATH"
done
if [ -d "$HOME/.nvm" ]; then
  export NVM_DIR="$HOME/.nvm"
  [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh" 2>/dev/null || true
  nvm use 22 2>/dev/null || nvm use 20 2>/dev/null || true
fi

APP_DIR="$(pwd)"
RELEASE_TIMESTAMP=$(date +%Y%m%d%H%M%S)
RELEASE_DIR="$APP_DIR/releases/$RELEASE_TIMESTAMP"
SHARED_DIR="$APP_DIR/shared"

echo "Creating atomic release directory: $RELEASE_DIR"
mkdir -p "$RELEASE_DIR" "$SHARED_DIR/uploads" "$SHARED_DIR/logs"

# Keep persistent shared .env in sync with deployed .env
if [ -f "$APP_DIR/.env" ]; then
  cp -f "$APP_DIR/.env" "$SHARED_DIR/.env"
fi

# Detect shared hosting (Hostinger, cPanel, LiteSpeed) or existing socket setup
IS_SHARED_HOSTING=0
case "$APP_DIR" in
  */public_html*|*/domains/*|*/htdocs*) IS_SHARED_HOSTING=1 ;;
esac

# Configure Unix domain socket if on shared hosting or SOCKET_PATH is present
if [ "$IS_SHARED_HOSTING" -eq 1 ] || grep -q "SOCKET_PATH=" "$SHARED_DIR/.env" "$APP_DIR/.env" 2>/dev/null; then
  SOCKET_FILE="$APP_DIR/app.sock"
  for env_file in "$SHARED_DIR/.env" "$APP_DIR/.env"; do
    if [ -f "$env_file" ]; then
      if grep -q "^SOCKET_PATH=" "$env_file"; then
        sed -i "s|^SOCKET_PATH=.*|SOCKET_PATH=\"$SOCKET_FILE\"|" "$env_file"
      else
        echo "SOCKET_PATH=\"$SOCKET_FILE\"" >> "$env_file"
      fi
    fi
  done
fi

# Copy release artifacts (exclude releases, shared, current, and node_modules to avoid copying hundreds of MBs)
cp -a * "$RELEASE_DIR/" 2>/dev/null || true
rm -rf "$RELEASE_DIR/releases" "$RELEASE_DIR/shared" "$RELEASE_DIR/current" "$RELEASE_DIR/node_modules" 2>/dev/null || true

# Symlink persistent environment & uploads
[ -f "$SHARED_DIR/.env" ] && ln -sfn "$SHARED_DIR/.env" "$RELEASE_DIR/.env"
ln -sfn "$SHARED_DIR/uploads" "$RELEASE_DIR/uploads"

# Clean up stale socket file before switching release
rm -f "$APP_DIR/app.sock" "$RELEASE_DIR/app.sock" 2>/dev/null || true

# -------------------------------------------------------------
# 📦 Smart Dependency Caching (Reuse node_modules if lockfile matches)
# -------------------------------------------------------------
cd "$RELEASE_DIR"
mkdir -p "$SHARED_DIR/node_modules"
LOCK_HASH=$(sha256sum "$RELEASE_DIR/package.json" "$RELEASE_DIR/package-lock.json" 2>/dev/null | sha256sum | awk '{print $1}')
PREV_LOCK_FILE="$SHARED_DIR/.lock_hash"

if [ -f "$PREV_LOCK_FILE" ] && [ "$(cat "$PREV_LOCK_FILE")" = "$LOCK_HASH" ] && [ -d "$SHARED_DIR/node_modules/@prisma" ]; then
  echo "⚡ Dependencies unchanged (package-lock.json matches). Reusing cached node_modules..."
  ln -sfn "$SHARED_DIR/node_modules" "$RELEASE_DIR/node_modules"
else
  echo "📥 Installing production dependencies..."
  [ -d "$SHARED_DIR/node_modules" ] && cp -a "$SHARED_DIR/node_modules" "$RELEASE_DIR/" 2>/dev/null || true
  npm ci --omit=dev 2>/dev/null || npm install --omit=dev 2>/dev/null || true
  rm -rf "$SHARED_DIR/node_modules"
  cp -a "$RELEASE_DIR/node_modules" "$SHARED_DIR/" 2>/dev/null || true
  echo "$LOCK_HASH" > "$PREV_LOCK_FILE"
  echo "✅ Cached production node_modules for future releases."
fi

# -------------------------------------------------------------
# 🔄 Database Migrations (Run only when migrations change, timeout 20s)
# -------------------------------------------------------------
if [ -f "prisma/schema.prisma" ]; then
  MIG_HASH=$(find prisma/migrations -type f -exec sha256sum {} + 2>/dev/null | sort | sha256sum | awk '{print $1}')
  PREV_MIG_FILE="$SHARED_DIR/.migration_hash"

  if [ -f "$PREV_MIG_FILE" ] && [ "$(cat "$PREV_MIG_FILE")" = "$MIG_HASH" ]; then
    echo "⚡ Database migrations unchanged. Skipping prisma migrate deploy."
  else
    echo "🔄 Applying Prisma database migrations (timeout: 20s)..."
    if timeout 20 npx prisma migrate deploy; then
      echo "$MIG_HASH" > "$PREV_MIG_FILE"
      echo "✅ Prisma database migrations applied successfully."
    else
      echo "⚠️ Prisma migrate deploy timed out or finished with notice. Proceeding with deployment."
    fi
  fi
fi

# ATOMIC SWITCH: Switch symlink to new release
ln -sfn "$RELEASE_DIR" "$APP_DIR/current"

# Auto-detect application entrypoint (package.json main, server.js, index.js, app.js, src/server.js, etc.)
ENTRY=""
if [ -f "$RELEASE_DIR/package.json" ]; then
  ENTRY=$(node -e 'try { const p = require("./package.json"); process.stdout.write(p.main || (p.scripts && p.scripts.start ? p.scripts.start.replace(/^node\\s+/, "") : "")); } catch(e){}' 2>/dev/null || echo "")
fi
if [ -z "$ENTRY" ] || [ ! -f "$RELEASE_DIR/$ENTRY" ]; then
  for candidate in server.js index.js app.js src/server.js src/index.js dist/index.js bin/www; do
    if [ -f "$RELEASE_DIR/$candidate" ]; then
      ENTRY="$candidate"
      break
    fi
  done
fi
[ -z "$ENTRY" ] && ENTRY="index.js"
echo "Detected application entrypoint: $ENTRY"

# Resolve PM2 executable
PM2_CMD="pm2"
command -v pm2 >/dev/null 2>&1 || PM2_CMD="$HOME/.local/bin/pm2"
command -v "$PM2_CMD" >/dev/null 2>&1 || PM2_CMD="npx --no-install pm2"

# Restart, reload, or start PM2 process
cd "$APP_DIR"
if [ -f "ecosystem.config.js" ]; then
  echo "Managing PM2 via ecosystem.config.js..."
  $PM2_CMD reload ecosystem.config.js --update-env 2>/dev/null || $PM2_CMD start ecosystem.config.js --update-env 2>/dev/null || true
else
  APP_NAME="$(basename "$APP_DIR")"
  if $PM2_CMD describe "$APP_NAME" >/dev/null 2>&1; then
    echo "Reloading active PM2 process: $APP_NAME..."
    $PM2_CMD reload "$APP_NAME" --update-env 2>/dev/null || $PM2_CMD restart "$APP_NAME" --update-env 2>/dev/null || true
  else
    echo "Starting PM2 process: $APP_NAME -> current/$ENTRY..."
    $PM2_CMD start "current/$ENTRY" --name "$APP_NAME" 2>/dev/null || true
  fi
fi
$PM2_CMD save 2>/dev/null || true

# Give process a moment to bind and ensure open socket permissions
sleep 1
[ -S "$APP_DIR/app.sock" ] && chmod 777 "$APP_DIR/app.sock" 2>/dev/null || true

# Auto-configure reverse proxy or PHP Unix socket bridge
if [ "$IS_SHARED_HOSTING" -eq 1 ] || [ -S "$APP_DIR/app.sock" ]; then
  echo "Deploying PHP cURL Unix domain socket bridge for LiteSpeed / Apache..."
  cat << 'PHP_BRIDGE_EOF' > "$APP_DIR/index.php"
<?php
$sock = __DIR__ . '/app.sock';
if (!file_exists($sock)) {
    http_response_code(503);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'API backend is starting up...', 'status' => 503]);
    exit;
}

$ch = curl_init();
curl_setopt($ch, CURLOPT_UNIX_SOCKET_PATH, $sock);
$uri = $_SERVER['REQUEST_URI'] ?? '/';
curl_setopt($ch, CURLOPT_URL, 'http://localhost' . $uri);
curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $_SERVER['REQUEST_METHOD']);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HEADER, true);
curl_setopt($ch, CURLOPT_FOLLOWLOCATION, false);
curl_setopt($ch, CURLOPT_TIMEOUT, 60);

$headers = [];
foreach (getallheaders() as $name => $value) {
    if (strtolower($name) !== 'host') {
        $headers[] = "$name: $value";
    }
}
$headers[] = 'Host: ' . ($_SERVER['HTTP_HOST'] ?? 'localhost');
$headers[] = 'X-Forwarded-For: ' . ($_SERVER['REMOTE_ADDR'] ?? '');
$headers[] = 'X-Forwarded-Proto: ' . ((!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http');

if (in_array($_SERVER['REQUEST_METHOD'], ['POST', 'PUT', 'PATCH', 'DELETE'])) {
    $body = file_get_contents('php://input');
    curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
}

curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$headerSize = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
curl_close($ch);

if ($response === false) {
    http_response_code(502);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Bad gateway', 'status' => 502]);
    exit;
}

$responseHeaders = substr($response, 0, $headerSize);
$responseBody = substr($response, $headerSize);

http_response_code($httpCode);
foreach (explode("\r\n", $responseHeaders) as $header) {
    if (!empty($header) && !str_starts_with(strtolower($header), 'transfer-encoding:') && !str_starts_with(strtolower($header), 'connection:')) {
        header($header, false);
    }
}
echo $responseBody;
PHP_BRIDGE_EOF
  chmod 644 "$APP_DIR/index.php" 2>/dev/null || true

  cat << 'HTACCESS_BRIDGE_EOF' > "$APP_DIR/.htaccess"
DirectoryIndex index.php

<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteRule ^(.*)$ index.php [QSA,L]
</IfModule>
HTACCESS_BRIDGE_EOF
  chmod 644 "$APP_DIR/.htaccess" 2>/dev/null || true

else
  NODE_PORT=$(grep -E '^[[:space:]]*PORT=' "$SHARED_DIR/.env" "$APP_DIR/.env" "$RELEASE_DIR/.env" 2>/dev/null | head -n 1 | cut -d '=' -f 2 | tr -d '"\r\n ' || echo "")
  [ -z "$NODE_PORT" ] && NODE_PORT="3000"

  if [ ! -f "$APP_DIR/.htaccess" ] || ! grep -q "127.0.0.1" "$APP_DIR/.htaccess" 2>/dev/null; then
    echo "Configuring LiteSpeed/Apache reverse proxy to http://127.0.0.1:$NODE_PORT in .htaccess..."
    cat << 'HTACCESS_NODE_EOF' > "$APP_DIR/.htaccess"
Options -Indexes
DirectoryIndex disabled

<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{HTTP:Upgrade} websocket [NC]
  RewriteCond %{HTTP:Connection} upgrade [NC]
  RewriteRule ^(.*)$ ws://127.0.0.1:__PORT__/$1 [P,L]
  RewriteRule ^(index\.php)?$ http://127.0.0.1:__PORT__/ [P,L]
  RewriteRule ^(.*)$ http://127.0.0.1:__PORT__/$1 [P,L,QSA]
</IfModule>
HTACCESS_NODE_EOF
    sed -i "s/__PORT__/$NODE_PORT/g" "$APP_DIR/.htaccess" 2>/dev/null || true
    chmod 644 "$APP_DIR/.htaccess" 2>/dev/null || true
  fi
fi

# Prune old releases (keep latest 3 to save disk & inodes)
cd "$APP_DIR/releases"
ls -dt "$APP_DIR/releases"/* | tail -n +4 | xargs rm -rf 2>/dev/null || true
echo "Atomic switch complete. PM2 workers reloaded with zero dropped connections."`
  },
  {
    id: 'cpanel-sftp',
    framework: 'cpanel',
    label: '📁 cPanel Pure SFTP Sync',
    badge: 'Zero-Shell',
    desc: 'Direct SFTP transfer without remote shell execution (resolves "Unable to exec")',
    architecture: 'cpanel-sftp',
    isWindows: false,
    script: `# -------------------------------------------------------------
# cPanel Pure SFTP Sync (Zero-Shell Execution)
# Resolves: SSH connection failed: Unable to exec restriction
# -------------------------------------------------------------
# Pre-compiled local assets and bundle are streamed directly over SFTP
# into the web root without requiring SSH terminal exec channels.
#
# Web Root: public_html (or subdomain path)
# Target Files: Pre-compiled dist/*, index.php / index.html, .htaccess
echo "Preparing pre-compiled artifact package for SFTP delivery..."
echo "SFTP sync stream initialized directly to target root."
echo "Zero remote shell execution required. Pure SFTP payload transfer active."`
  },
  {
    id: 'custom',
    framework: 'custom',
    label: '📄 Custom Shell Hook',
    badge: 'Universal',
    desc: 'Generic script deployment with full lifecycle hook freedom',
    architecture: 'custom',
    isWindows: false,
    script: `# -------------------------------------------------------------
# Custom Target Deployment Hook
# -------------------------------------------------------------
echo "Executing custom deployment hook at $(date)..."
# Add your custom build, migration, or process restart commands here:
echo "Custom deployment step completed successfully."`
  },
  {
    id: 'react-spa',
    framework: 'react',
    label: 'React (Vite / CRA) SPA',
    badge: 'Vite / Nginx',
    desc: 'Builds app into dist/, protects source files, and routes SPA',
    architecture: 'standard',
    isWindows: false,
    script: `# ==============================================================================
# 🚀 REACT / VITE SPA AUTOMATED RELEASE HOOK
# ==============================================================================

# 1. Discover modern Node.js 22/20 & npm (Hostinger, cPanel, NVM, Linux VPS)
for p in /opt/alt/alt-nodejs22/root/usr/bin /opt/alt/alt-nodejs20/root/usr/bin /opt/cpanel/ea-nodejs22/bin /opt/cpanel/ea-nodejs20/bin; do
  if [ -d "$p" ]; then
    export PATH="$p:$PATH"
    break
  fi
done
for p in "$HOME/.local/bin" /usr/local/bin; do [ -d "$p" ] && export PATH="$p:$PATH"; done
if [ -d "$HOME/.nvm" ]; then
  export NVM_DIR="$HOME/.nvm"
  if [ -s "$NVM_DIR/nvm.sh" ]; then
    . "$NVM_DIR/nvm.sh" 2>/dev/null || true
    nvm use 22 2>/dev/null || nvm use 20 2>/dev/null || true
  fi
fi

# 2. Deploy pre-compiled static bundle or fallback to server build
if [ -d "dist" ] && [ -f "dist/index.html" ]; then
  echo "⚡ Pre-compiled static assets detected in dist/. Syncing directly (0s build, 0% CPU)..."
  cp -rf dist/* .
  rm -rf node_modules package-lock.json 2>/dev/null || true
else
  echo "📦 Compiling production bundle on server..."
  export NO_UPDATE_NOTIFIER=1
  export RAYON_NUM_THREADS=1
  export ROLLDOWN_WORKERS=1
  export UV_THREADPOOL_SIZE=1
  export NODE_OPTIONS="--max-old-space-size=512"
  npm ci 2>/dev/null || npm install 2>/dev/null || true
  npm run build
  if [ -d "dist" ]; then
    cp -rf dist/* .
    rm -rf node_modules package-lock.json 2>/dev/null || true
  fi
fi

# 4. Standard SPA client-side fallback routing (.htaccess) with cache prevention
cat << 'HTACCESS' > .htaccess
<Files "index.html">
  <IfModule mod_headers.c>
    Header set Cache-Control "no-cache, no-store, must-revalidate"
    Header set Pragma "no-cache"
    Header set Expires 0
  </IfModule>
</Files>

<IfModule mod_headers.c>
  <FilesMatch "\.(js|css|png|jpg|jpeg|gif|svg|woff|woff2)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>
</IfModule>

<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteRule ^setup/(.*)$ setup.php?file=$1 [QSA,L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>
HTACCESS

echo "✅ React SPA build & routing deployment completed successfully."`
  },
  {
    id: 'react-build',
    framework: 'react',
    label: '⚡ React (Build Only)',
    badge: 'Compile Only',
    desc: 'Runs npm install && npm run build into dist/',
    architecture: 'standard',
    isWindows: false,
    script: `export NO_UPDATE_NOTIFIER=1
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
nvm use 22 2>/dev/null || nvm use 20 2>/dev/null || nvm install 20 2>/dev/null || true
for d in $(ls -d $HOME/.nvm/versions/node/* 2>/dev/null | sort -V -r); do
  if [ -d "$d/bin" ]; then
    export PATH="$d/bin:$PATH"
    break
  fi
done
for p in /opt/cpanel/ea-nodejs22/bin /opt/cpanel/ea-nodejs20/bin /opt/alt/alt-nodejs22/root/usr/bin /opt/alt/alt-nodejs20/root/usr/bin /usr/local/bin /usr/bin; do
  [ -d "$p" ] && export PATH="$PATH:$p"
done
export RAYON_NUM_THREADS=1
export ROLLDOWN_WORKERS=1
export UV_THREADPOOL_SIZE=1
export NODE_OPTIONS="--max-old-space-size=512"
npm ci 2>/dev/null || npm install
RAYON_NUM_THREADS=1 npm run build`
  },
  {
    id: 'laravel',
    framework: 'laravel',
    label: 'Laravel + Migrations',
    badge: 'In-Place',
    desc: 'Routes to public/, auto-creates .env, installs dependencies & migrates',
    architecture: 'standard',
    isWindows: false,
    script: `# 1. Immediately create root index.php and .htaccess to eliminate LiteSpeed "Index of /"
cat << 'INDEX_PHP' > index.php
<?php
$uri = urldecode(
    parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/'
);
if ($uri !== '/' && file_exists(__DIR__ . '/public' . $uri)) {
    return false;
}
require_once __DIR__ . '/public/index.php';
INDEX_PHP

cat << 'HTACCESS' > .htaccess
Options -Indexes
DirectoryIndex index.php public/index.php index.html

<IfModule mod_rewrite.c>
    RewriteEngine On

    # Serve static assets directly from public/ if requested without prefix
    RewriteCond %{DOCUMENT_ROOT}/public/$1 -f
    RewriteRule ^(.+)$ public/$1 [L]

    # Route all requests to index.php
    RewriteCond %{REQUEST_FILENAME} !-f
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteRule ^(.*)$ index.php [L]
</IfModule>
HTACCESS

# 2. Add common node/php paths to PATH for shared hosting (cPanel / LiteSpeed)
for p in /opt/cpanel/ea-nodejs22/bin /opt/cpanel/ea-nodejs20/bin /opt/alt/alt-nodejs22/root/usr/bin /opt/alt/alt-nodejs20/root/usr/bin /usr/local/bin /usr/bin; do
  [ -d "$p" ] && export PATH="$PATH:$p"
done

# 3. Environment file setup & clear any stale bootstrap cache
[ ! -f .env ] && [ -f .env.example ] && cp .env.example .env

# Clear stale bootstrap caches so artisan reads fresh environment variables
rm -f bootstrap/cache/config.php bootstrap/cache/routes.php bootstrap/cache/packages.php bootstrap/cache/services.php 2>/dev/null || true

# Ensure APP_KEY exists and has a non-empty value
if [ -f .env ]; then
  # Remove empty APP_KEY definitions
  sed -i -E '/^APP_KEY=(""|'\'\''|)?$/d' .env 2>/dev/null || true
  if ! grep -q "^APP_KEY=" .env; then
    NEW_KEY="base64:$(head -c 32 /dev/urandom | base64)"
    echo "APP_KEY=\${NEW_KEY}" >> .env
  fi
fi

# 4. Dependencies & Database migration
composer install --no-interaction --prefer-dist --optimize-autoloader --no-dev || true
php -r '$env=parse_ini_file(".env"); if (!empty($env["DB_HOST"]) && !empty($env["DB_DATABASE"])) { $pdo=new PDO("mysql:host=".$env["DB_HOST"].";port=".($env["DB_PORT"]??3306), $env["DB_USERNAME"]??"", $env["DB_PASSWORD"]??""); $pdo->exec("CREATE DATABASE IF NOT EXISTS \\\`".$env["DB_DATABASE"]."\\\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"); }' 2>/dev/null || true
php artisan migrate --force || true

# 5. Storage & Laravel caches
php artisan storage:link 2>/dev/null || true
php artisan config:cache || true
php artisan route:cache || true
php artisan view:cache || true

# 6. Build Vite / frontend assets if present
if [ -f "package.json" ]; then
  if command -v npm >/dev/null 2>&1; then
    if [ ! -d "node_modules" ]; then
      npm install --prefer-offline --no-audit --no-fund 2>/dev/null || true
    fi
    npm run build || true
  else
    echo "Notice: npm not found in PATH on server. Skipping frontend build."
  fi
fi`
  },
  {
    id: 'windows-node',
    framework: 'node',
    label: '🪟 Windows Node.js API (XAMPP / Apache)',
    badge: 'Windows',
    desc: 'Runs npm install, migrations, background Scheduled Task runner, and Apache reverse proxy',
    architecture: 'windows-node',
    isWindows: true,
    script: [
      '# -------------------------------------------------------------',
      '# Windows Server / XAMPP Deployment (Node.js API)',
      '# -------------------------------------------------------------',
      'export PATH="/c/Program Files/nodejs:/c/Program Files/Git/cmd:/c/Program Files/Git/bin:$PATH"',
      'export MSYS_NO_PATHCONV=1',
      'export MSYS2_ARG_CONV_EXCL="*"',
      '',
      'echo "Installing Node.js dependencies..."',
      'npm install',
      '',
      'if [ -f "prisma/schema.prisma" ]; then',
      '  echo "Applying Prisma database migrations..."',
      '  npx prisma migrate deploy || true',
      'elif [ -f "knexfile.js" ]; then',
      '  echo "Applying Knex database migrations..."',
      '  npx knex migrate:latest || true',
      'fi',
      '',
      'NODE_PORT=$(grep -E \'^[[:space:]]*PORT=\' .env 2>/dev/null | head -n 1 | cut -d \'=\' -f 2 | tr -d \'"\\r\\n \' || echo "")',
      '[ -z "$NODE_PORT" ] && NODE_PORT="8000"',
      '',
      'DIR_BASENAME=$(basename "$(pwd)")',
      'TASK_NAME="Task_${DIR_BASENAME}"',
      '',
      'ENTRY="src/server.js"',
      '[ -f "server.js" ] && ENTRY="server.js"',
      '[ -f "index.js" ] && ENTRY="index.js"',
      '[ -f "app.js" ] && ENTRY="app.js"',
      '',
      'WIN_DIR="C:${PWD#/c}"',
      'WIN_DIR="${WIN_DIR//\\//\\\\\\\\}"',
      'WIN_ENTRY="${ENTRY//\\//\\\\\\\\}"',
      '',
      'echo "Configuring Apache reverse proxy..."',
      'cat << \'HTACCESS_EOF\' > .htaccess',
      'Options -Indexes',
      'DirectoryIndex disabled',
      '',
      '<IfModule mod_rewrite.c>',
      '  RewriteEngine On',
      '  RewriteCond %{HTTP:Upgrade} websocket [NC]',
      '  RewriteCond %{HTTP:Connection} upgrade [NC]',
      '  RewriteRule ^(.*)$ ws://127.0.0.1:__PORT__/$1 [P,L]',
      '  RewriteRule ^(index\\.php)?$ http://127.0.0.1:__PORT__/ [P,L]',
      '  RewriteRule ^(.*)$ http://127.0.0.1:__PORT__/$1 [P,L,QSA]',
      '</IfModule>',
      'HTACCESS_EOF',
      'sed -i "s/__PORT__/$NODE_PORT/g" .htaccess',
      '',
      'echo "Configuring persistent Windows background runner..."',
      'cat << START_CMD_EOF > start_service.cmd',
      '@echo off',
      'cd /d "${WIN_DIR}"',
      '"C:\\Program Files\\nodejs\\node.exe" ${WIN_ENTRY} >> "${WIN_DIR}\\server.log" 2>&1',
      'START_CMD_EOF',
      '',
      'schtasks.exe //query //tn "$TASK_NAME" >/dev/null 2>&1 || schtasks.exe //create //tn "$TASK_NAME" //tr "${WIN_DIR}\\start_service.cmd" //sc onstart //ru SYSTEM //f >/dev/null 2>&1 || true',
      '',
      'echo "Restarting Node.js service on port $NODE_PORT..."',
      'powershell.exe -NoProfile -Command "Stop-Process -Id (Get-NetTCPConnection -LocalPort $NODE_PORT -ErrorAction SilentlyContinue).OwningProcess -Force -ErrorAction SilentlyContinue" 2>/dev/null || true',
      'schtasks.exe //run //tn "$TASK_NAME" 2>/dev/null || schtasks.exe /run /tn "$TASK_NAME" 2>/dev/null || powershell.exe -NoProfile -Command "Start-Process cmd.exe -ArgumentList \'/c\', \'${WIN_DIR}\\start_service.cmd\' -WindowStyle Hidden" 2>/dev/null || true',
      '',
      'echo "Node.js API active and reverse-proxied via Apache on port $NODE_PORT."'
    ].join('\n')
  },
  {
    id: 'windows-spa',
    framework: 'react',
    label: '🪟 Windows React / Vite SPA (XAMPP / Apache)',
    badge: 'Windows',
    desc: 'Compiles production bundle, syncs dist/ into Apache root, and enables client-side routing',
    architecture: 'windows-spa',
    isWindows: true,
    script: [
      '# -------------------------------------------------------------',
      '# Windows Server / XAMPP Deployment (React / Vite / Vue / SPA)',
      '# -------------------------------------------------------------',
      'export PATH="/c/Program Files/nodejs:/c/Program Files/Git/cmd:/c/Program Files/Git/bin:$PATH"',
      'export MSYS_NO_PATHCONV=1',
      'export MSYS2_ARG_CONV_EXCL="*"',
      '',
      '# Restore pristine index.html before building if previously overwritten',
      'git checkout -- index.html 2>/dev/null || true',
      '',
      'echo "Installing dependencies..."',
      'npm install',
      '',
      'DIR_BASENAME=$(basename "$(pwd)")',
      '',
      '# Auto-inject basename into BrowserRouter if not specified in code',
      'for RF in src/main.jsx src/main.tsx src/main.js src/App.jsx src/App.tsx src/App.js src/index.jsx src/index.js src/router/index.tsx src/router/index.jsx src/router.tsx src/router.js; do',
      '  if [ -f "$RF" ] && grep -q "<BrowserRouter" "$RF" && ! grep -q "basename" "$RF"; then',
      '    sed -i -E \'s/<BrowserRouter([ >])/<BrowserRouter basename="\\/\'"$DIR_BASENAME"\'"\\1/g\' "$RF" 2>/dev/null || true',
      '  fi',
      'done',
      '',
      'echo "Compiling production bundle..."',
      'VITE_ROUTER_BASE="/$DIR_BASENAME" npm run build -- --base=./ 2>/dev/null || npm run build',
      'git checkout -- src/ 2>/dev/null || true',
      '',
      '# Sync compiled assets into Apache document root',
      'if [ -d "dist" ]; then',
      '  echo "Deploying dist/ assets to web root..."',
      '  cp -rf dist/* .',
      'elif [ -d "build" ]; then',
      '  echo "Deploying build/ assets to web root..."',
      '  cp -rf build/* .',
      'fi',
      '',
      '# Ensure <base href="/$DIR_BASENAME/"> is set in index.html for correct asset resolution across all deep routes',
      'if [ -f "index.html" ]; then',
      '  if grep -q "<base" index.html; then',
      '    sed -i -E \'s/<base[^>]*>/<base href="\\/\'"$DIR_BASENAME"\'\\/" \\/>/g\' index.html 2>/dev/null || true',
      '  else',
      '    sed -i -E \'s/<head>/<head>\\n    <base href="\\/\'"$DIR_BASENAME"\'\\/" \\/>/g\' index.html 2>/dev/null || true',
      '  fi',
      'fi',
      '',
      'echo "Configuring Apache SPA fallback routing (.htaccess)..."',
      'cat << \'HTACCESS_EOF\' > .htaccess',
      'Options -Indexes',
      '<IfModule mod_rewrite.c>',
      '  RewriteEngine On',
      '  RewriteBase /__SUBDIR__/',
      '  RewriteRule ^index\\.html$ - [L]',
      '  RewriteCond %{REQUEST_FILENAME} !-f',
      '  RewriteCond %{REQUEST_FILENAME} !-d',
      '  RewriteRule . /__SUBDIR__/index.html [L]',
      '</IfModule>',
      'HTACCESS_EOF',
      'sed -i "s/__SUBDIR__/$DIR_BASENAME/g" .htaccess',
      '',
      'echo "Windows SPA deployment complete! Available at http://localhost/$DIR_BASENAME/"'
    ].join('\n')
  },
  {
    id: 'windows-laravel',
    framework: 'laravel',
    label: '🪟 Windows Laravel / PHP (WAMP / XAMPP / Apache)',
    badge: 'Windows',
    desc: 'Composer install, artisan migrate, storage permissions, and Apache/WAMP public routing',
    architecture: 'windows-php',
    isWindows: true,
    script: `# -------------------------------------------------------------
# Windows Server / WAMP / XAMPP Deployment (Laravel / PHP)
# -------------------------------------------------------------
# Auto-discover PHP across WAMP, XAMPP, Laragon, and standard paths
for p in /c/xampp/php /c/laragon/bin/php/php* /c/wamp64/bin/php/php* /c/wamp/bin/php/php* "/c/Program Files/PHP"*; do
  if [ -d "$p" ] && [ -x "$p/php.exe" ]; then
    export PATH="$p:/c/ProgramData/ComposerSetup/bin:/c/Program Files/Git/cmd:$PATH"
    break
  fi
done

echo "Ensuring storage and cache folders exist..."
mkdir -p storage/framework/sessions storage/framework/views storage/framework/cache/data storage/logs storage/app/public bootstrap/cache 2>/dev/null || true
chmod -R 777 storage bootstrap/cache 2>/dev/null || true

if [ -f "composer.json" ]; then
  echo "Installing Composer dependencies..."
  COMPOSER_BIN="composer"
  command -v composer.bat >/dev/null 2>&1 && COMPOSER_BIN="composer.bat"
  $COMPOSER_BIN install --no-interaction --prefer-dist --optimize-autoloader --no-dev || true
fi

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp -f .env.example .env
fi

if [ -f "artisan" ]; then
  if ! grep -qE '^[[:space:]]*APP_KEY=base64:' .env 2>/dev/null; then
    echo "Generating application encryption key..."
    php artisan key:generate --force || true
  fi
  if grep -qiE '"tymon/jwt-auth"' composer.json 2>/dev/null && ! grep -qE '^[[:space:]]*JWT_SECRET=[a-zA-Z0-9]' .env 2>/dev/null; then
    echo "Generating jwt-auth secret..."
    php artisan jwt:secret --force || true
  fi
  echo "Running database migrations..."
  php artisan migrate --force || true
  php artisan storage:link 2>/dev/null || true
  php artisan optimize:clear || true
fi

# 1. Create root index.php gateway so Apache immediately serves Laravel
if [ -f "public/index.php" ]; then
  cat << 'PHP_EOF' > index.php
<?php
require_once __DIR__ . '/public/index.php';
PHP_EOF
  chmod 644 index.php 2>/dev/null || true
fi

# 2. Create root .htaccess to route requests and block access to .env
cat << 'HT_EOF' > .htaccess
<IfModule mod_rewrite.c>
  Options -MultiViews -Indexes
  RewriteEngine On
  RewriteCond %{HTTP:Authorization} .
  RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]
  RewriteRule ^\.(?!well-known) - [F,L]
  RewriteRule ^(app|bootstrap|config|database|resources|routes|storage|tests|vendor)(/|$) - [F,L]
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteRule ^ index.php [L]
</IfModule>
HT_EOF
chmod 644 .htaccess 2>/dev/null || true

# 3. Create WAMP Alias so Apache maps alias directly to public/
if [ -d "/c/wamp64/alias" ]; then
  DIR_NAME=$(basename "$(pwd)")
  WIN_PATH=$(pwd -W 2>/dev/null || cygpath -m "$(pwd)" 2>/dev/null || pwd)
  cat << WAMP_EOF > "/c/wamp64/alias/\${DIR_NAME}.conf"
Alias /\${DIR_NAME} "\${WIN_PATH}/public/"

<Directory "\${WIN_PATH}/public/">
  Options Indexes FollowSymLinks MultiViews
  AllowOverride All
  Require all granted
</Directory>
WAMP_EOF
  echo "Configured WAMP Alias: /c/wamp64/alias/\${DIR_NAME}.conf"
fi

echo "Windows Laravel deployment complete."`
  },
  {
    id: 'node',
    framework: 'node',
    label: '🟢 Node.js / Express',
    badge: 'In-Place',
    desc: 'Installs dependencies and restarts daemon via PM2',
    architecture: 'standard',
    isWindows: false,
    script: `export NO_UPDATE_NOTIFIER=1
for p in /opt/alt/alt-nodejs22/root/usr/bin /opt/alt/alt-nodejs20/root/usr/bin /opt/cpanel/ea-nodejs22/bin /opt/cpanel/ea-nodejs20/bin "$HOME/.local/bin" "$HOME/.npm-global/bin" /usr/local/bin; do
  [ -d "$p" ] && export PATH="$p:$PATH"
done
if [ -d "$HOME/.nvm" ]; then
  export NVM_DIR="$HOME/.nvm"
  [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh" 2>/dev/null || true
  nvm use 22 2>/dev/null || nvm use 20 2>/dev/null || true
fi

npm ci 2>/dev/null || npm install

ENTRY=""
if [ -f "package.json" ]; then
  ENTRY=$(node -e 'try { const p = require("./package.json"); process.stdout.write(p.main || (p.scripts && p.scripts.start ? p.scripts.start.replace(/^node\\s+/, "") : "")); } catch(e){}' 2>/dev/null || echo "")
fi
if [ -z "$ENTRY" ] || [ ! -f "$ENTRY" ]; then
  for candidate in server.js index.js app.js src/server.js src/index.js dist/index.js bin/www; do
    if [ -f "$candidate" ]; then
      ENTRY="$candidate"
      break
    fi
  done
fi
[ -z "$ENTRY" ] && ENTRY="index.js"

PM2_CMD="pm2"
command -v pm2 >/dev/null 2>&1 || PM2_CMD="$HOME/.local/bin/pm2"
command -v "$PM2_CMD" >/dev/null 2>&1 || PM2_CMD="npx --no-install pm2"

APP_NAME="$(basename "$(pwd)")"
if $PM2_CMD describe "$APP_NAME" >/dev/null 2>&1; then
  $PM2_CMD reload "$APP_NAME" 2>/dev/null || $PM2_CMD restart "$APP_NAME" 2>/dev/null || true
else
  $PM2_CMD start "$ENTRY" --name "$APP_NAME" 2>/dev/null || true
fi
$PM2_CMD save 2>/dev/null || true

# Auto-configure reverse proxy for LiteSpeed & Apache
NODE_PORT=$(grep -E '^[[:space:]]*PORT=' .env 2>/dev/null | head -n 1 | cut -d '=' -f 2 | tr -d '"\r\n ' || echo "")
[ -z "$NODE_PORT" ] && NODE_PORT="3000"
if [ ! -f ".htaccess" ] || ! grep -q "127.0.0.1" .htaccess 2>/dev/null; then
  cat << 'HTACCESS_NODE_EOF' > .htaccess
Options -Indexes
DirectoryIndex disabled

<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{HTTP:Upgrade} websocket [NC]
  RewriteCond %{HTTP:Connection} upgrade [NC]
  RewriteRule ^(.*)$ ws://127.0.0.1:__PORT__/$1 [P,L]
  RewriteRule ^(index\.php)?$ http://127.0.0.1:__PORT__/ [P,L]
  RewriteRule ^(.*)$ http://127.0.0.1:__PORT__/$1 [P,L,QSA]
</IfModule>
HTACCESS_NODE_EOF
  sed -i "s/__PORT__/$NODE_PORT/g" .htaccess 2>/dev/null || true
  chmod 644 .htaccess 2>/dev/null || true
fi`
  }
]

export const isWindowsServer = (server) => {
  if (!server) return false
  const name = (server.name || '').toLowerCase()
  const host = (server.host || '').toLowerCase()
  const username = (server.username || '').toLowerCase()
  const port = Number(server.port)
  return (
    server.osType === 'WINDOWS' ||
    server.operatingSystem?.toLowerCase().includes('windows') ||
    port === 5985 ||
    port === 5986 ||
    username === 'administrator' ||
    name.includes('windows') ||
    name.includes('win-') ||
    name.includes('xampp') ||
    name.includes('fmdq') ||
    host === '10.10.15.59' ||
    host === '101-php-01.fmdqgroup.com'
  )
}

export const selectBestPresetForServer = (server, currentFramework) => {
  if (server?.serverType === 'CPANEL_SFTP' || server?.iconType === 'cpanel' || server?.host === 'travaiq.com') {
    return TARGET_PRESETS.find((p) => p.id === 'cpanel-sftp')
  }
  const isWin = isWindowsServer(server)
  if (isWin) {
    if (currentFramework === 'node') return TARGET_PRESETS.find((p) => p.id === 'windows-node')
    if (currentFramework === 'react') return TARGET_PRESETS.find((p) => p.id === 'windows-spa')
    if (currentFramework === 'laravel') return TARGET_PRESETS.find((p) => p.id === 'windows-laravel')
    return TARGET_PRESETS.find((p) => p.isWindows) || TARGET_PRESETS[0]
  }

  // Linux / Unix server
  if (currentFramework === 'node') {
    return TARGET_PRESETS.find((p) => p.id === 'atomic-node') || TARGET_PRESETS.find((p) => p.id === 'node')
  }
  if (currentFramework === 'laravel') {
    return TARGET_PRESETS.find((p) => p.id === 'atomic-laravel') || TARGET_PRESETS.find((p) => p.id === 'laravel')
  }
  if (currentFramework === 'react') {
    return TARGET_PRESETS.find((p) => p.id === 'react-spa') || TARGET_PRESETS.find((p) => p.id === 'react-build')
  }
  if (currentFramework === 'custom') {
    return TARGET_PRESETS.find((p) => p.id === 'custom')
  }
  return TARGET_PRESETS.find((p) => !p.isWindows && p.framework === currentFramework) || TARGET_PRESETS.find((p) => !p.isWindows) || TARGET_PRESETS[0]
}
