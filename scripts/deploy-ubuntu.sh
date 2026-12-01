#!/usr/bin/env bash
# MKT-CRM Ubuntu 部署/运维脚本
#
# 首次部署：
#   cd /opt/mkt-crm
#   sudo bash scripts/deploy-ubuntu.sh deploy
#
# 默认域名为 mktcrm.mlamp.cn；临时使用其他域名时：
#   sudo SERVER_NAME=other.example.com bash scripts/deploy-ubuntu.sh deploy
#
# 常用运维命令：
#   sudo bash scripts/deploy-ubuntu.sh status
#   sudo bash scripts/deploy-ubuntu.sh backup
#   sudo bash scripts/deploy-ubuntu.sh logs

set -Eeuo pipefail

# ==================== 可调整配置 ====================
APP_DIR="${APP_DIR:-/opt/mkt-crm}"
SERVICE_NAME="${SERVICE_NAME:-mkt-crm}"
# 该服务器统一由 root 运维，默认直接以 root 构建和运行，
# 不创建额外系统用户，避免修改 /etc/passwd 和 /etc/group。
APP_USER="${APP_USER:-root}"
APP_GROUP="${APP_GROUP:-root}"
PORT="${PORT:-3000}"
SERVER_NAME="${SERVER_NAME:-mktcrm.mlamp.cn}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/mkt-crm}"
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"

# 与本服务器现有 Nginx 项目保持一致，直接放在 sites-enabled。
NGINX_SITE="${NGINX_SITE:-/etc/nginx/sites-enabled/mkt-crm.conf}"
TLS_CERT_FILE="${TLS_CERT_FILE:-/etc/nginx/tls/magnolia/mlamp.cn.crt}"
TLS_KEY_FILE="${TLS_KEY_FILE:-/etc/nginx/tls/magnolia/mlamp.cn.key}"

SYSTEMD_FILE="/etc/systemd/system/${SERVICE_NAME}.service"
DB_FILE="${APP_DIR}/data/mkt-crm.db"

# ==================== 基础函数 ====================
log() {
  printf '\n[%s] %s\n' "$(date '+%F %T')" "$*"
}

die() {
  printf '\n[错误] %s\n' "$*" >&2
  exit 1
}

require_root() {
  if [[ "${EUID}" -ne 0 ]]; then
    die "请使用 sudo 执行：sudo bash scripts/deploy-ubuntu.sh deploy"
  fi
}

check_app_dir() {
  [[ -d "${APP_DIR}" ]] || die "项目目录不存在：${APP_DIR}"
  [[ -f "${APP_DIR}/package.json" ]] || die "${APP_DIR} 不是项目根目录，未找到 package.json"
  [[ -f "${APP_DIR}/server.js" ]] || die "${APP_DIR} 不是项目根目录，未找到 server.js"
}

install_missing_packages() {
  local packages=()

  command -v curl >/dev/null 2>&1 || packages+=(curl)
  command -v make >/dev/null 2>&1 || packages+=(build-essential)
  command -v g++ >/dev/null 2>&1 || packages+=(build-essential)
  command -v python3 >/dev/null 2>&1 || packages+=(python3)
  command -v sqlite3 >/dev/null 2>&1 || packages+=(sqlite3)
  command -v nginx >/dev/null 2>&1 || packages+=(nginx)
  command -v openssl >/dev/null 2>&1 || packages+=(openssl)
  if ((${#packages[@]} > 0)); then
    log "安装缺少的系统依赖：${packages[*]}"
    apt-get update
    # 数组中可能有重复包，apt 可以安全处理。
    DEBIAN_FRONTEND=noninteractive apt-get install -y "${packages[@]}"
  fi
}

check_runtime() {
  command -v node >/dev/null 2>&1 || die "未安装 Node.js"
  command -v npm >/dev/null 2>&1 || die "未安装 npm"
  command -v systemctl >/dev/null 2>&1 || die "当前系统不支持 systemd"

  local node_major
  node_major="$(node -p "process.versions.node.split('.')[0]")"
  if ((node_major < 22)); then
    die "Node.js 版本过低：$(node -v)，请安装 Node.js 22"
  fi

  log "运行环境检查通过：Node $(node -v)，npm $(npm -v)，Python $(python3 --version 2>&1)"
}

ensure_user_and_dirs() {
  getent group "${APP_GROUP}" >/dev/null || die "运行用户组不存在：${APP_GROUP}"
  id "${APP_USER}" >/dev/null 2>&1 || die "运行用户不存在：${APP_USER}"

  install -d -o "${APP_USER}" -g "${APP_GROUP}" -m 0750 "${APP_DIR}/data"
  install -d -o "${APP_USER}" -g "${APP_GROUP}" -m 0750 "${APP_DIR}/uploads"
  install -d -o root -g root -m 0700 "${BACKUP_DIR}"

  # 默认使用 root，与本服务器现有运维方式保持一致。
  chown -R "${APP_USER}:${APP_GROUP}" "${APP_DIR}"
}

# ==================== 数据备份 ====================
backup_database() {
  require_root
  install_missing_packages
  install -d -o root -g root -m 0700 "${BACKUP_DIR}"

  if [[ ! -f "${DB_FILE}" ]]; then
    log "数据库尚未创建，跳过备份：${DB_FILE}"
    return 0
  fi

  local timestamp backup_file
  timestamp="$(date '+%Y%m%d-%H%M%S')"
  backup_file="${BACKUP_DIR}/mkt-crm-${timestamp}.db"

  log "备份数据库到 ${backup_file}.gz"
  # SQLite .backup 可在应用运行期间生成包含 WAL 数据的一致性备份。
  sqlite3 "${DB_FILE}" ".backup '${backup_file}'"
  gzip "${backup_file}"
  find "${BACKUP_DIR}" -type f -name 'mkt-crm-*.db.gz' -mtime "+${BACKUP_KEEP_DAYS}" -delete
  log "数据库备份完成"
}

# ==================== 应用构建 ====================
build_application() {
  log "安装 Node.js 依赖"
  cd "${APP_DIR}"

  if ! runuser -u "${APP_USER}" -- npm ci; then
    die "npm ci 失败。请检查服务器能否访问 package-lock.json 中的 npm.mlamp.cn，或先在开发环境重新生成可访问源的 lock 文件。"
  fi

  log "构建 React 前端"
  runuser -u "${APP_USER}" -- npm run build
  [[ -f "${APP_DIR}/dist/index.html" ]] || die "构建失败：未生成 dist/index.html"

  # vite build 会清空 dist/：恢复 echarts 与 SDR 看板，否则图表全挂
  if [[ -f "${APP_DIR}/scripts/ensure-echarts.sh" ]]; then
    bash "${APP_DIR}/scripts/ensure-echarts.sh" || log "⚠️ echarts 恢复失败，已跳过"
  fi
  if [[ -f "${APP_DIR}/sdr-dashboard.html" ]]; then
    cp "${APP_DIR}/sdr-dashboard.html" "${APP_DIR}/dist/" || log "⚠️ sdr-dashboard.html 复制失败，已跳过"
  fi

  log "移除生产环境不需要的开发依赖"
  runuser -u "${APP_USER}" -- npm prune --omit=dev
}

# ==================== systemd ====================
write_systemd_service() {
  if [[ -e "${SYSTEMD_FILE}" || -L "${SYSTEMD_FILE}" ]]; then
    log "沿用已有 systemd 服务配置：${SYSTEMD_FILE}"
    systemctl daemon-reload
    systemctl enable "${SERVICE_NAME}" >/dev/null
    return 0
  fi

  log "写入 systemd 服务：${SYSTEMD_FILE}"
  cat >"${SYSTEMD_FILE}" <<EOF
[Unit]
Description=MKT-CRM Node.js Service
After=network.target

[Service]
Type=simple
User=${APP_USER}
Group=${APP_GROUP}
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
Environment=PORT=${PORT}
ExecStart=$(command -v node) ${APP_DIR}/server.js
Restart=on-failure
RestartSec=5
TimeoutStopSec=30
KillSignal=SIGTERM
UMask=0027

# 只允许应用写数据库和临时上传目录。
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true
ReadWritePaths=${APP_DIR}/data ${APP_DIR}/uploads

[Install]
WantedBy=multi-user.target
EOF

  systemctl daemon-reload
  systemctl enable "${SERVICE_NAME}" >/dev/null
}

# ==================== Nginx ====================
write_nginx_site() {
  [[ -r "${TLS_CERT_FILE}" ]] || die "TLS 证书不存在或不可读：${TLS_CERT_FILE}"
  [[ -r "${TLS_KEY_FILE}" ]] || die "TLS 私钥不存在或不可读：${TLS_KEY_FILE}"

  if ! openssl x509 -in "${TLS_CERT_FILE}" -noout -checkhost "${SERVER_NAME}" >/dev/null 2>&1; then
    die "证书 ${TLS_CERT_FILE} 不包含域名 ${SERVER_NAME}，请更换证书后重试"
  fi

  log "写入 Nginx 站点：${NGINX_SITE}"

  local old_config=""
  if [[ -f "${NGINX_SITE}" ]]; then
    old_config="$(mktemp /tmp/mkt-crm-nginx.XXXXXX)"
    cp "${NGINX_SITE}" "${old_config}"
  fi

  cat >"${NGINX_SITE}" <<EOF
server {
    listen 80;
    server_name ${SERVER_NAME};
    return 301 https://${SERVER_NAME}\$request_uri;
}

server {
    listen 443 ssl;
    server_name ${SERVER_NAME};

    ssl_certificate ${TLS_CERT_FILE};
    ssl_certificate_key ${TLS_KEY_FILE};
    ssl_protocols TLSv1.2 TLSv1.3;

    # 应用上传上限是 20 MB，Nginx 稍微放宽到 25 MB。
    client_max_body_size 25m;

    location / {
        proxy_pass http://127.0.0.1:${PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_connect_timeout 10s;
        proxy_read_timeout 120s;
    }
}
EOF

  if ! nginx -t; then
    if [[ -n "${old_config}" ]]; then
      cp "${old_config}" "${NGINX_SITE}"
    else
      rm -f "${NGINX_SITE}"
    fi
    [[ -z "${old_config}" ]] || rm -f "${old_config}"
    die "Nginx 配置检查失败，已恢复部署前配置"
  fi

  [[ -z "${old_config}" ]] || rm -f "${old_config}"
  systemctl enable --now nginx >/dev/null
  systemctl reload nginx
}

# ==================== 启动和检查 ====================
start_and_verify() {
  log "启动 ${SERVICE_NAME}"
  systemctl restart "${SERVICE_NAME}"

  local attempt
  for attempt in {1..15}; do
    if systemctl is-active --quiet "${SERVICE_NAME}" &&
       curl --fail --silent --show-error --connect-timeout 2 --max-time 5 "http://127.0.0.1:${PORT}/api/health" >/dev/null; then
      log "部署成功，健康检查通过"
      systemctl --no-pager --full status "${SERVICE_NAME}" | sed -n '1,12p'
      return 0
    fi
    sleep 1
  done

  journalctl -u "${SERVICE_NAME}" -n 80 --no-pager >&2
  die "服务启动失败，健康检查未通过"
}

show_status() {
  require_root
  systemctl --no-pager --full status "${SERVICE_NAME}" || true
  printf '\n本机 API 检查：\n'
  curl --fail --silent --show-error --connect-timeout 2 --max-time 5 "http://127.0.0.1:${PORT}/api/health" || true
  printf '\n'
}

show_logs() {
  require_root
  journalctl -u "${SERVICE_NAME}" -n 100 -f
}

deploy() {
  require_root
  check_app_dir
  install_missing_packages
  check_runtime
  ensure_user_and_dirs
  backup_database
  build_application
  write_systemd_service
  write_nginx_site
  start_and_verify

  cat <<EOF

============================================================
MKT-CRM 部署完成
项目目录：${APP_DIR}
内部端口：127.0.0.1:${PORT}
Nginx 域名：${SERVER_NAME}
Nginx 配置：${NGINX_SITE}
TLS 证书：${TLS_CERT_FILE}
数据库：${DB_FILE}
备份目录：${BACKUP_DIR}

常用命令：
  sudo bash ${APP_DIR}/scripts/deploy-ubuntu.sh status
  sudo bash ${APP_DIR}/scripts/deploy-ubuntu.sh logs
  sudo bash ${APP_DIR}/scripts/deploy-ubuntu.sh backup

注意：生产环境绝对不要设置 RESET_DB=1。
============================================================
EOF

  printf '%s\n' "访问地址：https://${SERVER_NAME}"
}

deploy_ci() {
  require_root
  local target
  read -r target
  [[ "$target" =~ ^[0-9a-f]{40}$ ]] || die "无效的流水线提交 SHA"
  cd /opt/mkt-crm
  [[ "$(git branch --show-current)" == main ]] || die "生产目录必须检出 main 分支"
  git fetch origin refs/heads/main:refs/remotes/origin/main
  if [[ "$(git rev-parse origin/main)" != "$target" ]]; then
    log "main 已有更新，跳过旧流水线 $target"
    return 0
  fi
  if ! git diff --quiet HEAD -- . ':(exclude)dist/**' || ! git diff --cached --quiet; then
    die "生产目录有未提交的改动，请先处理"
  fi
  if [[ "$(git rev-parse HEAD)" != "$target" ]]; then
    git merge-base --is-ancestor HEAD "$target" || die "生产分支无法快进到流水线提交"
    # Vite 会重写 Git 跟踪的构建产物。
    git restore --worktree -- dist/
    # 清理 dist 下残留的未跟踪文件（如手工放置的 login.html），否则快进合并会被阻塞
    git clean -fdq -- dist/
    git merge --ff-only "$target"
  fi
  exec /bin/bash /opt/mkt-crm/scripts/deploy-ubuntu.sh deploy
}

usage() {
  cat <<EOF
用法：sudo bash $0 {deploy|backup|status|logs}

  deploy  安装缺失依赖、备份数据库、构建并发布应用
  backup  立即备份 SQLite 数据库
  status  查看服务状态并检查 API
  logs    持续查看应用日志，按 Ctrl+C 退出

可选环境变量：
  SERVER_NAME=其他域名          临时覆盖 Nginx 域名，默认 mktcrm.mlamp.cn
  BACKUP_KEEP_DAYS=14           设置本机备份保留天数
  TLS_CERT_FILE=/path/cert.crt  临时覆盖 TLS 证书路径
  TLS_KEY_FILE=/path/cert.key   临时覆盖 TLS 私钥路径
EOF
}

case "${1:-deploy}" in
  deploy) deploy ;;
  deploy-ci) deploy_ci ;;
  backup) backup_database ;;
  status) show_status ;;
  logs) show_logs ;;
  -h|--help|help) usage ;;
  *) usage; exit 1 ;;
esac
