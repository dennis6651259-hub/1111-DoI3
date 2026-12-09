# P9 / P7 apply：研究定位與原型範圍

## 研究定位

- **P9 Reasoning & Agentic AI（主要路徑）**：結合任務規劃、受控工具調用、主動澄清、證據不足降級及安全決策，處理臺式餐點描述。
- **P7 Foundation Models & LLMs（底層支撐）**：以既有語言模型解析意圖、食物及份量並產生結構化計畫；不研究新的模型架構、預訓練或微調。
- 技術演進：規則式推理 → ReAct（推理與行動）→ Tool-augmented LLM → 領域型 Agent。P9 的後續方向為證據驗證及個人化記憶；不是本次已完成能力。ReAct 為設計靈感（[Yao et al.](https://arxiv.org/abs/2210.03629)），不宣稱重現原論文。

## 本次 apply 原型

```
繁中輸入 → 前置安全判斷 → LLM / mock planner → 結構化驗證
    → 白名單資料檢索 → 確定性計算 → 缺項澄清（最多兩輪）
    → 估算範圍或未估 → 輸出安全判斷
```

P7 adapter 可接收相容 Chat Completions JSON 的 HTTPS 端點。模型僅提供結構化計畫，營養值由合成固定測試資料查出並計算；禁止模型填補未知份量。原型目前以食用重量範圍寬度作簡化澄清依據，而非已校準的營養不確定性。前後安全篩選及 planner 風險標記只是有限的示範，不具臨床或正式上線資格。

## 重現

需要 Node.js 20.19+，不需安裝套件：

```sh
node prototype/demo.mjs
node prototype/test.mjs
```

預設 demo 使用 mock planner，不呼叫網路。若需試驗實際 LLM，透過本機環境變數設定 DIETSENSE_LLM_URL（完整 HTTPS Chat Completions endpoint）、DIETSENSE_LLM_MODEL、DIETSENSE_LLM_KEY，再執行：

```sh
node prototype/demo.mjs --llm
```

切勿將金鑰寫入 GitHub。此指令只傳送合成示範文字與測試食材 ID 到設定的服務。尚未以真實服務驗證，需自行設定可用模型與相容端點。

## 驗收狀態

本次在 JavaScript 執行環境以同一組函式執行 13 項邏輯檢查：固定資料算式、半湯、兩輪澄清及略過、範圍、無效參數、planner 故障、安全分流與 mock provider。尚未在本地 Node.js 或 GitHub Actions 執行整個檔案；真實 LLM、食藥署/USDA API、向量 RAG、真實營養資料、日誌持久化及 TDEE 尚未驗證或實作。原型不可作為實際熱量或醫療建議。

對應原 OpenSpec tasks 2.1–2.3、3.3 的**部分原型**；其餘工作保持未完成，包含 500 筆資料、至少 30 情境、20 人七日試用及 archive。所有研究成效仍是待驗證目標。
