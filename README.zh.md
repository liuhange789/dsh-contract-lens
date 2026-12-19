# dsh-contract-lens 合同透镜

> **Not legal advice / 非法律意见。** 合同透镜是基于规则的辅助阅读工具，不是律师，也不能替代专业法律意见。

**站在你的立场读合同——风险条款逐字引用原文，缺失的保护逐条点名。**

租房合同、劳动合同、外包/自由职业协议、买卖合同、股东协议都能贴进来：选好你的立场，自动按条切分，标出风险条款（高 / 中 / 低），列出该立场通常应有但文本缺失的保护条款，给出 5 句摘要、5 个要问对方的问题，以及可直接发出的修改请求模板。

- **零配置、零 API Key、无模型。** 纯离线确定性规则，同一文本永远得到同一份报告。
- **只引用原文。** 引用片段去掉空白后必须与原文精确匹配，否则丢弃。
- **隐私优先。** 18 位身份证号、手机号、邮箱在分析前替换为 `[redacted]`；不联网、不存文件。

## 安装

```bash
dsh plugin --profile web add dsh-contract-lens
```

## 立场

| 立场 | 额外关注 |
| --- | --- |
| `tenant` 租客 | 押金返还、维修责任、提前退租、权属核验、转租 |
| `employee` 劳动者 | 工资发放、社保公积金、加班费、解除补偿、试用期 |
| `freelancer` 自由职业者 | 付款节点、验收标准、修改次数、知识产权、延期/终止补偿 |
| `buyer` 买方 | 质量标准、退换货、违约责任、争议解决、交付时间 |
| `founder` 创始股东 | 股权成熟、决策权/否决权、退出回购、竞业保密、增资稀释 |

## 工具

| 工具 | 输入 | 输出 |
| --- | --- | --- |
| `contract_lens` | `text` 或 `path`、`perspective?`、`jurisdiction?`、`lang?` | 完整报告：非法律意见 → 摘要（5 句）→ 风险表 → 缺失条款 → 5 个问题 → 修改请求模板 |
| `contract_compare` | `old_text`、`new_text`、`perspective?` | 新增 / 删除 / 修改条款，新增风险、已消除的风险，更新后的风险表 |

## 命令

```
/contract tenant lease.txt
/contract freelancer docs/agreement.md
/contract lease.txt
```

## 安全说明

- 首行固定为 `Not legal advice / 非法律意见`。
- 文件路径必须位于工作区内。
- 不联网、不写文件、无遥测。
- 零依赖。

如果它帮你读懂了小字，⭐ [github.com/liuhange789/dsh-contract-lens](https://github.com/liuhange789/dsh-contract-lens)

MIT © liuhange