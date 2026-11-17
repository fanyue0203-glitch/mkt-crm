# 登录守卫补丁 · 2026-11-17

## 背景
线上 mktcrm.mlamp.cn 打开后不跳登录页。根因：11/10 的登录改动只加在 `server.js`（API 层守卫 + `public/login.html`），
`src/App.jsx` 里没有任何会话检查，所以前端构建产物里没有守卫逻辑，访问根路径永远不会跳登录页。

现状（安全侧没问题）：`/api/leads` 等接口无凭证一律 401，数据没有裸奔；缺的是登录入口。

## 本次改动（只有 2 处）
| 文件 | 改动 |
|---|---|
| `src/App.jsx` | 新增 `AuthGate` 组件，包住整个应用 layout。进站先请求 `/api/session`，`authenticated=false` 则 `window.location.replace('/login')`；验证中/未跳转期间显示占位文案。共 +26 行（含 `useState` 引入） |
| `dist/` | 由上述源码 `vite build` 重新构建。新入口 bundle：`assets/index-CSp2Gu2L.js`，`dist/index.html` 已指向它；`dist/login.html` 随构建产物一并纳入（服务端 `/login` 读的是 `public/login.html`，此份为静态兜底） |

未改动：`server.js`、`.gitlab-ci.yml`、`scripts/deploy-ubuntu.sh`、`db.js`、`data/`。
包内不含数据库、不含 `node_modules`。

## 验证方式
```bash
grep -c 'api/session' dist/assets/index-CSp2Gu2L.js   # 应为 1
grep -o 'location.replace("/login")' dist/assets/index-CSp2Gu2L.js   # 应有 1 处
```
