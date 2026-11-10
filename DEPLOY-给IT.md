# MKT-CRM 部署说明（给 IT）

## 一、包内容
本包为 MKT-CRM 最新**全量代码**（含应用层登录页 + 接口鉴权）。
- 代码：server.js / src / dist / public（已构建好的前端，无需再 npm run build）
- 数据库：**未包含**，请沿用现有 mkt-crm.db（见下方"数据"一节）

## 二、部署步骤
1. 备份现有数据库：`cp mkt-crm.db mkt-crm.db.bak-$(date +%Y%m%d-%H%M)`
2. 用本包覆盖代码目录（**不要覆盖 mkt-crm.db**）
3. 安装依赖：`npm install --omit=dev`（needs better-sqlite3 编译）
4. 在 systemd 服务的 [Service] 段加入 3 个环境变量（值见单独私发）
   - MKT_AUTH_PASS_HASH=<scrypt 哈希，格式 salt:hash>
   - MKT_SESSION_SECRET=<32 字节随机串>
   - MKT_COOKIE_SECURE=1   ← 仅当站点为 HTTPS 时设置
5. `systemctl daemon-reload && systemctl restart mkt-crm`

## 三、验收（三条全过才算成功）
```
curl -s -o /dev/null -w "%{http_code}\n" https://mktcrm.mlamp.cn/api/leads   # 期望 401
curl -s -o /dev/null -w "%{http_code}\n" https://mktcrm.mlamp.cn/login      # 期望 200
```
浏览器打开 https://mktcrm.mlamp.cn → 跳登录页 → 输入口令能进

## 四、注意事项
- **不要动数据库文件**，数据是唯一不可再生的。
- 域名解析保持在现有服务器即可，无需迁移。
- 若站点仍是 HTTP，先不要设 MKT_COOKIE_SECURE。
- 登录为单口令制（无用户名），会话 7 天；同 IP 1 分钟错 5 次锁定。
- 机器人/脚本走 X-API-Key，不受登录影响，无需额外配置。
- dist/echarts.min.js 若缺失，服务会自动从 node_modules 恢复，无需干预。

## 五、回滚
代码目录恢复到备份即可，数据库不受影响。
