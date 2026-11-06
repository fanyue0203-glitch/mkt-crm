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

参见 [DEPLOY_UBUNTU.md](./DEPLOY_UBUNTU.md)，包含 Node.js、systemd、Nginx、HTTPS、访问控制、SQLite 备份恢复及版本升级流程。

如果代码已经位于 `/opt/mkt-crm`，可以使用运维脚本部署：

```bash
cd /opt/mkt-crm
sudo bash scripts/deploy-ubuntu.sh deploy
```

脚本默认域名为 `mktcrm.mlamp.cn`。
Nginx 配置会写入 `/etc/nginx/sites-enabled/mkt-crm.conf`，并使用服务器现有的 `/etc/nginx/tls/magnolia/mlamp.cn.crt` 和 `/etc/nginx/tls/magnolia/mlamp.cn.key`。脚本不会修改其他项目的 Nginx 配置。
脚本默认直接使用 `root` 构建和运行服务，不会创建额外的系统用户或用户组。

## 技术栈

- **前端**: Vanilla JS SPA + Chart.js
- **后端**: Node.js + Express
- **数据库**: SQLite (better-sqlite3)
- **文件上传**: multer + xlsx
