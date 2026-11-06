# MKT-CRM Ubuntu 生产环境部署文档

本文适用于 Ubuntu 22.04/24.04 单机部署，推荐架构：

```text
浏览器 -> Nginx（80/443、HTTPS、访问控制）
       -> Node.js/Express（127.0.0.1:3000）
       -> React 静态文件（dist/）+ API（/api）
       -> SQLite（data/mkt-crm.db）
```

项目是单进程 SQLite 应用，适合内部工作台和中小并发场景。不要同时启动多个 Node.js 实例，也不要使用 PM2 cluster 模式，否则会增加 SQLite 写冲突风险。

## 1. 部署前准备

准备以下信息：

- 一台 Ubuntu 22.04 或 24.04 服务器，建议至少 2 核 CPU、2 GB 内存、20 GB 磁盘。
- 一个域名，例如 `crm.example.com`，并将 A 记录指向服务器公网 IP。
- 项目仓库读取权限。当前仓库地址是 `git@code.mlamp.cn:0010162/mkt-crm.git`。
- 服务器开放 22、80、443 端口；不要将应用的 3000 端口开放到公网。

> 安全提示：当前项目没有用户登录和 API 鉴权，任何能访问站点的人都可以查看、修改或删除 CRM 数据。生产环境至少应使用公司 VPN、Nginx Basic Auth 或 IP 白名单中的一种，不能直接裸露在公网。

本文约定：

```text
部署用户：mktcrm
项目目录：/opt/mkt-crm/app
数据目录：/opt/mkt-crm/app/data
服务端口：3000（只监听在 Nginx 后面）
域名：crm.example.com（请替换）
```

## 2. 安装系统依赖

以具有 sudo 权限的用户登录服务器：

```bash
sudo apt update
sudo apt install -y git curl ca-certificates build-essential python3 nginx sqlite3 ufw apache2-utils
```

安装 Node.js 22。下面使用 NodeSource；如果公司已有 Node.js 软件源，也可以使用公司源，但必须确认 `node -v` 为 `v22.x`：

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v
npm -v
```

`build-essential` 和 `python3` 用于在没有可用预编译包时编译 `better-sqlite3`。

## 3. 创建专用运行用户并拉取代码

```bash
sudo useradd --system --create-home --home-dir /opt/mkt-crm --shell /bin/bash mktcrm
sudo install -d -o mktcrm -g mktcrm /opt/mkt-crm/app
```

先为 `mktcrm` 用户配置仓库 Deploy Key，并在代码托管平台授予该 Key 仓库只读权限。完成后拉取代码：

```bash
sudo -u mktcrm git clone git@code.mlamp.cn:0010162/mkt-crm.git /opt/mkt-crm/app
cd /opt/mkt-crm/app
```

如果服务器不能访问 Git 仓库，也可以在本地打包后通过 `scp` 上传；应排除 `node_modules` 和本地 `data`，然后在服务器解压到 `/opt/mkt-crm/app`。

## 4. 安装依赖并构建前端

```bash
cd /opt/mkt-crm/app
sudo -u mktcrm npm ci
sudo -u mktcrm npm run build
sudo -u mktcrm npm prune --omit=dev
sudo -u mktcrm mkdir -p data uploads
```

检查构建产物：

```bash
test -f /opt/mkt-crm/app/dist/index.html && echo "build ok"
```

### npm 源异常处理

当前 `package-lock.json` 中部分下载地址是 `https://npm.mlamp.cn`。如果服务器能访问该地址，直接使用 `npm ci` 即可。如果出现 DNS、超时或 403 错误，推荐在开发机上将 lock 文件重新生成到公司可访问的 npm 源，测试后提交仓库，再重新部署。

临时排障时，也可以在服务器的发布目录中重新生成 lock 文件，但不要未经测试就把它提交回仓库：

```bash
cd /opt/mkt-crm/app
sudo -u mktcrm cp package-lock.json package-lock.json.orig
sudo -u mktcrm rm package-lock.json
sudo -u mktcrm npm install --registry=https://registry.npmjs.org
sudo -u mktcrm npm run build
sudo -u mktcrm npm prune --omit=dev
```

中国大陆网络也可将 registry 替换为公司镜像或 `https://registry.npmmirror.com`。

## 5. 初始化或迁移 SQLite 数据

### 方案 A：首次部署，使用项目内置数据

无需手动建库。第一次启动时，程序会创建：

```text
/opt/mkt-crm/app/data/mkt-crm.db
```

空库会自动写入 `db.js` 中的内置种子数据，因此首次启动得到的不是完全空白的 CRM。

### 方案 B：迁移已有生产数据

应迁移 SQLite 数据库，而不是依靠 Git。先在旧环境生成一致性备份：

```bash
sqlite3 /旧路径/data/mkt-crm.db ".backup '/tmp/mkt-crm.db'"
scp /tmp/mkt-crm.db YOUR_USER@YOUR_SERVER:/tmp/mkt-crm.db
```

然后在新服务器首次启动前执行：

```bash
sudo install -o mktcrm -g mktcrm -m 0640 /tmp/mkt-crm.db /opt/mkt-crm/app/data/mkt-crm.db
```

重要事项：

- 不要在生产环境设置 `RESET_DB=1`。该变量会在启动时直接删除数据库并重新初始化。
- `data/` 已被 Git 忽略，`git pull` 不会更新或备份数据库。
- 应保证磁盘有足够空间，并监控 `/opt/mkt-crm/app/data`。

## 6. 配置 systemd 服务

创建 `/etc/systemd/system/mkt-crm.service`：

```ini
[Unit]
Description=MKT-CRM Node.js Service
After=network.target

[Service]
Type=simple
User=mktcrm
Group=mktcrm
WorkingDirectory=/opt/mkt-crm/app
Environment=NODE_ENV=production
Environment=PORT=3000
ExecStart=/usr/bin/node /opt/mkt-crm/app/server.js
Restart=on-failure
RestartSec=5
TimeoutStopSec=30
KillSignal=SIGTERM
UMask=0027

# 基础安全加固
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true
ReadWritePaths=/opt/mkt-crm/app/data /opt/mkt-crm/app/uploads

[Install]
WantedBy=multi-user.target
```

加载并启动服务：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now mkt-crm
sudo systemctl status mkt-crm --no-pager
```

验证 Node.js 服务：

```bash
curl -f http://127.0.0.1:3000/api/stats
```

查看日志：

```bash
sudo journalctl -u mkt-crm -n 100 --no-pager
sudo journalctl -u mkt-crm -f
```

## 7. 配置 Nginx 反向代理

创建 `/etc/nginx/sites-available/mkt-crm`，将域名替换为实际域名：

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name crm.example.com;

    client_max_body_size 25m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 10s;
        proxy_read_timeout 120s;
    }
}
```

启用站点并检查配置：

```bash
sudo ln -s /etc/nginx/sites-available/mkt-crm /etc/nginx/sites-enabled/mkt-crm
sudo nginx -t
sudo systemctl reload nginx
```

如果 `/etc/nginx/sites-enabled/default` 占用了默认站点，可以在确认不再需要后删除它的软链接，再 reload Nginx。

## 8. 配置访问控制

以下方案至少选择一种。

### 方案 A：Nginx Basic Auth（简单、适合少量内部用户）

创建账号；命令会交互式要求输入密码：

```bash
sudo htpasswd -c /etc/nginx/.htpasswd crmadmin
sudo chown root:www-data /etc/nginx/.htpasswd
sudo chmod 0640 /etc/nginx/.htpasswd
```

在上面的 `location /` 中加入：

```nginx
auth_basic "MKT-CRM";
auth_basic_user_file /etc/nginx/.htpasswd;
```

然后执行：

```bash
sudo nginx -t
sudo systemctl reload nginx
```

Basic Auth 必须和 HTTPS 一起使用，否则密码可能被明文截获。

### 方案 B：只允许公司出口 IP

在 `location /` 中加入：

```nginx
allow 203.0.113.10;
allow 203.0.113.0/24;
deny all;
```

将示例网段替换为公司的真实出口 IP。也可以只允许 VPN 网段。

## 9. 配置 HTTPS

域名解析生效且 80 端口可访问后：

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d crm.example.com
sudo certbot renew --dry-run
```

Certbot 会修改 Nginx 配置并配置 HTTP 到 HTTPS 跳转。完成后访问：

```text
https://crm.example.com
```

## 10. 配置防火墙

确认 SSH 规则后再启用 UFW，避免把自己锁在服务器外：

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

不要添加 3000 端口规则。程序虽然监听 `0.0.0.0:3000`，但应由云安全组和 UFW 同时阻止公网访问。

## 11. 自动备份

创建备份目录：

```bash
sudo install -d -o root -g root -m 0700 /var/backups/mkt-crm
```

创建 `/usr/local/sbin/backup-mkt-crm`：

```bash
#!/usr/bin/env bash
set -euo pipefail

backup_dir=/var/backups/mkt-crm
db_file=/opt/mkt-crm/app/data/mkt-crm.db
timestamp=$(date +%Y%m%d-%H%M%S)

test -f "$db_file"
sqlite3 "$db_file" ".backup '$backup_dir/mkt-crm-$timestamp.db'"
gzip "$backup_dir/mkt-crm-$timestamp.db"
find "$backup_dir" -type f -name 'mkt-crm-*.db.gz' -mtime +14 -delete
```

授权并测试：

```bash
sudo chmod 0750 /usr/local/sbin/backup-mkt-crm
sudo /usr/local/sbin/backup-mkt-crm
sudo ls -lh /var/backups/mkt-crm
```

添加 root 定时任务，每天凌晨 02:30 备份：

```bash
sudo crontab -e
```

加入：

```cron
30 2 * * * /usr/local/sbin/backup-mkt-crm >> /var/log/mkt-crm-backup.log 2>&1
```

建议再将备份同步到另一台服务器或对象存储。只保存在同一块磁盘上的备份无法应对磁盘损坏。

### 恢复备份

```bash
sudo systemctl stop mkt-crm
sudo cp /opt/mkt-crm/app/data/mkt-crm.db /opt/mkt-crm/app/data/mkt-crm.db.before-restore
sudo gunzip -c /var/backups/mkt-crm/mkt-crm-YYYYMMDD-HHMMSS.db.gz | sudo tee /opt/mkt-crm/app/data/mkt-crm.db >/dev/null
sudo rm -f /opt/mkt-crm/app/data/mkt-crm.db-wal /opt/mkt-crm/app/data/mkt-crm.db-shm
sudo chown mktcrm:mktcrm /opt/mkt-crm/app/data/mkt-crm.db
sudo chmod 0640 /opt/mkt-crm/app/data/mkt-crm.db
sudo systemctl start mkt-crm
curl -f http://127.0.0.1:3000/api/stats
```

## 12. 日常发布升级

每次发布遵循“先备份、再拉代码、构建、重启、验证”：

```bash
sudo /usr/local/sbin/backup-mkt-crm
cd /opt/mkt-crm/app
sudo -u mktcrm git pull --ff-only origin main
sudo -u mktcrm npm ci
sudo -u mktcrm npm run build
sudo -u mktcrm npm prune --omit=dev
sudo systemctl restart mkt-crm
sudo systemctl status mkt-crm --no-pager
curl -f http://127.0.0.1:3000/api/stats
```

再从浏览器检查首页、客户列表、活动列表和一条写入操作。数据库结构升级由 `db.js` 在启动时执行；发布前仍然必须备份。

## 13. 常见故障

### 页面显示 502 Bad Gateway

```bash
sudo systemctl status mkt-crm --no-pager
sudo journalctl -u mkt-crm -n 100 --no-pager
curl -v http://127.0.0.1:3000/api/stats
```

通常是 Node.js 服务未启动、依赖安装失败或数据库目录无写权限。

### `better-sqlite3` 安装失败

确认 Node.js 版本与编译工具：

```bash
node -v
sudo apt install -y build-essential python3
cd /opt/mkt-crm/app
sudo -u mktcrm npm rebuild better-sqlite3
```

### `SQLITE_CANTOPEN` 或 `readonly database`

```bash
sudo mkdir -p /opt/mkt-crm/app/data
sudo chown -R mktcrm:mktcrm /opt/mkt-crm/app/data /opt/mkt-crm/app/uploads
sudo systemctl restart mkt-crm
```

SQLite WAL 模式除了数据库文件本身，还需要在 `data/` 目录创建 `-wal` 和 `-shm` 文件，因此目录必须可写。

### 上传 Excel 时返回 413

确认 Nginx 配置中存在：

```nginx
client_max_body_size 25m;
```

项目自身的上传上限是 20 MB。修改 Nginx 后执行 `sudo nginx -t && sudo systemctl reload nginx`。

### 浏览器刷新子页面后 404

前端路由回退由 Express 处理。确认 Nginx 是把所有请求反向代理到 Node.js，而不是直接把 `dist/` 当作 Nginx 静态目录。

## 14. 上线验收清单

- `systemctl status mkt-crm` 显示 `active (running)`。
- `curl http://127.0.0.1:3000/api/stats` 返回 JSON。
- 域名只能通过 HTTPS 访问，HTTP 会跳转到 HTTPS。
- 未登录 Basic Auth、未连接 VPN或不在 IP 白名单时无法访问。
- 云安全组和 UFW 只开放 22、80、443，没有开放 3000。
- 页面首页、客户、活动、线索漏斗均能加载。
- 新增或编辑一条测试记录后，重启服务数据仍存在。
- Excel/CSV 导入不超过 20 MB，可以正常完成。
- 手动备份成功，并至少做过一次恢复演练。
- 生产服务中不存在 `RESET_DB=1`。
