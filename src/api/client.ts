import type {
  Contract,
  AuditReport,
  ContractContent,
  StatisticsSummary,
  PaginatedResponse,
  ContractTemplate,
  TemplateType,
  ComparisonResult,
  FormatValidationResult,
} from '../../shared/types';

const API_BASE = '/api';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: '请求失败' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response.json();
}

export const contractApi = {
  upload: (file: File, onProgress?: (progress: number) => void): Promise<{ contractId: string; status: string }> => {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('file', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/contracts/upload`);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(JSON.parse(xhr.responseText));
        } else {
          try {
            const error = JSON.parse(xhr.responseText);
            reject(new Error(error.error || '上传失败'));
          } catch {
            reject(new Error('上传失败'));
          }
        }
      };

      xhr.onerror = () => reject(new Error('网络错误'));
      xhr.send(formData);
    });
  },

  list: (page: number = 1, pageSize: number = 10, status?: string, keyword?: string) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (status) params.append('status', status);
    if (keyword) params.append('keyword', keyword);
    return request<PaginatedResponse<Contract>>(`/contracts?${params.toString()}`);
  },

  get: (id: string) => request<Contract>(`/contracts/${id}`),

  getContent: (id: string) => request<ContractContent>(`/contracts/${id}/content`),

  getAudit: (id: string) => request<AuditReport>(`/contracts/${id}/audit`),

  saveNotes: (id: string, notes: string) => request<{ success: boolean }>(`/contracts/${id}/notes`, {
    method: 'POST',
    body: JSON.stringify({ notes }),
  }),

  compare: (id: string, templateId: string) => request<ComparisonResult>(`/contracts/${id}/compare`, {
    method: 'POST',
    body: JSON.stringify({ templateId }),
  }),

  getComparisons: (id: string) => request<ComparisonResult[]>(`/contracts/${id}/comparisons`),

  validate: (id: string) => request<FormatValidationResult>(`/contracts/${id}/validate`, {
    method: 'POST',
  }),

  export: (id: string, format: 'pdf' | 'docx' = 'pdf') => {
    window.open(`${API_BASE}/contracts/${id}/export?format=${format}`, '_blank');
  },

  exportStandardPdf: async (id: string) => {
    const response = await fetch(`${API_BASE}/contracts/${id}/export/standard-pdf`);
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: '导出失败' }));
      throw new Error(error.error || '导出失败');
    }
    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition');
    let fileName = `合同审核报告_${new Date().toISOString().slice(0, 10)}.pdf`;
    if (disposition) {
      const match = disposition.match(/filename\*?=["']?([^"'\\]+)["']?/);
      if (match) fileName = decodeURIComponent(match[1]);
    }
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  },

  delete: (id: string) => request<{ success: boolean }>(`/contracts/${id}`, {
    method: 'DELETE',
  }),
};

export const statisticsApi = {
  getSummary: () => request<StatisticsSummary>('/statistics/summary'),
};

export const templateApi = {
  upload: (
    file: File,
    data: { name?: string; templateType?: TemplateType; description?: string; requiredClauseCategories?: string[] },
    onProgress?: (progress: number) => void
  ): Promise<ContractTemplate> => {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('file', file);
      if (data.name) formData.append('name', data.name);
      if (data.templateType) formData.append('templateType', data.templateType);
      if (data.description) formData.append('description', data.description);
      if (data.requiredClauseCategories) {
        formData.append('requiredClauseCategories', JSON.stringify(data.requiredClauseCategories));
      }

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/templates/upload`);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(JSON.parse(xhr.responseText));
        } else {
          try {
            const error = JSON.parse(xhr.responseText);
            reject(new Error(error.error || '上传失败'));
          } catch {
            reject(new Error('上传失败'));
          }
        }
      };

      xhr.onerror = () => reject(new Error('网络错误'));
      xhr.send(formData);
    });
  },

  create: (data: Omit<ContractTemplate, 'id' | 'createdAt' | 'updatedAt'>) =>
    request<ContractTemplate>('/templates', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  list: (templateType?: TemplateType, keyword?: string) => {
    const params = new URLSearchParams();
    if (templateType) params.append('templateType', templateType);
    if (keyword) params.append('keyword', keyword);
    const query = params.toString();
    return request<ContractTemplate[]>(`/templates${query ? `?${query}` : ''}`);
  },

  get: (id: string) => request<ContractTemplate>(`/templates/${id}`),

  update: (id: string, data: Partial<Omit<ContractTemplate, 'id' | 'createdAt' | 'updatedAt'>>) =>
    request<ContractTemplate>(`/templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  delete: (id: string) => request<{ success: boolean }>(`/templates/${id}`, {
    method: 'DELETE',
  }),

  analyze: (id: string) => request<ContractTemplate>(`/templates/${id}/analyze`, {
    method: 'POST',
  }),
};
