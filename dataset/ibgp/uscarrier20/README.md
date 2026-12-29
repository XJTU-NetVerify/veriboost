# US Carrier · 中心 AS 65000 单 RR 实验

本版本基于原始 uscarrier 的 174 份 Cisco IOS 风格配置生成。用完整的 `configs/` 目录替换实验副本中的同名目录，保留原始数据集供对比。只替换中心 20 台会使外部邻居的 remote-as 与新 ASN 不匹配。

## 文件

| 路径 | 内容 |
|---|---|
| `configs/` | 174 份完整配置，含 158 台骨干设备和 16 台外部 Peer |
| `topology.txt` | 原物理拓扑，205 条链路按方向记录为 410 行 |
| `reaches.txt` | 原数据集的 30102 行查询输入，未重新计算。不能用作新配置的可达性或容错结论 |
| `as-map.csv` | 新旧 ASN、设备角色、环回、域内链路数、邻居数及原有 network 声明 |
| `links.csv` | 205 条物理链路和 19 对逻辑 iBGP 会话的双端接口及地址 |
| `topology.html` | 独立离线拓扑图，包含更新后的设备配置，支持筛选、搜索和下载单台 CFG |
| `figures/` | 全网、OSPF、iBGP 和边界 eBGP 的 SVG 矢量图 |
| `check.cjs` | 可选的 Node.js 静态比对程序，无需第三方依赖 |

原始数据中 16 台 Peer 的 hostname 带下划线，文件名与拓扑、查询标识省略下划线。此处保持原样。以 as-map.csv 中的 hostname 和 config 两列对应。未沿用原始实验的结果摘要。

## 如何选择中心设备

把 /31 互联视为无向边。在 174 台设备中，Columbia 到其他设备的平均最短跳数最小。围绕 Columbia 选取连续的多条环形路径，组成 20 台设备的连通子图，避免域内存在单条链路失效即可割裂网络的情况。Columbia 的 5 个邻居都在中心 AS 内，因此它只负责域内 BGP，不直接与其他 AS 建邻。

| 角色 | 设备 |
|---|---|
| 唯一 RR | Columbia |
| 10 台边界客户端 | Augusta、Chester、Florence、MyrtleTTBeach、NodeID82、NodeID85、NodeID86、RockTTHill、Savannah、Yemassee |
| 9 台内部客户端 | Aiken、Bethune、CharlestonID102、Georgetown、Kershaw、Lancaster、MonksTTCorner、Sumter、Walterboro |

## 协议配置

- 新增 AS 65000，原有 20 个单设备 AS 合并为一个，其他 154 台保留各自的 ASN。全网合计 155 个 AS。
- 将 24 条域内直连 eBGP 链路改为 OSPF 进程 1、Area 0。OSPF 只覆盖这 24 条原有 /31 互联和新增的 20 个 Loopback0 /32。Loopback0 为被动接口，地址为 10.255.0.1 至 10.255.0.20。BGP 和 OSPF 的 Router ID 都取各自环回地址。
- RR Columbia 使用 10.255.0.1。每台客户端只与 Columbia 建立 iBGP。双方配置 update-source Loopback0，RR 指定 route-reflector-client，客户端对 RR 使用 next-hop-self。反射时 RR 保留客户端通告的下一跳。域内通过 OSPF 到达该下一跳。客户端之间没有直接的 iBGP 会话。
- 全网保留 181 对 eBGP，其中 15 对连接 AS 65000 和外部设备，另有 166 对完全位于域外。相邻的 15 台域外设备只更新 remote-as，另 139 份配置文件逐字节保留。
- 190 条原有 BGP network 声明全部保留。主机网段仍由对应原设备发布。不新增任何方向的路由重分发。仅绑定在原域内 eBGP 邻居上的策略随该会话删除。原来仍然适用的 eBGP 邻居选项、路由策略及引用的前缀列表均已保留。
- AS 合并会改变 AS_PATH、选路及策略生效位置。原有外部前缀的最优路径、可达性和故障容忍度需要重新验证。

## 已检查的范围

对 174 份文件比对了接口地址、邻居配对及 remote-as、RR 与客户端角色、BGP network 声明、507 个保留的 eBGP route-map 绑定及其配置、OSPF 覆盖范围和域内连通性。

按域内链路等开销计算，客户端到 Columbia 最多 4 跳。分别删除任意一条域内物理链路的 24 种情况下，20 台设备仍然相互连通，到 RR 的最大最短距离为 7 跳。该检查仅说明底层拓扑存在路径。单台 RR 故障后没有备用反射器。未启动实际设备，也未执行 Minesweeper、Batfish 或数据平面端到端测试。

需要重做静态比对时，可以在解压目录下执行下列命令，将第一个参数换成原始 configs 的绝对路径。

```text
node check.cjs "原始数据集的configs目录" "./configs"
```

