import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  FileText,
  User,
  DollarSign,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit3,
  Save,
  Trash2,
  Loader2,
  Shield,
  Zap,
  Gavel,
  Award,
  BookOpen,
  BookTemplate,
  BarChart3,
  CheckSquare,
  XSquare,
  FileCheck2,
  FileX2,
  FileDown,
  ChevronDown,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import RiskBadge from '../components/RiskBadge';
import { useContractStore } from '../store/useContractStore';
import {
  ClauseCategoryLabels,
  RiskTypeLabels,
  RiskLevelLabels,
  ContractStatusLabels,
  TemplateTypeLabels,
  DiffTypeLabels,
  ValidationSeverityLabels,
  ALL_CLAUSE_CATEGORIES,
} from '../../shared/types';
import type {
  ClauseCategory,
  RiskLevel,
  TemplateType,
  ComparisonResult,
  FormatValidationResult,
  ContractTemplate,
  ClauseCategory as ClauseCategoryType,
} from '../../shared/types';
import { cn } from '../lib/utils';

export default function Audit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'summary' | 'clauses' | 'risks' | 'comparison' | 'validation' | 'content'>('summary');
  const [isEditing, setIsEditing] = useState(false);
  const [notes, setNotes] = useState('');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showTemplateSelect, setShowTemplateSelect] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [templateTypeFilter, setTemplateTypeFilter] = useState<TemplateType | ''>('');
  const [templateKeyword, setTemplateKeyword] = useState('');
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const templateSelectRef = useRef<HTMLDivElement>(null);

  const {
    currentContract,
    currentAudit,
    contractContent,
    templates,
    currentComparison,
    currentValidation,
    loading,
    comparing,
    validating,
    error,
    fetchContract,
    fetchAudit,
    fetchContent,
    saveNotes,
    exportReport,
    exportStandardPdf,
    deleteContract,
    resetUploadState,
    fetchTemplates,
    compareContract,
    validateContract,
    clearComparison,
    clearValidation,
  } = useContractStore();

  useEffect(() => {
    if (id) {
      fetchContract(id);
      fetchAudit(id);
      fetchContent(id);
      fetchTemplates();
    }

    return () => {
      resetUploadState();
    };
  }, [id, fetchContract, fetchAudit, fetchContent, fetchTemplates, resetUploadState]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setShowExportMenu(false);
      }
      if (templateSelectRef.current && !templateSelectRef.current.contains(event.target as Node)) {
        setShowTemplateSelect(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (currentAudit?.reviewerNotes) {
      setNotes(currentAudit.reviewerNotes);
    }
  }, [currentAudit]);

  const filteredTemplates = templates.filter(t => {
    const matchesType = !templateTypeFilter || t.templateType === templateTypeFilter;
    const matchesKeyword = !templateKeyword || t.name.toLowerCase().includes(templateKeyword.toLowerCase());
    return matchesType && matchesKeyword;
  });

  const handleCompare = async () => {
    if (!id || !selectedTemplateId) return;
    await compareContract(id, selectedTemplateId);
    setShowTemplateSelect(false);
    setActiveTab('comparison');
  };

  const handleValidate = async () => {
    if (!id) return;
    await validateContract(id);
    setActiveTab('validation');
  };

  const handleSaveNotes = useCallback(async () => {
    if (id) {
      await saveNotes(id, notes);
      setIsEditing(false);
    }
  }, [id, notes, saveNotes]);

  const handleDelete = useCallback(async () => {
    if (id && window.confirm('确定要删除这份合同审核记录吗？此操作不可撤销。')) {
      await deleteContract(id);
      navigate('/');
    }
  }, [id, deleteContract, navigate]);

  const handleExport = useCallback(
    (format: 'pdf' | 'docx') => {
      if (id) {
        exportReport(id, format);
      }
      setShowExportMenu(false);
    },
    [id, exportReport]
  );

  const formatDateTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.9) return 'text-risk-low';
    if (confidence >= 0.7) return 'text-risk-medium';
    return 'text-risk-high';
  };

  const riskIcon = (severity: RiskLevel) => {
    switch (severity) {
      case 'high':
        return <AlertTriangle className="w-5 h-5 text-risk-high" />;
      case 'medium':
        return <AlertTriangle className="w-5 h-5 text-risk-medium" />;
      case 'low':
        return <CheckCircle2 className="w-5 h-5 text-risk-low" />;
      default:
        return <CheckCircle2 className="w-5 h-5 text-slate-400" />;
    }
  };

  const categoryIcon = (category: ClauseCategory) => {
    switch (category) {
      case 'party_a':
      case 'party_b':
        return <User className="w-5 h-5 text-primary-600" />;
      case 'amount':
        return <DollarSign className="w-5 h-5 text-primary-600" />;
      case 'duration':
        return <Calendar className="w-5 h-5 text-primary-600" />;
      case 'liability':
        return <AlertTriangle className="w-5 h-5 text-primary-600" />;
      case 'confidentiality':
        return <Shield className="w-5 h-5 text-primary-600" />;
      case 'force_majeure':
        return <Zap className="w-5 h-5 text-primary-600" />;
      case 'dispute':
        return <Gavel className="w-5 h-5 text-primary-600" />;
      case 'warranty':
        return <Award className="w-5 h-5 text-primary-600" />;
      case 'ip':
        return <BookOpen className="w-5 h-5 text-primary-600" />;
      default:
        return <FileText className="w-5 h-5 text-primary-600" />;
    }
  };

  const groupedClauses = currentAudit?.extractedClauses.reduce((acc, clause) => {
    if (!acc[clause.category]) {
      acc[clause.category] = [];
    }
    acc[clause.category].push(clause);
    return acc;
  }, {} as Record<string, typeof currentAudit.extractedClauses>) || {};

  const riskCounts = currentAudit
    ? {
        high: currentAudit.risks.filter((r) => r.severity === 'high').length,
        medium: currentAudit.risks.filter((r) => r.severity === 'medium').length,
        low: currentAudit.risks.filter((r) => r.severity === 'low').length,
      }
    : { high: 0, medium: 0, low: 0 };

  if (loading && !currentContract) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-primary-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-500">正在加载审核报告...</p>
        </div>
      </div>
    );
  }

  if (error && !currentContract) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <AlertTriangle className="w-12 h-12 text-risk-high mx-auto mb-4" />
          <p className="text-slate-700 mb-2">加载失败</p>
          <p className="text-sm text-slate-500 mb-4">{error}</p>
          <button onClick={() => navigate('/')} className="btn-primary">
            返回首页
          </button>
        </div>
      </div>
    );
  }

  if (!currentContract) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/')}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="font-serif text-xl font-semibold text-slate-800 flex items-center gap-3">
              <FileText className="w-6 h-6 text-primary-600" />
              {currentContract.fileName}
            </h2>
            <div className="flex items-center gap-4 mt-1 text-sm text-slate-500">
              <span>{formatFileSize(currentContract.fileSize)}</span>
              <span>{formatDateTime(currentContract.uploadTime)}</span>
              <span>{ContractStatusLabels[currentContract.status]}</span>
              {currentContract.status === 'completed' && (
                <RiskBadge level={currentContract.riskLevel} />
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative" ref={templateSelectRef}>
            <button
              onClick={() => setShowTemplateSelect(!showTemplateSelect)}
              className="btn-secondary flex items-center gap-2"
              disabled={currentContract.status !== 'completed'}
            >
              <BookTemplate className="w-4 h-4" />
              范本比对
              <ChevronDown className="w-4 h-4" />
            </button>
            {showTemplateSelect && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-slate-200 z-20 overflow-hidden">
                <div className="p-3 border-b border-slate-100 space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="搜索范本..."
                      value={templateKeyword}
                      onChange={(e) => setTemplateKeyword(e.target.value)}
                      className="flex-1 px-3 py-1.5 text-sm border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                    />
                    <select
                      value={templateTypeFilter}
                      onChange={(e) => setTemplateTypeFilter(e.target.value as TemplateType | '')}
                      className="w-28 px-2 py-1.5 text-sm border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                    >
                      <option value="">全部类型</option>
                      {Object.entries(TemplateTypeLabels).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="max-h-64 overflow-auto">
                  {filteredTemplates.length === 0 ? (
                    <div className="p-8 text-center text-slate-500 text-sm">
                      暂无匹配的范本<br />
                      <button
                        onClick={() => {
                          setShowTemplateSelect(false);
                          navigate('/templates');
                        }}
                        className="text-primary-600 hover:underline mt-2"
                      >
                        前往范本库上传
                      </button>
                    </div>
                  ) : (
                    filteredTemplates.map((template) => (
                      <div
                        key={template.id}
                        onClick={() => setSelectedTemplateId(template.id)}
                        className={cn(
                          'px-4 py-3 border-b border-slate-100 cursor-pointer transition-colors',
                          selectedTemplateId === template.id
                            ? 'bg-primary-50'
                            : 'hover:bg-slate-50'
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-slate-800">{template.name}</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {TemplateTypeLabels[template.templateType]} · {template.clauses.length}条已分析条款
                            </p>
                          </div>
                          {selectedTemplateId === template.id && (
                            <CheckCircle2 className="w-4 h-4 text-primary-600" />
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="p-3 border-t border-slate-100 flex justify-end gap-2">
                  <button
                    onClick={() => setShowTemplateSelect(false)}
                    className="px-4 py-1.5 text-sm text-slate-600 hover:bg-slate-100 rounded"
                  >
                    取消
                  </button>
                  <button
                    onClick={handleCompare}
                    disabled={!selectedTemplateId || comparing}
                    className="px-4 py-1.5 text-sm bg-primary-600 text-white rounded hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                  >
                    {comparing && <Loader2 className="w-4 h-4 animate-spin" />}
                    {comparing ? '比对中...' : '开始比对'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={handleValidate}
            disabled={currentContract.status !== 'completed' || validating}
            className="btn-secondary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {validating ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckSquare className="w-4 h-4" />}
            {validating ? '校验中...' : '格式校验'}
          </button>

          <div className="relative" ref={exportMenuRef}>
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="btn-primary flex items-center gap-2"
              disabled={currentContract.status !== 'completed'}
            >
              <Download className="w-4 h-4" />
              导出报告
              <ChevronDown className="w-4 h-4" />
            </button>
            {showExportMenu && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-slate-200 py-2 z-10">
                <button
                  onClick={() => {
                    if (id) exportStandardPdf(id);
                    setShowExportMenu(false);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm hover:bg-slate-50 flex items-center gap-3 border-b border-slate-100"
                >
                  <FileDown className="w-4 h-4 text-primary-600" />
                  <div>
                    <p className="font-medium text-slate-800">标准PDF报告</p>
                    <p className="text-xs text-slate-500">专业排版，含页眉页脚水印</p>
                  </div>
                </button>
                <button
                  onClick={() => handleExport('pdf')}
                  className="w-full px-4 py-2.5 text-left text-sm hover:bg-slate-50 flex items-center gap-3 border-b border-slate-100"
                >
                  <FileText className="w-4 h-4 text-red-500" />
                  <div>
                    <p className="font-medium text-slate-800">简易PDF</p>
                    <p className="text-xs text-slate-500">快速导出，精简格式</p>
                  </div>
                </button>
                <button
                  onClick={() => handleExport('docx')}
                  className="w-full px-4 py-2.5 text-left text-sm hover:bg-slate-50 flex items-center gap-3"
                >
                  <FileText className="w-4 h-4 text-blue-500" />
                  <div>
                    <p className="font-medium text-slate-800">Word 文档</p>
                    <p className="text-xs text-slate-500">可编辑格式</p>
                  </div>
                </button>
              </div>
            )}
          </div>
          <button
            onClick={handleDelete}
            className="btn-danger flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            删除
          </button>
        </div>
      </div>

      {currentContract.status !== 'completed' && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-center gap-3">
          <Clock className="w-5 h-5 text-amber-600 animate-pulse" />
          <div>
            <p className="font-medium text-amber-800">
              {ContractStatusLabels[currentContract.status]}
            </p>
            <p className="text-sm text-amber-700">
              系统正在处理合同，请稍候...
            </p>
          </div>
        </div>
      )}

      {currentContract.status === 'completed' && currentAudit && (
        <>
          <div className="flex gap-2 border-b border-slate-200 flex-wrap">
            {[
              { key: 'summary', label: '审核摘要' },
              { key: 'clauses', label: '条款抽取' },
              { key: 'risks', label: '风险识别' },
              { key: 'comparison', label: '范本比对' },
              { key: 'validation', label: '格式校验' },
              { key: 'content', label: '合同原文' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as typeof activeTab)}
                className={cn(
                  'px-4 py-3 text-sm font-medium transition-colors border-b-2 -mb-px',
                  activeTab === tab.key
                    ? 'border-primary-600 text-primary-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                )}
              >
                {tab.label}
                {tab.key === 'risks' && currentAudit.risks.length > 0 && (
                  <span className="ml-2 px-2 py-0.5 text-xs bg-red-100 text-risk-high rounded-full">
                    {currentAudit.risks.length}
                  </span>
                )}
                {tab.key === 'comparison' && currentComparison && currentComparison.diffs.filter((d: any) => d.diffType !== 'consistent').length > 0 && (
                  <span className="ml-2 px-2 py-0.5 text-xs bg-amber-100 text-amber-700 rounded-full">
                    {currentComparison.diffs.filter((d: any) => d.diffType !== 'consistent').length}
                  </span>
                )}
                {tab.key === 'validation' && currentValidation && currentValidation.errors + currentValidation.warnings > 0 && (
                  <span className="ml-2 px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded-full">
                    {currentValidation.errors + currentValidation.warnings}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="animate-fade-in">
            {activeTab === 'summary' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                  <div className="card">
                    <h3 className="font-serif text-lg font-semibold text-slate-800 mb-4">
                      审核摘要
                    </h3>
                    <p className="text-slate-600 leading-relaxed">
                      {currentAudit.summary}
                    </p>
                  </div>

                  <div className="card">
                    <h3 className="font-serif text-lg font-semibold text-slate-800 mb-4">
                      风险统计
                    </h3>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="p-4 bg-red-50 rounded-lg text-center">
                        <AlertTriangle className="w-8 h-8 text-risk-high mx-auto mb-2" />
                        <p className="text-2xl font-bold text-risk-high font-mono">
                          {riskCounts.high}
                        </p>
                        <p className="text-sm text-slate-600">高风险</p>
                      </div>
                      <div className="p-4 bg-amber-50 rounded-lg text-center">
                        <AlertTriangle className="w-8 h-8 text-risk-medium mx-auto mb-2" />
                        <p className="text-2xl font-bold text-risk-medium font-mono">
                          {riskCounts.medium}
                        </p>
                        <p className="text-sm text-slate-600">中风险</p>
                      </div>
                      <div className="p-4 bg-green-50 rounded-lg text-center">
                        <CheckCircle2 className="w-8 h-8 text-risk-low mx-auto mb-2" />
                        <p className="text-2xl font-bold text-risk-low font-mono">
                          {riskCounts.low}
                        </p>
                        <p className="text-sm text-slate-600">低风险</p>
                      </div>
                    </div>
                  </div>

                  <div className="card">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-serif text-lg font-semibold text-slate-800">
                        审核员备注
                      </h3>
                      {!isEditing ? (
                        <button
                          onClick={() => setIsEditing(true)}
                          className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1"
                        >
                          <Edit3 className="w-4 h-4" />
                          编辑
                        </button>
                      ) : (
                        <div className="flex gap-2">
                          <button
                            onClick={() => setIsEditing(false)}
                            className="btn-secondary text-sm py-1 px-3"
                          >
                            取消
                          </button>
                          <button
                            onClick={handleSaveNotes}
                            className="btn-primary text-sm py-1 px-3 flex items-center gap-1"
                          >
                            <Save className="w-4 h-4" />
                            保存
                          </button>
                        </div>
                      )}
                    </div>
                    {isEditing ? (
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="请输入审核备注..."
                        className="input-field min-h-[120px] resize-y"
                      />
                    ) : (
                      <p className="text-slate-600 whitespace-pre-wrap">
                        {notes || '暂无审核备注'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="card bg-gradient-to-br from-primary-600 to-primary-700 text-white">
                    <h3 className="font-serif text-lg font-semibold mb-3">
                      总体评价
                    </h3>
                    <p className="text-primary-100 text-sm leading-relaxed">
                      {currentAudit.overallAssessment}
                    </p>
                  </div>

                  <div className="card">
                    <h3 className="font-serif text-lg font-semibold text-slate-800 mb-4">
                      基本信息
                    </h3>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-slate-500">审核时间</span>
                        <span className="text-slate-700">
                          {formatDateTime(currentAudit.generatedTime)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">风险等级</span>
                        <RiskBadge level={currentContract.riskLevel} />
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">抽取条款</span>
                        <span className="text-slate-700 font-mono">
                          {currentAudit.extractedClauses.length} 条
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">风险项</span>
                        <span className="text-slate-700 font-mono">
                          {currentAudit.risks.length} 项
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'clauses' && (
              <div className="space-y-6">
                {Object.entries(groupedClauses).map(([category, clauses], catIndex) => (
                  <div
                    key={category}
                    className="card animate-fade-in-up"
                    style={{ animationDelay: `${catIndex * 100}ms` }}
                  >
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                        {categoryIcon(category as ClauseCategory)}
                      </div>
                      <h3 className="font-serif text-lg font-semibold text-slate-800">
                        {ClauseCategoryLabels[category as ClauseCategory]}
                      </h3>
                      <span className="text-sm text-slate-500">
                        {clauses.length} 条
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-slate-200">
                            <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">
                              字段名称
                            </th>
                            <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">
                              抽取内容
                            </th>
                            <th className="text-left py-3 px-4 text-sm font-medium text-slate-600 w-28">
                              所在章节
                            </th>
                            <th className="text-right py-3 px-4 text-sm font-medium text-slate-600 w-32">
                              置信度
                            </th>
                            <th className="text-right py-3 px-4 text-sm font-medium text-slate-600 w-24">
                              页码
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {clauses.map((clause, idx) => (
                            <tr
                              key={clause.id}
                              className="border-b border-slate-100 hover:bg-slate-50"
                              style={{
                                animationDelay: `${catIndex * 100 + idx * 50}ms`,
                              }}
                            >
                              <td className="py-3 px-4 text-sm font-medium text-slate-700">
                                {clause.fieldName}
                              </td>
                              <td className="py-3 px-4 text-sm text-slate-600">
                                {clause.value}
                              </td>
                              <td className="py-3 px-4 text-sm text-slate-500 truncate max-w-[120px]" title={clause.sectionTitle}>
                                {clause.sectionTitle || '-'}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <span
                                  className={cn(
                                    'text-sm font-mono font-medium',
                                    getConfidenceColor(clause.confidence)
                                  )}
                                >
                                  {(clause.confidence * 100).toFixed(0)}%
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right text-sm text-slate-500 font-mono">
                                P{clause.pageNumber || '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}

                {Object.keys(groupedClauses).length === 0 && (
                  <div className="text-center py-12">
                    <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500">未提取到条款信息</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'risks' && (
              <div className="space-y-4">
                {currentAudit.risks.length === 0 ? (
                  <div className="card text-center py-12">
                    <CheckCircle2 className="w-16 h-16 text-risk-low mx-auto mb-4" />
                    <h3 className="font-serif text-xl font-semibold text-slate-800 mb-2">
                      未发现风险问题
                    </h3>
                    <p className="text-slate-500">
                      该合同条款较为完善，未检测到明显的法律风险
                    </p>
                  </div>
                ) : (
                  currentAudit.risks.map((risk, index) => (
                    <div
                      key={risk.id}
                      className="card animate-fade-in-up"
                      style={{ animationDelay: `${index * 100}ms` }}
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className={cn(
                            'w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0',
                            risk.severity === 'high'
                              ? 'bg-red-100'
                              : risk.severity === 'medium'
                              ? 'bg-amber-100'
                              : 'bg-green-100'
                          )}
                        >
                          {riskIcon(risk.severity)}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h4 className="font-semibold text-slate-800">
                              {risk.title}
                            </h4>
                            <RiskBadge level={risk.severity} />
                            <span className="text-xs text-slate-400">
                              {RiskTypeLabels[risk.riskType]}
                            </span>
                          </div>
                          <div className="space-y-3">
                            <div>
                              <p className="text-sm text-slate-500 mb-1">
                                风险描述
                              </p>
                              <p className="text-slate-600">{risk.description}</p>
                            </div>
                            <div>
                              <p className="text-sm text-slate-500 mb-1">
                                修改建议
                              </p>
                              <p className="text-primary-700">{risk.suggestion}</p>
                            </div>
                            {risk.pageNumber && (
                              <p className="text-xs text-slate-400 font-mono">
                                相关页码：P{risk.pageNumber}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'comparison' && (
              <div className="space-y-6">
                {!currentComparison ? (
                  <div className="card text-center py-16">
                    <BookTemplate className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                    <h3 className="font-serif text-xl font-semibold text-slate-800 mb-2">
                      尚未进行范本比对
                    </h3>
                    <p className="text-slate-500 mb-6">
                      点击上方「范本比对」按钮，选择标准合同范本进行比对
                    </p>
                    <button
                      onClick={() => setShowTemplateSelect(true)}
                      className="btn-primary inline-flex items-center gap-2"
                    >
                      <BookTemplate className="w-5 h-5" />
                      选择范本开始比对
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="card">
                      <div className="flex items-center justify-between mb-6">
                        <div>
                          <h3 className="font-serif text-lg font-semibold text-slate-800 mb-1">
                            与「{currentComparison.templateName}」比对结果
                          </h3>
                          <p className="text-sm text-slate-500">{currentComparison.overallAssessment}</p>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className="flex items-center gap-2">
                              <span className="text-3xl font-bold font-mono" style={{
                                color: currentComparison.consistencyScore >= 0.8 ? '#10b981' : currentComparison.consistencyScore >= 0.6 ? '#f59e0b' : '#ef4444'
                              }}>
                                {Math.round(currentComparison.consistencyScore * 100)}%
                              </span>
                              <span className="text-slate-500 text-sm">一致性</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="p-4 bg-green-50 rounded-lg text-center border border-green-100">
                          <CheckSquare className="w-6 h-6 text-green-600 mx-auto mb-2" />
                          <p className="text-2xl font-bold text-green-700">{currentComparison.matchedClauses}</p>
                          <p className="text-xs text-green-600">完全一致</p>
                        </div>
                        <div className="p-4 bg-amber-50 rounded-lg text-center border border-amber-100">
                          <AlertTriangle className="w-6 h-6 text-amber-600 mx-auto mb-2" />
                          <p className="text-2xl font-bold text-amber-700">{currentComparison.differentClauses}</p>
                          <p className="text-xs text-amber-600">内容差异</p>
                        </div>
                        <div className="p-4 bg-red-50 rounded-lg text-center border border-red-100">
                          <XSquare className="w-6 h-6 text-red-600 mx-auto mb-2" />
                          <p className="text-2xl font-bold text-red-700">{currentComparison.missingClauses}</p>
                          <p className="text-xs text-red-600">合同缺失</p>
                        </div>
                        <div className="p-4 bg-blue-50 rounded-lg text-center border border-blue-100">
                          <FileText className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                          <p className="text-2xl font-bold text-blue-700">{currentComparison.additionalClauses}</p>
                          <p className="text-xs text-blue-600">合同新增</p>
                        </div>
                      </div>
                    </div>

                    <div className="card">
                      <h3 className="font-serif text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                        <BarChart3 className="w-5 h-5 text-primary-600" />
                        差异详情
                      </h3>
                      <div className="space-y-3">
                        {currentComparison.diffs.map((diff: any, index: number) => {
                          const severityColor = diff.severity === 'high'
                            ? 'border-red-200 bg-red-50'
                            : diff.severity === 'medium'
                            ? 'border-amber-200 bg-amber-50'
                            : diff.severity === 'low'
                            ? 'border-blue-200 bg-blue-50'
                            : 'border-green-200 bg-green-50';

                          const typeIcon = diff.diffType === 'missing'
                            ? <XSquare className="w-4 h-4 text-red-600" />
                            : diff.diffType === 'added'
                            ? <FileText className="w-4 h-4 text-blue-600" />
                            : diff.diffType === 'different'
                            ? <AlertTriangle className="w-4 h-4 text-amber-600" />
                            : <CheckSquare className="w-4 h-4 text-green-600" />;

                          return (
                            <div
                              key={diff.id}
                              className={`p-4 rounded-lg border ${severityColor} animate-fade-in-up`}
                              style={{ animationDelay: `${index * 50}ms` }}
                            >
                              <div className="flex items-start gap-3">
                                {typeIcon}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="font-medium text-slate-800">
                                      {ClauseCategoryLabels[diff.clauseCategory]} - {diff.fieldName}
                                    </span>
                                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                                      diff.diffType === 'missing' ? 'bg-red-100 text-red-700' :
                                      diff.diffType === 'added' ? 'bg-blue-100 text-blue-700' :
                                      diff.diffType === 'different' ? 'bg-amber-100 text-amber-700' :
                                      'bg-green-100 text-green-700'
                                    }`}>
                                      {DiffTypeLabels[diff.diffType]}
                                    </span>
                                    {diff.severity !== 'none' && (
                                      <RiskBadge level={diff.severity} />
                                    )}
                                  </div>
                                  <p className="text-sm text-slate-600 mb-2">{diff.description}</p>
                                  {diff.templateValue && (
                                    <p className="text-xs text-slate-500 mb-1">
                                      <span className="font-medium">范本：</span>{diff.templateValue}
                                    </p>
                                  )}
                                  {diff.contractValue && (
                                    <p className="text-xs text-slate-500">
                                      <span className="font-medium">合同：</span>{diff.contractValue}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'validation' && (
              <div className="space-y-6">
                {!currentValidation ? (
                  <div className="card text-center py-16">
                    <CheckSquare className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                    <h3 className="font-serif text-xl font-semibold text-slate-800 mb-2">
                      尚未进行格式校验
                    </h3>
                    <p className="text-slate-500 mb-6">
                      点击上方「格式校验」按钮，对金额、日期等数据进行规范性检查
                    </p>
                    <button
                      onClick={handleValidate}
                      className="btn-primary inline-flex items-center gap-2"
                    >
                      <CheckSquare className="w-5 h-5" />
                      开始格式校验
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="card">
                      <div className="flex items-center justify-between mb-6">
                        <div>
                          <h3 className="font-serif text-lg font-semibold text-slate-800 mb-1">
                            格式规范校验结果
                          </h3>
                          <p className="text-sm text-slate-500">
                            对合同内金额、日期类数据进行格式规范性检查
                          </p>
                        </div>
                        <button
                          onClick={handleValidate}
                          disabled={validating}
                          className="btn-secondary flex items-center gap-2 disabled:opacity-50"
                        >
                          <RefreshCw className={`w-4 h-4 ${validating ? 'animate-spin' : ''}`} />
                          重新校验
                        </button>
                      </div>

                      {currentValidation.total === 0 ? (
                        <div className="text-center py-8">
                          <FileCheck2 className="w-12 h-12 text-green-500 mx-auto mb-3" />
                          <p className="text-green-700 font-medium">所有数据格式规范</p>
                          <p className="text-sm text-slate-500 mt-1">未发现格式问题</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-4 mb-6">
                          <div className={`p-4 rounded-lg text-center border ${
                            currentValidation.errors > 0 ? 'bg-red-50 border-red-200' : 'bg-slate-50 border-slate-200'
                          }`}>
                            <FileX2 className={`w-6 h-6 mx-auto mb-2 ${currentValidation.errors > 0 ? 'text-red-600' : 'text-slate-400'}`} />
                            <p className={`text-2xl font-bold ${currentValidation.errors > 0 ? 'text-red-700' : 'text-slate-500'}`}>
                              {currentValidation.errors}
                            </p>
                            <p className={`text-xs ${currentValidation.errors > 0 ? 'text-red-600' : 'text-slate-500'}`}>
                              格式错误
                            </p>
                          </div>
                          <div className={`p-4 rounded-lg text-center border ${
                            currentValidation.warnings > 0 ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200'
                          }`}>
                            <AlertCircle className={`w-6 h-6 mx-auto mb-2 ${currentValidation.warnings > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
                            <p className={`text-2xl font-bold ${currentValidation.warnings > 0 ? 'text-amber-700' : 'text-slate-500'}`}>
                              {currentValidation.warnings}
                            </p>
                            <p className={`text-xs ${currentValidation.warnings > 0 ? 'text-amber-600' : 'text-slate-500'}`}>
                              格式警告
                            </p>
                          </div>
                          <div className="p-4 bg-blue-50 rounded-lg text-center border border-blue-200">
                            <FileCheck2 className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                            <p className="text-2xl font-bold text-blue-700">{currentValidation.infos}</p>
                            <p className="text-xs text-blue-600">格式提示</p>
                          </div>
                        </div>
                      )}

                      {currentValidation.items.length > 0 && (
                        <div className="space-y-3">
                          {currentValidation.items.map((item: any, index: number) => {
                            const severityColor = item.severity === 'error'
                              ? 'border-red-200 bg-red-50'
                              : item.severity === 'warning'
                              ? 'border-amber-200 bg-amber-50'
                              : 'border-blue-200 bg-blue-50';

                            return (
                              <div
                                key={item.id}
                                className={`p-4 rounded-lg border ${severityColor} animate-fade-in-up`}
                                style={{ animationDelay: `${index * 50}ms` }}
                              >
                                <div className="flex items-start gap-3">
                                  {item.severity === 'error'
                                    ? <FileX2 className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                                    : item.severity === 'warning'
                                    ? <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                                    : <FileCheck2 className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                                  }
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                                      <span className="font-medium text-slate-800">{item.fieldName}</span>
                                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                                        item.severity === 'error' ? 'bg-red-100 text-red-700' :
                                        item.severity === 'warning' ? 'bg-amber-100 text-amber-700' :
                                        'bg-blue-100 text-blue-700'
                                      }`}>
                                        {ValidationSeverityLabels[item.severity]}
                                      </span>
                                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                        {item.category === 'amount' ? '金额' : item.category === 'date' ? '日期' : '其他'}
                                      </span>
                                    </div>
                                    <p className="text-sm text-slate-600 mb-2">{item.message}</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                                      <div>
                                        <span className="text-slate-500">实际内容：</span>
                                        <span className="text-slate-700 font-mono">{item.actualFormat}</span>
                                      </div>
                                      <div>
                                        <span className="text-slate-500">期望格式：</span>
                                        <span className="text-green-700 font-mono">{item.expectedFormat}</span>
                                      </div>
                                    </div>
                                    {item.suggestion && (
                                      <p className="text-xs text-primary-700 mt-2">
                                        💡 {item.suggestion}
                                      </p>
                                    )}
                                    {item.position && (
                                      <p className="text-xs text-slate-400 mt-1 font-mono">
                                        {item.position.sectionTitle && `章节：${item.position.sectionTitle}`}
                                        {item.position.pageNumber && ` · 页码：P${item.position.pageNumber}`}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'content' && (
              <div className="card">
                <h3 className="font-serif text-lg font-semibold text-slate-800 mb-4">
                  合同原文
                </h3>
                <div className="bg-slate-50 rounded-lg p-6 max-h-[600px] overflow-auto scrollbar-thin">
                  <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700 leading-relaxed">
                    {contractContent || '暂无合同内容展示'}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
