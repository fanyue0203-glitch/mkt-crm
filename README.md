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

## 生产数据库每日备份

生产库为 `/opt/mkt-crm/data/mkt-crm.db`。备份脚本生成完整数据库副本及营销线索 CSV，保存到 `/var/backups/mkt-crm`，成功后清理超过 30 天的备份。同一时间只执行一个备份任务。

生产服务器用 root 拉取代码后，安装定时任务，每天北京时间凌晨 02:00 执行。服务器在计划时间关机时，会在 timer 恢复后补跑一次。

```bash
cd /opt/mkt-crm
git pull --ff-only origin main
install -m 0644 scripts/systemd/mkt-crm-backup.service /etc/systemd/system/
install -m 0644 scripts/systemd/mkt-crm-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl start mkt-crm-backup.service
systemctl enable --now mkt-crm-backup.timer
systemctl list-timers mkt-crm-backup.timer
```

通过 `journalctl -u mkt-crm-backup.service -n 50 --no-pager` 查看备份结果。若之前已配置 `/etc/cron.d/mkt-crm-backup`，请停用该旧任务，以免重复执行。

## 技术栈

- **前端**: Vanilla JS SPA + Chart.js
- **后端**: Node.js + Express
- **数据库**: SQLite (better-sqlite3)
- **文件上传**: multer + xlsx
