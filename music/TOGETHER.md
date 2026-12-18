# 一起听：架构、来源与边界

## 使用
打开 https://xiaoyamao.github.io/music/ 的「一起听」。默认「双人一起听」，两人都有播放、暂停、定位、下一首、队列、电台和模式操作权；最多两人，第三个连接被拒绝，不会自动变为多人房。「多人房」最多20人，仅房主控制，即使当前只有两人也不改变权限。音量始终本地设置。分享按钮只分享加入权限，不包含房主权限。双人任一方可确认结束房间；多人仅房主可结束。退出或房间结束恢复进入前的本地队列且暂停。

受浏览器自动播放限制，接收方须点击「点击加入并开始收听」；若浏览器再次阻止声音，同一按钮可重试。房主身份及服务器分配的重连身份只保存在本标签页 sessionStorage。私下分享邀请；链接持有者可能抢占尚未使用的第二席。双人席位领取后绑定重连身份，不允许后来的邀请链接直接挤走已加入者。没有账号、聊天、踢人或自动房主转让。

## 成熟产品/实现研究，不混淆来源
- Spotify Jam 官方帮助：https://support.spotify.com/us/article/jam/ 。参考房间、邀请、共享队列及主持权限的产品交互。该文**没有公开时钟/延迟算法**，不能声称实现了 Spotify 的内部同步算法。双人平权是本站用户要求，而不是照搬 Spotify 权限。
- 实际检查 Syncplay 源码提交 `49e2a1bf36e5be1fc397c5bea14bed350609a9ed`：`syncplay/protocols.py` 的 `PingService.receiveMessage/getLastForwardDelay` 使用 RTT 平滑与前向延迟估计；`State` 消息携带 position/paused/doSeek 和忽略在途状态计数；`syncplay/client.py` 的 `_changePlayerStateAccordingToGlobalState`、`_slowDownToCoverTimeDifference`、`_rewindPlayerDueToTimeDifference` 区分初始化/显式 seek/小漂移变速/大漂移 seek，变速恢复阈值与追赶等待防止反复跳转。源码地址：https://github.com/Syncplay/syncplay/tree/49e2a1bf36e5be1fc397c5bea14bed350609a9ed 。协议介绍 https://syncplay.pl/about/protocol/ 。实际当前 LICENSE 为 **Apache-2.0**，并非根据印象猜成 GPL。
- 本站一起听控制平面及浏览器适配器为本地独立编写，参考上述公开机制，没有复制 Syncplay 实现、引入 Twisted 或声称兼容 Syncplay 线协议。原 APlayer 1.10.1 的 MIT 许可证和原生 List/player 保留；不新增自己的随机/下一首遍历算法、不增加第二个音频元素。

## 控制平面
独立 HTTPS/WSS `https://154.40.58.98:8452`，不经过直播视频通道，不接收/转发音频，不改动 Go 或直播服务。音频仍由各浏览器直接向原来的媒体端点按需 Range 加载，歌曲只能使用现有948条曲库的 ID，不能提交任意 URL。

`POST /rooms` 接收 `{roomType:"pair"|"group",state:{trackId,queueIDs,mode,paused,positionAtAnchor}}`，返回随机 roomId、独立256位 hostCap 和 joinCap。邀请使用 `/music/#room=...&join=...`，脚本立即从地址栏清除片段；不使用查询字符串携带权限。`/ws` 首条消息必须在5秒内发送 `{type:"auth",roomId,cap,memberId:""}`；服务端返回 role 以及独立 memberId，随后发送权威 state。精确 Origin 为 `https://xiaoyamao.github.io`，拒绝其他来源、不信任转发 IP 头，不记录访问日志或权限值。

权威状态：`roomId,roomType,epoch,revision,trackId,queueIDs,mode,paused,positionAtAnchor,anchorServerMonoMs,executeAtServerMs`。所有位置单位秒，时钟单位服务器单调毫秒。控制命令包含随机 commandId、expected revision（字段名 revision）及完整状态；单事件循环同步检验并递增 revision，重复 commandId 幂等，冲突返回最新状态且要求用户重试，不自动重放冲突定位。客户端只发布用户操作或原生自然结束，不发布 canplay、变速或纠偏反馈，避免双人互相争抢时间轴。随机和下一首仍由控制方 APlayer 计算；多人跟随方在 capture 阶段阻止原生 ended，不能自行跳下一首。

## 延迟补偿参数（本地策略，非服务承诺）
首次5次 ping/pong，用 performance.now 与服务器单调时钟估计 offset；保留较低 RTT 样本，对最优3个 offset 取中位数。每10秒采样一次，未知 ID 的 pong 丢弃。服务端不接受客户端填写的服务器时间，权威 anchor 完全由服务端产生。

命令安排到服务器接收后 `clamp(服务器实测近期RTT的p95 + 300ms, 750ms, 2500ms)` 执行。服务器发送随机 clockProbe 挑战、客户端立即回 clockEcho，服务端自己测量经过时间；不接受客户端申报的 RTT/服务器时间。每成员最多10个样本；尚无样本时使用1000ms窗口。恶意延迟回声也只能把预留窗口推到2500ms，不能改写服务器时钟。迟到或缓冲完成按当前权威 anchor 的经过时间追赶，而不是从广播的旧位置开始；极高 RTT 仍可能赶不上有界窗口。每秒检查漂移：150ms以内死区；超出后 playbackRate 限制0.98–1.02并保持音高；大于900ms才允许硬 seek，纠偏 seek 冷却至少5秒。显式操作/初次状态允许立即定位，不受普通漂移冷却限制。页面回到前台重新采样和纠偏。缓冲仅上报本端及房间计数，不默认暂停其他成员。

多人房主断开或双人任一方断开后，服务器7秒宽限后暂停；不自动转移权限。客户端断线立刻本地暂停并每2.5秒尝试重连；移动后台、锁屏、iOS 播放和硬件音频输出缓冲没有保证。测量 media.currentTime 并不能证明两个扬声器声学同相。

## 资源/隐私/生命周期
50房间，全局200连接，每房间2或20人；每IP每小时最多创建5房（内存中只保留随机盐散列，不记录原始IP）；队列最多1000且只能曲库ID、不重复；WebSocket帧128KiB，每连接每秒30条限制；每房间最多256条幂等记录、200重连身份。房间24小时硬上限，无活动1小时结束。服务 CPU25%、RAM128MiB。状态**仅内存**，后端重启会结束全部房间，没有持久化私人房间/播放历史。TLS 通过 systemd LoadCredential 读取现有有效 IP 证书，独立15分钟观察定时器仅重启本服务；不修改其他服务的续期 hooks。

## 当前验证范围
`/opt/music-listen-together/test_rooms.py`、`test_protocol.py` 覆盖能力分离、曲库校验、幂等/版本冲突、双人平权/拒绝第三人、多人两人时仍拒绝访客控制、Origin、伪造时钟字段、容量与过期模型。

2026-12 扩展验收：`verify_extended.py` 使用 Playwright WebSocket frame relay，而不是依赖 CDP 可能不作用于 WebSocket 的网络配置。单个成员的每个上/下行应用消息按固定80/90/120/130/160ms序列排队延迟、保持顺序；实际延迟作用于 auth/state/ping/pong/clockProbe/command，并记录传输帧数量。真实原音频保持 HTTPS Range。三独立 context 验证：双人自然媒体结束一次切曲；同时派发两端 ended 的竞争夹具只增加一次权威 revision；第二席身份刷新重连不变；visibility恢复纠偏不发布控制；三人 group 的两个访客禁用按钮、电台和原生seek，只有房主控制；访客 waiting 不暂停房主；房主断开7–8秒后两个跟随方暂停。可重复脚本和逐次报告在 `/opt/music-listen-together/verify_extended.py`、`extended-report.json`。

开发时两次抖动测试的8次稳态媒体时间差：中位约0.007/0.145秒，最大约0.010/0.158秒，均小于本夹具0.5秒验收线；这不是跨设备承诺。另有真HTTPS双端非零RMS、手势seek/next/关闭恢复测试与直播iframe单audio/折叠连续/320–1280布局测试。合成ended竞争与真实自然结束分开记录，DOM visibility事件模拟也不冒充真机后台。移动真机、操作系统锁屏与声学输出仍属于未测试环境，不保证硬件缓冲延迟。
