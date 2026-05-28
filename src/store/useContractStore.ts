import { create } from 'zustand';
import type {
  Contract,
  AuditReport,
  StatisticsSummary,
  ExtractedClause,
  RiskItem,
  ContractTemplate,
  ComparisonResult,
  FormatValidationResult,
  TemplateType,
} from '../../shared/types';
import { contractApi, statisticsApi, templateApi } from '../api/client';

interface ContractState {
  contracts: Contract[];
  total: number;
  currentPage: number;
  pageSize: number;
  statistics: StatisticsSummary | null;
  currentContract: Contract | null;
  currentAudit: AuditReport | null;
  contractContent: string | null;
  templates: ContractTemplate[];
  currentComparison: ComparisonResult | null;
  currentValidation: FormatValidationResult | null;
  loading: boolean;
  error: string | null;
  uploadProgress: number;
  processingStatus: 'idle' | 'uploading' | 'processing' | 'completed' | 'failed';
  comparing: boolean;
  validating: boolean;

  fetchContracts: (page?: number, status?: string, keyword?: string) => Promise<void>;
  fetchStatistics: () => Promise<void>;
  fetchContract: (id: string) => Promise<void>;
  fetchAudit: (id: string) => Promise<void>;
  fetchContent: (id: string) => Promise<void>;
  uploadContract: (file: File, onSuccess?: (contractId: string) => void) => Promise<void>;
  saveNotes: (id: string, notes: string) => Promise<void>;
  exportReport: (id: string, format?: 'pdf' | 'docx') => void;
  exportStandardPdf: (id: string) => Promise<void>;
  deleteContract: (id: string) => Promise<void>;
  pollProcessingStatus: (contractId: string, onComplete?: () => void) => () => void;
  setProcessingStatus: (status: 'idle' | 'uploading' | 'processing' | 'completed' | 'failed') => void;
  resetUploadState: () => void;
  clearError: () => void;

  fetchTemplates: (templateType?: TemplateType, keyword?: string) => Promise<void>;
  uploadTemplate: (
    file: File,
    data: { name?: string; templateType?: TemplateType; description?: string; requiredClauseCategories?: string[] },
    onSuccess?: (template: ContractTemplate) => void
  ) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  analyzeTemplate: (id: string) => Promise<void>;

  compareContract: (contractId: string, templateId: string) => Promise<void>;
  validateContract: (contractId: string) => Promise<void>;
  clearComparison: () => void;
  clearValidation: () => void;
}

export const useContractStore = create<ContractState>((set, get) => ({
  contracts: [],
  total: 0,
  currentPage: 1,
  pageSize: 10,
  statistics: null,
  currentContract: null,
  currentAudit: null,
  contractContent: null,
  templates: [],
  currentComparison: null,
  currentValidation: null,
  loading: false,
  error: null,
  uploadProgress: 0,
  processingStatus: 'idle',
  comparing: false,
  validating: false,

  fetchContracts: async (page = 1, status, keyword) => {
    set({ loading: true, error: null });
    try {
      const result = await contractApi.list(page, get().pageSize, status, keyword);
      set({
        contracts: result.list,
        total: result.total,
        currentPage: page,
        loading: false,
      });
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  fetchStatistics: async () => {
    try {
      const stats = await statisticsApi.getSummary();
      set({ statistics: stats });
    } catch (error: any) {
      console.error('Failed to fetch statistics:', error);
    }
  },

  fetchContract: async (id) => {
    set({ loading: true, error: null });
    try {
      const contract = await contractApi.get(id);
      set({ currentContract: contract, loading: false });
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  fetchAudit: async (id) => {
    set({ loading: true, error: null });
    try {
      const audit = await contractApi.getAudit(id);
      set({ currentAudit: audit, loading: false });
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  fetchContent: async (id) => {
    try {
      const content = await contractApi.getContent(id);
      set({ contractContent: content.content });
    } catch (error: any) {
      console.error('Failed to fetch content:', error);
    }
  },

  uploadContract: async (file, onSuccess) => {
    set({ processingStatus: 'uploading', uploadProgress: 0, error: null });
    try {
      const result = await contractApi.upload(file, (progress) => {
        set({ uploadProgress: progress });
      });
      set({ processingStatus: 'processing' });
      onSuccess?.(result.contractId);
    } catch (error: any) {
      set({ error: error.message, processingStatus: 'failed' });
    }
  },

  saveNotes: async (id, notes) => {
    try {
      await contractApi.saveNotes(id, notes);
      const audit = get().currentAudit;
      if (audit) {
        set({ currentAudit: { ...audit, reviewerNotes: notes } });
      }
    } catch (error: any) {
      set({ error: error.message });
    }
  },

  exportReport: (id, format = 'pdf') => {
    contractApi.export(id, format);
  },

  exportStandardPdf: async (id) => {
    try {
      set({ loading: true });
      await contractApi.exportStandardPdf(id);
      set({ loading: false });
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  deleteContract: async (id) => {
    try {
      await contractApi.delete(id);
      const contracts = get().contracts.filter(c => c.id !== id);
      set({ contracts });
    } catch (error: any) {
      set({ error: error.message });
    }
  },

  pollProcessingStatus: (contractId, onComplete) => {
    let polling = true;

    const poll = async () => {
      if (!polling) return;

      try {
        const contract = await contractApi.get(contractId);

        if (contract.status === 'completed') {
          set({ processingStatus: 'completed' });
          onComplete?.();
          return;
        } else if (contract.status === 'failed') {
          set({ processingStatus: 'failed', error: '合同处理失败' });
          return;
        }

        setTimeout(poll, 2000);
      } catch (error) {
        if (polling) {
          setTimeout(poll, 2000);
        }
      }
    };

    poll();

    return () => {
      polling = false;
    };
  },

  setProcessingStatus: (status) => set({ processingStatus: status }),

  resetUploadState: () => {
    set({
      processingStatus: 'idle',
      uploadProgress: 0,
      error: null,
      currentContract: null,
      currentAudit: null,
      contractContent: null,
      currentComparison: null,
      currentValidation: null,
    });
  },

  clearError: () => set({ error: null }),

  fetchTemplates: async (templateType, keyword) => {
    set({ loading: true, error: null });
    try {
      const templates = await templateApi.list(templateType, keyword);
      set({ templates, loading: false });
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  uploadTemplate: async (file, data, onSuccess) => {
    set({ loading: true, uploadProgress: 0, error: null });
    try {
      const template = await templateApi.upload(file, data, (progress) => {
        set({ uploadProgress: progress });
      });
      set({ loading: false });
      onSuccess?.(template);
      await get().fetchTemplates();
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  deleteTemplate: async (id) => {
    try {
      await templateApi.delete(id);
      const templates = get().templates.filter(t => t.id !== id);
      set({ templates });
    } catch (error: any) {
      set({ error: error.message });
    }
  },

  analyzeTemplate: async (id) => {
    try {
      set({ loading: true });
      await templateApi.analyze(id);
      await get().fetchTemplates();
      set({ loading: false });
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  compareContract: async (contractId, templateId) => {
    set({ comparing: true, error: null });
    try {
      const result = await contractApi.compare(contractId, templateId);
      set({ currentComparison: result, comparing: false });
    } catch (error: any) {
      set({ error: error.message, comparing: false });
    }
  },

  validateContract: async (contractId) => {
    set({ validating: true, error: null });
    try {
      const result = await contractApi.validate(contractId);
      set({ currentValidation: result, validating: false });
    } catch (error: any) {
      set({ error: error.message, validating: false });
    }
  },

  clearComparison: () => set({ currentComparison: null }),
  clearValidation: () => set({ currentValidation: null }),
}));
