# 1-C Prisma 跨大版本升级（剧本）

> **受众**：开发者 / 工程师
> **场景类型**：剧本（读 migration guide + 批量修 breaking change）
> **预计时长**：10-15 分钟

## 场景背景

项目当前使用 Prisma 5.22.0。官方已发布 Prisma 6.0 大版本，带来新的查询引擎、
更严格的类型推断、以及若干 breaking change。技术负责人要求升级到 6.x。

升级涉及：
1. `package.json` 依赖版本修改（`prisma` + `@prisma/client`）
2. `schema.prisma` 语法变更（部分生成器配置项改名）
3. 代码层 breaking change（`$transaction` 签名变化、`include` 类型推断收紧）
4. 生成的 client 重新构建

## 预埋点说明

本剧本基于 `main` 分支，**不需要单独建分支**——它是"假设现在要升级"的现场演示。
当前 `package.json` 锁定 `^5.22.0`，`schema.prisma` 使用 v5 语法。

## 演示指令

```
把项目的 Prisma 从 5.22 升级到 6.x 最新版。
先读官方 migration guide，列出所有 breaking change，
然后逐项修改：依赖、schema、代码。
改完跑 typecheck 确认没有类型错误。
```

## 预期执行过程

### 1. CodeM 联网读取 Prisma 6 migration guide

CodeM 用 `web_search` / `web_fetch` 获取 `https://www.prisma.io/docs/orm/more/upgrade-guides/prisma-6`
或 GitHub release notes，提取 breaking change 清单：

- `previewFeatures` 中 `fullTextSearch` 等已转正
- `relationMode = "prisma"` 语法调整
- `@prisma/client` 的 `$extends` 行为微调
- TypeScript 类型推断收紧：`select` + `include` 组合返回类型更精确
- Node.js 最低版本提升至 18.x（项目当前 22，满足）
- `prisma db push` / `prisma migrate` CLI 参数变更

### 2. 修改依赖

```diff
# packages/server/package.json
- "@prisma/client": "^5.22.0",
+ "@prisma/client": "^6.0.0",
  ...
- "prisma": "^5.22.0",
+ "prisma": "^6.0.0",
```

### 3. 检查 schema.prisma

CodeM 读取当前 schema，检查是否有 v6 不兼容的写法（本项目 schema 是干净的 v5 语法，
基本兼容）。如有 `previewFeatures`，逐项核对是否已转正。

### 4. 检查代码 breaking change

CodeM grep `$transaction` / `include` / `select` 用法：

- `gacha.service.ts` 的 `$transaction` 用法——v6 签名兼容，无需改
- `admin.routes.ts` 的 `aggregate` / `groupBy`——v6 类型收紧，但当前写法合法
- `ranking.service.ts`（legacy 分支才有）的 `findMany` + 手动聚合——可改用 v6 新增的聚合 API

### 5. 重新生成 client + typecheck

```bash
pnpm --filter @codem/server exec prisma generate
pnpm --filter @codem/server exec tsc --noEmit
```

### 6. 跑测试确认

```bash
pnpm --filter @codem/server test
```

## 预期输出

- `package.json` 版本号更新
- `schema.prisma` 无需改动（或极少量）
- 代码层 0-3 处微调
- `tsc --noEmit` 通过
- 测试通过

## 讲解话术

> "跨大版本升级最怕什么？怕漏 breaking change。人工读 migration guide 容易漏，
> 而且读完还得对着代码一条条找。CodeM 的优势是：
> 第一，它**联网读了官方 guide**，不是凭记忆猜；
> 第二，它**grep 了整个代码库**，把 guide 里的每条 breaking change 对应到具体文件；
> 第三，改完**直接跑 typecheck 和测试**验证，不是改完就甩手。
>
> 整个过程：读 guide → 列清单 → 对代码 → 改 → 验证，一条链下来。"

## 录屏建议

1. 先展示当前 Prisma 版本（`pnpm list prisma`）
2. 给出指令，展示 CodeM 联网搜 migration guide 的过程
3. 展示 breaking change 清单与代码对照
4. 改完跑 `tsc --noEmit` + `vitest`
5. 展示升级后的版本号
