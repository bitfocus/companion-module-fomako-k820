# companion-module-fomako-k820

Bitfocus Companion connection module for **FoMaKo K820 series PTZ cameras (7 models)**.
独立工程，可单独 `git init` / 编译 / 打包 / 提交到 Bitfocus 模块库。

> 同工作区另一个模块：`../companion-module-fomako-k30ns`（K30NS 系列 23 款）。
> 共享文档见 `../docs/`。

## 关键事实（真机实测 2026-11-20，K820 / VX752A / G50.MG @ 192.168.3.184）

- TCP 5678 与 UDP 52381 **都通**；默认 TCP 5678，可切换。
- AI 跟踪走 **HTTP CGI（B 通道）**：`POST /cgi-bin/param.cgi?postfulltrack&common.track=1|0`，**免认证**，GET 返回 404。
- 状态查询：`GET /cgi-bin/param.cgi?getfulltrack` → `common.track="0|1"`。
- ★ Gen-3 参数名全部来自抓包并已「写回原值」无损验证：真实灵敏度参数是
  **`tracking.sensitivity_thresh_level`**（早期骨架里的 `track_sensitivity` 是占位猜测，已废弃）。
- 详见 `../docs/真机实测报告-2026-11-20.md`。

## 目录结构

```
companion/
  manifest.json        模块身份
  HELP.md              ★ 105 个动作的完整清单 + Gen-3 参数表 + 排障
src/
  main.ts / instance.ts / config.ts / models.ts
  visca/  commands.ts（复用 PTZ 插件成品） / bytes.ts / client.ts
  http/   cgi.ts（跟踪开关 / 状态 / Gen-3 参数 / 自定义请求）
  actions/  helpers / actionid / pan-tilt / lens / presets / exposure /
            white-balance / image / tracking / system / custom
  feedbacks.ts / variables.ts / presets.ts / upgrades.ts
docs/（在工作区父目录 ../docs/）
LICENSE (MIT)
```

## 本地开发

```bash
cd "D:\workbuddy\FoMaKo Companion 模块\companion-module-fomako-k820"
npm install
npm run check-types
npm run build
npm run dev
npm run package
```

已验证（2026-11-20）：`check-types` 通过、`build` 通过、运行时动作数 **105**（与 HELP.md 一致）。

### ⚠️ Windows 打包坑

`@companion-module/tools` 内部会调 `npx webpack`；本机 PowerShell 执行策略可能**静默**拦掉它，
产出约 8 KB **不含编译代码**的废包。打包前在 PowerShell 里放行：

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
npm run package
```

打包后**必须**确认产物含 `pkg/main.js`：

```bash
tar -tzf fomako-k820-1.0.0.tgz | grep pkg/main.js
```

## 7 款机型的基线说明

用户 2026-11-20 决定：**B 类不再测试，7 款全部按本机 K820 的参数定稿**。
即端口 / 协议 / CGI 通道 / Gen-3 参数表统一沿用本机实测结果，不再逐款抽检，
也不再补抓 Gen-3 取值域与 `common.track_mode` 其它合法值。
Gen-3 动作对值原样透传、不钳制，个别机型固件有差异时用 `customCgi` 自救。
详见 `../docs/真机实测报告-2026-11-20.md` 第 9 节。

## 上架前待办（2026-11-23 已定稿）

- 仓库申请已提交：`companion-module-fomako-k820`（Bitfocus Developer Portal #149，Pending）。
- `repository` / `bugs` 已指向 `github.com/bitfocus/companion-module-fomako-k820`；维护者邮箱 `ivan@fomako.net`。
- 模块 id `fomako-k820` / 显示名 `FoMaKo: K820 Series PTZ Camera (7 models)` 已定稿（显示名后续可改，不影响仓库名）。
- **发布**：tag `v1.0.0` 已推送；在 Bitfocus Developer Portal → **Submit Version** 提交版本审核。
- 机型清单（7 款）拼写复核 —— 纯资料核对，不连相机。
