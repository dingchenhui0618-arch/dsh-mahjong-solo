# Security

## 这是什么

`dsh-mahjong-solo` 是本地运行的 DeepSeek Harness 插件：host 半区在 harness 进程内提供
一个 `/dsh-mahjong-solo` HTTP 前缀（对局状态与牌谱读写），client 半区是侧栏面板。
没有登录、没有联机、没有第三方服务。

## 它不做什么

- **不访问网络**：引擎、AI、统计全部本地计算，不发任何出站请求。
- **不读会话内容**：插件不注册工具、不读对话、不碰 `sessions/`。
- **不碰凭据**：不读 `~/.dsh/.credentials.yaml`、不读环境变量里的密钥。
- **不执行外部命令**：没有 `child_process` 调用，构建期也没有安装脚本。

## 数据落在哪

只在 `<DSH_HOME>/mahjong-solo/` 下写两类文件：

- `records/<seed>-<时间>.json`：牌谱（含种子、动作、事件、统计），最多保留 60 份，自动淘汰旧的。
- `stats.json`：跨局累计统计。

`DSH_HOME` 默认 `~/.dsh`，可用插件配置 `dshHome` 覆盖；测试里覆盖到临时目录，不碰真实目录。

## 本地 HTTP 面

`/dsh-mahjong-solo` 与 harness 的其它本地路由同域，继承 harness 自己的访问控制。
唯一的写操作是 `POST /new`、`/action`、`/autoplay`、`/replay`；牌谱读取的 `name`
参数只接受 `<seed>-<日期>-<时间>.json` 形式，防止路径穿越。

## 报告问题

发现安全问题请开 issue（不要贴真实凭据或私有牌谱）。
