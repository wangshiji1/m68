import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'contracts.db');

export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const initTables = `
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

CREATE TABLE IF NOT EXISTS audit_reports (
    id TEXT PRIMARY KEY,
    contract_id TEXT NOT NULL,
    generated_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    summary TEXT,
    overall_assessment TEXT,
    FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_reports_contract_id ON audit_reports(contract_id);

CREATE TABLE IF NOT EXISTS contract_templates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    template_type TEXT NOT NULL,
    description TEXT,
    content TEXT,
    clauses TEXT,
    required_categories TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_templates_type ON contract_templates(template_type);

CREATE TABLE IF NOT EXISTS comparison_results (
    id TEXT PRIMARY KEY,
    contract_id TEXT NOT NULL,
    template_id TEXT NOT NULL,
    template_name TEXT NOT NULL,
    matched_clauses INTEGER DEFAULT 0,
    missing_clauses INTEGER DEFAULT 0,
    additional_clauses INTEGER DEFAULT 0,
    different_clauses INTEGER DEFAULT 0,
    consistency_score REAL DEFAULT 0,
    overall_assessment TEXT,
    diffs TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_comparison_contract_id ON comparison_results(contract_id);
CREATE INDEX IF NOT EXISTS idx_comparison_template_id ON comparison_results(template_id);
`;

db.exec(initTables);

export default db;
