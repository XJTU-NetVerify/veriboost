# US Carrier · AS 65000 的 10 台设备单 RR 实验

从原始 uscarrier 的 174 份配置独立生成。中心 AS 选取 20 台版本中的 10 台，沿用其 Loopback0 地址。两个版本是独立的实验快照。请将本包完整解压到新目录，避免混用其他版本的域外邻居配置。

## 中心 AS

Columbia 在原图中到其他设备的平均最短跳数最低。选取两个经过 Columbia 的环，组成 10 台设备、11 条域内物理链路的连通子图。

- Columbia → Aiken → Augusta → Columbia
- Columbia → Chester → RockTTHill → Lancaster → Kershaw → Bethune → Florence → Sumter → Columbia

| 设备 | Loopback0 地址 | 角色 | eBGP 邻居 |
|---|---|---|---|
| Columbia | 10.255.0.1 | 唯一 RR，兼任边界 | NodeID85 |
| Aiken | 10.255.0.2 | 内部客户端 | — |
| Augusta | 10.255.0.3 | 边界客户端 | Hartwell、NodeID86 |
| Chester | 10.255.0.4 | 边界客户端 | Abbeville、PeerChester_4 |
| RockTTHill | 10.255.0.5 | 边界客户端 | Charlotte |
| Lancaster | 10.255.0.6 | 内部客户端 | — |
| Kershaw | 10.255.0.7 | 内部客户端 | — |
| Bethune | 10.255.0.8 | 内部客户端 | — |
| Florence | 10.255.0.9 | 边界客户端 | MyrtleTTBeach、TarTTHeel |
| Sumter | 10.255.0.10 | 边界客户端 | NodeID82 |

## 配置变化

- 原有 158 台骨干设备和 16 台外部 Peer 全部保留，仍为 205 条物理链路。10 台中心设备合并后全网共 165 个 AS。域外 9 台相邻设备仅更新 remote-as，其余 155 份配置与原始文件逐字节一致。
- OSPF 进程 1、Area 0 只覆盖中心 AS 的 11 条 /31 和 10 个被动 Loopback0 /32。BGP 与 OSPF 的 Router ID 均使用本机环回地址。OSPF 负责 iBGP 建邻与域内下一跳解析。
- 9 台客户端各自通过 Loopback0 与 Columbia 建立一对 iBGP 邻居。Columbia 对 9 台设备配置 route-reflector-client。客户端彼此不建 iBGP。双方均配置 next-hop-self。Columbia 还通过 eBGP 连接 NodeID85，为自身引入的外部路由设置下一跳，未配置 next-hop-self all。参见 [Cisco IOS BGP 命令参考](https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/iproute_bgp/command/irg-cr-book/bgp-m1.html)。
- 194 对 eBGP 中有 9 对跨越 AS 65000 边界，其余 185 对位于域外。190 条 BGP network 声明保留，不增加路由重分发。删除原域内 eBGP 会话及其专用策略，保留其余会话的 553 个策略绑定和所引用的策略内容。合并改变 AS_PATH 和选路条件，不能沿用原网络的可达性结论。

## 文件及检查

- `configs/` 包含全部 174 份 CFG。打开 `topology.html` 可离线浏览四个视图、搜索并下载单台配置。对应的 SVG 位于 `figures/`。
- `as-map.csv` 记录原始与新 AS、环回地址和角色。`links.csv` 记录 205 条物理链路和 9 对逻辑 iBGP 邻居。
- `topology.txt` 及 `reaches.txt` 为原始拓扑与查询输入，分别有 410 行和 30102 行。后者未重新计算。外部 Peer 名称中带有下划线，原始文件名和查询标识不含下划线，保持原样。
- 静态复核了接口、ASN、邻居的双端配对、RR 设置、OSPF 范围、network 声明和保留的 eBGP 策略。如需复核，可在解压目录下执行 `node check.cjs "原始数据集的configs目录" "./configs"`。
- 等开销拓扑下，到 RR 的最大最短距离为 4 跳。逐条移除任一域内链路，10 台设备仍连通，到 RR 的最大最短距离为 7 跳。Columbia 是唯一 RR，也是域内唯一割点，若整台失效，两个环的剩余设备会分属两个连通分量。
- 未运行真实会话、协议收敛测试、Minesweeper 或 Batfish。静态连通检查不能证明故障下的端到端可达性。

