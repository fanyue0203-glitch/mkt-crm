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

启用前，将 `main` 设为受保护分支，准备带有 `crm` 标签且可访问 npm 源和生产 SSH 端口的 Docker Runner，并在 GitLab 项目的 **Settings → CI/CD → Variables** 添加以下受保护变量。

| 变量 | 类型 | 值 |
| --- | --- | --- |
| `DEPLOY_HOST` | Variable | 生产服务器的 SSH 地址或 IP |
| `DEPLOY_PORT` | Variable | SSH 端口，可省略，默认 22 |
| `DEPLOY_SSH_KEY` | File | CI 专用 SSH 私钥，末尾保留换行。对应公钥需允许登录生产服务器的 root 账号 |
| `DEPLOY_KNOWN_HOSTS` | File | 已核验的生产 SSH 主机公钥记录，非 22 端口使用 `[主机]:端口` 格式 |

生产目录 `/opt/mkt-crm` 须已检出 `main`，且 root 可以非交互执行 `git fetch origin`。部署任务以快进方式更新至通过构建的提交，再调用现有部署脚本。更新前会还原 Git 跟踪的 `dist/` 构建产物，其他已跟踪文件有本地改动时会中止。

## 技术栈

- **前端**: Vanilla JS SPA + Chart.js
- **后端**: Node.js + Express
- **数据库**: SQLite (better-sqlite3)
- **文件上传**: multer + xlsx
