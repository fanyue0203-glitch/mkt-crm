# MKT-CRM 市场部 AI-Native 工作台

明略科技品牌与市场部内部工作台，覆盖 Event 活动、辉哥演讲获客、Octo 大客户、SDR 漏斗四大业务板块。

## 一键部署到 Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/fanyue0203-glitch/mkt-crm)

## 本地开发

```bash
npm install
npm start
# 访问 http://localhost:3000
```

## Ubuntu 生产部署

参见 [DEPLOY_UBUNTU.md](./DEPLOY_UBUNTU.md)，包含 Node.js、systemd、Nginx、HTTPS、SQLite 备份恢复及版本升级流程。

如果代码已经位于 `/opt/mkt-crm`，可以使用运维脚本部署：

```bash
cd /opt/mkt-crm
sudo bash scripts/deploy-ubuntu.sh deploy
```

脚本默认域名为 `mktcrm.mlamp.cn`。
Nginx 配置会写入 `/etc/nginx/sites-enabled/mkt-crm.conf`，并使用服务器现有的 `/etc/nginx/tls/magnolia/mlamp.cn.crt` 和 `/etc/nginx/tls/magnolia/mlamp.cn.key`。脚本不会修改其他项目的 Nginx 配置。
脚本默认直接使用 `root` 构建和运行服务，不会创建额外的系统用户或用户组。

### GitLab CI/CD

合并请求和分支提交会自动执行前端构建。合并到 `main` 或直接推送到 `main` 时，构建通过后自动部署到生产。生产任务串行执行，过期流水线发现远程 `main` 已更新时会跳过部署。

生产部署使用同机、带 `crm` 标签的 Shell Runner，并要求 `main` 为受保护分支。Shell Runner 使用宿主机的 Node.js 和 npm。生产部署在本机执行，无需配置用于连接生产机的 `DEPLOY_*` SSH 变量。

首次切换时，用 root 在 `/opt/mkt-crm` 执行一次 `git pull --ff-only origin main`，让现有部署脚本获得 `deploy-ci` 入口。该目录须检出 `main`，且 root 可以非交互执行 `git fetch origin`。

如果 Shell Runner 的任务以 `gitlab-runner` 用户运行，通过 `visudo` 为实际任务用户授权以下固定命令，并确保该用户对生产脚本和仓库无写权限。

```sudoers
gitlab-runner ALL=(root) NOPASSWD: /bin/bash /opt/mkt-crm/scripts/deploy-ubuntu.sh deploy-ci
```

后续由 `deploy-ci` 快进更新至通过构建的提交，再运行现有部署流程。更新前会还原 Git 跟踪的 `dist/` 构建产物，其他已跟踪文件有本地改动时会中止。手工运行 `deploy` 仍使用生产目录当前检出的版本。

## 技术栈

- **前端**: Vanilla JS SPA + Chart.js
- **后端**: Node.js + Express
- **数据库**: SQLite (better-sqlite3)
- **文件上传**: multer + xlsx
