## 1. 架构设计

系统采用前后端分离架构，前端负责用户交互与数据展示，后端提供文件解析、大模型调用、风险识别等核心能力。数据存储采用 SQLite 轻量级数据库，便于快速部署与维护。

```mermaid
graph TD
    subgraph "前端层"
        A["React 前端应用"]
        A1["合同上传组件"]
        A2["审核报告展示"]
        A3["历史记录管理"]
        A4["数据可视化"]
    end
    
    subgraph "后端服务层"
        B["Express API 服务"]
        B1["文件上传接口"]
        B2["文本解析服务"]
        B3["大模型交互层"]
        B4["风险识别引擎"]
        B5["报告生成服务"]
    end
    
    subgraph "数据层"
        C["SQLite 数据库"]
        C1["合同元数据表"]
        C2["条款抽取结果表"]
        C3["风险识别记录表"]
        C4["审核报告表"]
    end
    
    subgraph "外部服务"
        D["大模型 API"]
        E["文件存储（本地）"]
    end
    
    A --> B
    A1 --> B1
    A2 --> B5
    A3 --> B
    A4 --> B
    B1 --> B2
    B2 --> B3
    B3 --> B4
    B4 --> B5
    B --> C
    B1 --> E
    B3 --> D
```

## 2. 技术描述

- **前端**：React@18 + TypeScript + Vite + TailwindCSS@3 + React Router DOM + Zustand
- **后端**：Express@4 + TypeScript + Multer（文件上传）
- **文件解析**：pdf-parse（PDF解析）+ mammoth（Word文档解析）
- **大模型集成**：OpenAI API 兼容接口（支持国产大模型适配）
- **数据库**：SQLite + better-sqlite3
- **导出功能**：jspdf（PDF导出）+ docx（Word导出）
- **图标**：lucide-react

## 3. 路由定义

| 路由 | 页面 | 功能 |
|------|------|------|
| `/` | 首页 | 合同上传、统计概览、快捷入口 |
| `/audit/:id` | 合同审核页 | 合同预览、审核结果展示、报告编辑 |
| `/history` | 历史记录页 | 已审核合同列表、搜索筛选、批量操作 |
| `/contract/:id` | 合同详情页 | 合同原文与审核结果对照查看 |

## 4. API 定义

### 4.1 TypeScript 类型定义

```typescript
// 合同基础信息
interface Contract {
  id: string;
  fileName: string;
  fileType: 'pdf' | 'docx';
  fileSize: number;
  uploadTime: string;
  status: 'pending' | 'parsing' | 'analyzing' | 'completed' | 'failed';
  riskLevel: 'high' | 'medium' | 'low' | 'none';
}

// 抽取的核心条款
interface ExtractedClause {
  id: string;
  contractId: string;
  category: 'party_a' | 'party_b' | 'amount' | 'duration' | 'liability' | 'other';
  fieldName: string;
  value: string;
  confidence: number;
  pageNumber?: number;
  textPosition?: { start: number; end: number };
}

// 风险识别结果
interface RiskItem {
  id: string;
  contractId: string;
  riskType: 'missing' | 'unequal' | 'vague' | 'illegal' | 'other';
  severity: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  suggestion: string;
  relatedClause?: string;
  pageNumber?: number;
}

// 审核报告
interface AuditReport {
  id: string;
  contractId: string;
  generatedTime: string;
  summary: string;
  extractedClauses: ExtractedClause[];
  risks: RiskItem[];
  overallAssessment: string;
  reviewerNotes?: string;
}
```

### 4.2 接口列表

| 方法 | 路径 | 功能 | 请求参数 | 返回数据 |
|------|------|------|----------|----------|
| POST | `/api/contracts/upload` | 上传合同文件 | FormData: file | `{ contractId, status }` |
| GET | `/api/contracts` | 获取合同列表 | query: page, pageSize, status, keyword | `{ list, total }` |
| GET | `/api/contracts/:id` | 获取合同详情 | params: id | Contract |
| GET | `/api/contracts/:id/content` | 获取合同原文内容 | params: id | `{ content, pages }` |
| GET | `/api/contracts/:id/audit` | 获取审核结果 | params: id | AuditReport |
| POST | `/api/contracts/:id/notes` | 保存审核备注 | body: { notes } | `{ success }` |
| GET | `/api/contracts/:id/export` | 导出审核报告 | query: format (pdf/docx) | 文件流 |
| DELETE | `/api/contracts/:id` | 删除合同记录 | params: id | `{ success }` |
| GET | `/api/statistics/summary` | 获取统计数据 | - | `{ todayCount, pendingCount, riskCount, avgDuration }` |

## 5. 服务器架构图

```mermaid
graph TD
    subgraph "API 层"
        R["路由层 (Routes)"]
        M["中间件 (Middleware)"]
    end
    
    subgraph "业务逻辑层"
        S1["文件上传服务"]
        S2["文本解析服务"]
        S3["大模型调用服务"]
        S4["风险分析服务"]
        S5["报告生成服务"]
        S6["数据统计服务"]
    end
    
    subgraph "数据访问层"
        D1["合同 DAO"]
        D2["条款 DAO"]
        D3["风险 DAO"]
        D4["报告 DAO"]
    end
    
    subgraph "数据库"
        DB["SQLite"]
    end
    
    R --> M
    R --> S1
    R --> S2
    R --> S3
    R --> S4
    R --> S5
    R --> S6
    S1 --> D1
    S2 --> D1
    S2 --> D2
    S3 --> D2
    S4 --> D3
    S5 --> D4
    S6 --> D1
    D1 --> DB
    D2 --> DB
    D3 --> DB
    D4 --> DB
```

## 6. 数据模型

### 6.1 ER 图

```mermaid
erDiagram
    CONTRACT ||--o{ EXTRACTED_CLAUSE : contains
    CONTRACT ||--o{ RISK_ITEM : has
    CONTRACT ||--|| AUDIT_REPORT : generates
    
    CONTRACT {
        string id PK
        string file_name
        string file_type
        integer file_size
        datetime upload_time
        string status
        string risk_level
        text raw_content
    }
    
    EXTRACTED_CLAUSE {
        string id PK
        string contract_id FK
        string category
        string field_name
        text value
        float confidence
        integer page_number
        integer text_start
        integer text_end
    }
    
    RISK_ITEM {
        string id PK
        string contract_id FK
        string risk_type
        string severity
        string title
        text description
        text suggestion
        string related_clause
        integer page_number
    }
    
    AUDIT_REPORT {
        string id PK
        string contract_id FK
        datetime generated_time
        text summary
        text overall_assessment
        text reviewer_notes
    }
```

### 6.2 DDL 语句

```sql
-- 合同表
CREATE TABLE IF NOT EXISTS contracts (
    id TEXT PRIMARY KEY,
    file_name TEXT NOT NULL,
    file_type TEXT NOT NULL CHECK (file_type IN ('pdf', 'docx')),
    file_size INTEGER NOT NULL,
    upload_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    status TEXT NOT NULL DEFAULT 'pending',
    risk_level TEXT,
    raw_content TEXT,
    reviewer_notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_contracts_status ON contracts(status);
CREATE INDEX IF NOT EXISTS idx_contracts_upload_time ON contracts(upload_time);

-- 条款抽取结果表
CREATE TABLE IF NOT EXISTS extracted_clauses (
    id TEXT PRIMARY KEY,
    contract_id TEXT NOT NULL,
    category TEXT NOT NULL,
    field_name TEXT NOT NULL,
    value TEXT NOT NULL,
    confidence REAL DEFAULT 1.0,
    page_number INTEGER,
    text_start INTEGER,
    text_end INTEGER,
    FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_clauses_contract_id ON extracted_clauses(contract_id);
CREATE INDEX IF NOT EXISTS idx_clauses_category ON extracted_clauses(category);

-- 风险识别记录表
CREATE TABLE IF NOT EXISTS risk_items (
    id TEXT PRIMARY KEY,
    contract_id TEXT NOT NULL,
    risk_type TEXT NOT NULL,
    severity TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    suggestion TEXT,
    related_clause TEXT,
    page_number INTEGER,
    FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_risks_contract_id ON risk_items(contract_id);
CREATE INDEX IF NOT EXISTS idx_risks_severity ON risk_items(severity);

-- 审核报告表
CREATE TABLE IF NOT EXISTS audit_reports (
    id TEXT PRIMARY KEY,
    contract_id TEXT NOT NULL,
    generated_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    summary TEXT,
    overall_assessment TEXT,
    FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_reports_contract_id ON audit_reports(contract_id);
```
