# dsh-contract-lens

> **Not legal advice / 非法律意见.** Contract Lens is a pattern-matching assistant that helps you read the fine print; it is not a lawyer and does not replace professional advice.

**Read a contract from your side — every risky clause quoted verbatim, every gap named.**

Paste a lease, employment offer, freelance agreement, purchase contract or shareholder agreement. Pick whose side you are on. Contract Lens splits it into clauses, flags the risky ones with severity 高 / 中 / 低, lists the protections your perspective usually expects but the text is missing, gives a 5-sentence summary, 5 questions to ask the other side, and a ready-to-send modification request template.

- **No config, no API key, no model.** Pure offline deterministic rules — the same text always gives the same report.
- **Verbatim quotes only.** A quote is kept only if, after removing whitespace, it matches the original text exactly; otherwise it is dropped.
- **Privacy first.** 18-digit ID numbers, mainland mobile numbers and emails become `[redacted]` before analysis. Nothing is uploaded, nothing is stored.

## Install

```bash
dsh plugin --profile web add dsh-contract-lens
```

## Perspectives

| Perspective | Extra focus |
| --- | --- |
| `tenant` 租客 | 押金返还、维修责任、提前退租、权属核验、转租 |
| `employee` 劳动者 | 工资发放、社保公积金、加班费、解除补偿、试用期 |
| `freelancer` 自由职业者 | 付款节点、验收标准、修改次数、知识产权、延期/终止补偿 |
| `buyer` 买方 | 质量标准、退换货、违约责任、争议解决、交付时间 |
| `founder` 创始股东 | 股权成熟、决策权/否决权、退出回购、竞业保密、增资稀释 |

## Tools

| Tool | Input | Output |
| --- | --- | --- |
| `contract_lens` | `text` or `path`, `perspective?`, `jurisdiction?`, `lang?` | Full report: disclaimer → 摘要 (5 句) → 风险表 → 缺失条款 → 5 个问题 → 修改请求模板 |
| `contract_compare` | `old_text`, `new_text`, `perspective?` | Added / removed / changed clauses, newly introduced risks, risks removed, updated risk table |

## Command

```
/contract tenant lease.txt
/contract freelancer docs/agreement.md
/contract lease.txt
```

## Safety

- First line is always `Not legal advice / 非法律意见`.
- File paths must stay inside the workspace.
- No network calls, no files written, no telemetry.
- Zero dependencies.

If Contract Lens helped you read the fine print, ⭐ [github.com/liuhange789/dsh-contract-lens](https://github.com/liuhange789/dsh-contract-lens)

MIT © liuhange