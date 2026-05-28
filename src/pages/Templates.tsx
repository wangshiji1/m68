import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Upload,
  Plus,
  Trash2,
  Search,
  RefreshCw,
  LayoutGrid,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { useContractStore } from '@/store/useContractStore';
import type { TemplateType, ContractTemplate, ClauseCategory } from '../../shared/types';
import { TemplateTypeLabels, ALL_TEMPLATE_TYPES, ClauseCategoryLabels, ALL_CLAUSE_CATEGORIES } from '../../shared/types';

export default function Templates() {
  const navigate = useNavigate();
  const { templates, loading, error, fetchTemplates, uploadTemplate, deleteTemplate, analyzeTemplate } = useContractStore();

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [templateTypeFilter, setTemplateTypeFilter] = useState<TemplateType | ''>('');
  const [keyword, setKeyword] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadForm, setUploadForm] = useState({
    name: '',
    templateType: 'other' as TemplateType,
    description: '',
    requiredClauseCategories: [] as ClauseCategory[],
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): boolean => {
    const validTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
    ];
    const validExtensions = ['.pdf', '.docx', '.doc'];
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));

    if (!validTypes.includes(file.type) && !validExtensions.includes(ext)) {
      alert('请上传 PDF 或 Word 格式的文件');
      return false;
    }

    if (file.size > 50 * 1024 * 1024) {
      alert('文件大小不能超过 50MB');
      return false;
    }

    return true;
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && validateFile(file)) {
      setUploadFile(file);
    }
  };

  useEffect(() => {
    fetchTemplates(templateTypeFilter || undefined, keyword || undefined);
  }, [fetchTemplates, templateTypeFilter, keyword]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTemplates(templateTypeFilter || undefined, keyword || undefined);
  };

  const handleUpload = async () => {
    if (!uploadFile) return;
    try {
      await uploadTemplate(uploadFile, uploadForm, () => {
        setShowUploadModal(false);
        setUploadFile(null);
        setUploadForm({
          name: '',
          templateType: 'other',
          description: '',
          requiredClauseCategories: [],
        });
      });
    } catch (e) {
      console.error('Upload failed:', e);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('确定要删除该合同范本吗？')) {
      await deleteTemplate(id);
    }
  };

  const handleAnalyze = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await analyzeTemplate(id);
  };

  const toggleRequiredCategory = (category: ClauseCategory) => {
    setUploadForm(prev => ({
      ...prev,
      requiredClauseCategories: prev.requiredClauseCategories.includes(category)
        ? prev.requiredClauseCategories.filter(c => c !== category)
        : [...prev.requiredClauseCategories, category],
    }));
  };

  const getTypeColor = (type: TemplateType) => {
    const colors: Record<TemplateType, string> = {
      sales: 'bg-green-100 text-green-700',
      purchase: 'bg-blue-100 text-blue-700',
      service: 'bg-purple-100 text-purple-700',
      lease: 'bg-amber-100 text-amber-700',
      cooperation: 'bg-cyan-100 text-cyan-700',
      nda: 'bg-rose-100 text-rose-700',
      other: 'bg-slate-100 text-slate-700',
    };
    return colors[type];
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-serif font-semibold text-slate-800">合同范本库</h1>
          <p className="mt-1 text-sm text-slate-500">管理标准合同范本，用于合同比对审核</p>
        </div>
        <button
          onClick={() => setShowUploadModal(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          上传范本
        </button>
      </div>

      <form onSubmit={handleSearch} className="card flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="搜索范本名称..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
          />
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <select
            value={templateTypeFilter}
            onChange={(e) => setTemplateTypeFilter(e.target.value as TemplateType | '')}
            className="flex-1 md:w-40 px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
          >
            <option value="">全部类型</option>
            {ALL_TEMPLATE_TYPES.map((t) => (
              <option key={t} value={t}>{TemplateTypeLabels[t]}</option>
            ))}
          </select>
          <button type="submit" className="btn-secondary px-4 py-2">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </form>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          {error}
        </div>
      )}

      {loading && templates.length === 0 ? (
        <div className="card text-center py-20">
          <Loader2 className="w-10 h-10 text-primary-500 mx-auto mb-4 animate-spin" />
          <p className="text-slate-500">加载中...</p>
        </div>
      ) : templates.length === 0 ? (
        <div className="card text-center py-20">
          <LayoutGrid className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-700 mb-2">暂无合同范本</h3>
          <p className="text-slate-500 mb-6">上传标准合同范本，用于后续合同比对审核</p>
          <button
            onClick={() => setShowUploadModal(true)}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Upload className="w-5 h-5" />
            上传第一个范本
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template, idx) => (
            <div
              key={template.id}
              className="card group cursor-pointer hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
              style={{ animationDelay: `${idx * 50}ms` }}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-primary-50 rounded-lg flex items-center justify-center">
                    <FileText className="w-6 h-6 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="font-medium text-slate-800 line-clamp-1 group-hover:text-primary-600 transition-colors">
                      {template.name}
                    </h3>
                    <span className={`inline-block mt-1 text-xs px-2 py-0.5 rounded-full ${getTypeColor(template.templateType)}`}>
                      {TemplateTypeLabels[template.templateType]}
                    </span>
                  </div>
                </div>
              </div>

              {template.description && (
                <p className="text-sm text-slate-500 mb-3 line-clamp-2">{template.description}</p>
              )}

              <div className="flex flex-wrap gap-1.5 mb-3">
                {template.requiredClauseCategories.slice(0, 5).map((cat) => (
                  <span
                    key={cat}
                    className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded"
                    title={ClauseCategoryLabels[cat]}
                  >
                    {ClauseCategoryLabels[cat]}
                  </span>
                ))}
                {template.requiredClauseCategories.length > 5 && (
                  <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded">
                    +{template.requiredClauseCategories.length - 5}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 border-t border-slate-100 pt-3 mt-3">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1">
                    <FileText className="w-3 h-3" />
                    {template.clauses.length} 条款
                  </span>
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-green-500" />
                    {template.requiredClauseCategories.length} 必选
                  </span>
                </div>
                <span>{new Date(template.updatedAt).toLocaleDateString('zh-CN')}</span>
              </div>

              <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                <button
                  onClick={(e) => handleAnalyze(template.id, e)}
                  className="p-1.5 bg-white rounded-lg shadow hover:bg-primary-50 text-slate-600 hover:text-primary-600 transition-colors"
                  title="重新分析条款"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <button
                  onClick={(e) => handleDelete(template.id, e)}
                  className="p-1.5 bg-white rounded-lg shadow hover:bg-red-50 text-slate-600 hover:text-red-600 transition-colors"
                  title="删除范本"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showUploadModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-auto">
            <div className="p-6 border-b border-slate-100">
              <h2 className="text-xl font-semibold text-slate-800">上传合同范本</h2>
              <p className="text-sm text-slate-500 mt-1">上传 PDF 或 Word 格式的标准合同范本</p>
            </div>

            <div className="p-6 space-y-6">
              <div
                className="border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 cursor-pointer border-slate-300 hover:border-primary-400 hover:bg-slate-50"
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.doc"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                {uploadFile ? (
                  <div className="space-y-3">
                    <div className="w-14 h-14 mx-auto bg-primary-100 rounded-xl flex items-center justify-center">
                      <FileText className="w-7 h-7 text-primary-600" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-800">{uploadFile.name}</p>
                      <p className="text-sm text-slate-500">{(uploadFile.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="w-16 h-16 mx-auto bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl flex items-center justify-center shadow-lg">
                      <Upload className="w-8 h-8 text-white" />
                    </div>
                    <div>
                      <p className="text-lg font-medium text-slate-800 mb-2">点击选择范本文件</p>
                      <p className="text-sm text-slate-500">支持 PDF、DOC、DOCX 格式，单个文件不超过 50MB</p>
                    </div>
                  </div>
                )}
              </div>

              {uploadFile && (
                <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>已选择文件：{uploadFile.name}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    范本名称 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={uploadForm.name}
                    onChange={(e) => setUploadForm({ ...uploadForm, name: e.target.value })}
                    placeholder={uploadFile?.name.replace(/\.[^/.]+$/, '') || '输入范本名称'}
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    范本类型 <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={uploadForm.templateType}
                    onChange={(e) => setUploadForm({ ...uploadForm, templateType: e.target.value as TemplateType })}
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                  >
                    {ALL_TEMPLATE_TYPES.map((t) => (
                      <option key={t} value={t}>{TemplateTypeLabels[t]}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">范本描述</label>
                <textarea
                  value={uploadForm.description}
                  onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })}
                  placeholder="描述范本的适用场景和主要内容..."
                  rows={2}
                  className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  必选条款类别（比对时缺失将标记为高风险）
                </label>
                <div className="flex flex-wrap gap-2">
                  {ALL_CLAUSE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleRequiredCategory(cat)}
                      className={`px-3 py-1.5 text-sm rounded-lg border transition-all ${
                        uploadForm.requiredClauseCategories.includes(cat)
                          ? 'bg-primary-50 border-primary-300 text-primary-700 font-medium'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {ClauseCategoryLabels[cat]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowUploadModal(false);
                  setUploadFile(null);
                }}
                className="btn-secondary px-6 py-2"
              >
                取消
              </button>
              <button
                onClick={handleUpload}
                disabled={!uploadFile || !uploadForm.name}
                className="btn-primary px-6 py-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                上传并分析
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
