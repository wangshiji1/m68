import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  Eye,
  Download,
  Trash2,
  File,
} from 'lucide-react';
import RiskBadge from '../components/RiskBadge';
import { useContractStore } from '../store/useContractStore';
import type { Contract, ContractStatus, RiskLevel } from '../../shared/types';
import { ContractStatusLabels } from '../../shared/types';
import { cn } from '../lib/utils';

export default function History() {
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [riskFilter, setRiskFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const { contracts, total, pageSize, loading, fetchContracts, deleteContract, exportReport } =
    useContractStore();

  useEffect(() => {
    fetchContracts(page, statusFilter || undefined, keyword || undefined);
  }, [page, statusFilter, keyword, fetchContracts]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('确定要删除这份合同审核记录吗？此操作不可撤销。')) {
      await deleteContract(id);
      fetchContracts(page, statusFilter || undefined, keyword || undefined);
    }
  };

  const handleExport = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    exportReport(id, 'pdf');
  };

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

  const totalPages = Math.ceil(total / pageSize);

  const statusColor = (status: ContractStatus) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-risk-low';
      case 'failed':
        return 'bg-red-100 text-risk-high';
      case 'pending':
      case 'parsing':
      case 'analyzing':
        return 'bg-amber-100 text-risk-medium';
      default:
        return 'bg-slate-100 text-slate-600';
    }
  };

  const fileTypeIcon = (fileType: string) => {
    if (fileType === 'pdf') {
      return <span className="text-red-500 font-bold text-xs">PDF</span>;
    }
    return <span className="text-blue-500 font-bold text-xs">DOC</span>;
  };

  return (
    <div className="space-y-6">
      <div className="card animate-fade-in-up">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="搜索合同名称..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="input-field pl-10"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                'btn-secondary flex items-center gap-2',
                (statusFilter || riskFilter) && 'border-primary-500 text-primary-600'
              )}
            >
              <Filter className="w-4 h-4" />
              筛选
            </button>
            <button type="submit" className="btn-primary">
              搜索
            </button>
          </div>
        </form>

        {showFilters && (
          <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 animate-fade-in">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                审核状态
              </label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="input-field"
              >
                <option value="">全部状态</option>
                <option value="pending">待处理</option>
                <option value="parsing">解析中</option>
                <option value="analyzing">分析中</option>
                <option value="completed">已完成</option>
                <option value="failed">处理失败</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                风险等级
              </label>
              <select
                value={riskFilter}
                onChange={(e) => {
                  setRiskFilter(e.target.value);
                  setPage(1);
                }}
                className="input-field"
              >
                <option value="">全部等级</option>
                <option value="high">高风险</option>
                <option value="medium">中风险</option>
                <option value="low">低风险</option>
                <option value="none">无风险</option>
              </select>
            </div>
          </div>
        )}
      </div>

      <div className="card animate-fade-in-up" style={{ animationDelay: '100ms' }}>
        <div className="flex items-center justify-between mb-6">
          <h3 className="font-serif text-lg font-semibold text-slate-800">
            审核记录
            <span className="ml-2 text-sm font-normal text-slate-500">
              共 {total} 条记录
            </span>
          </h3>
        </div>

        {loading && contracts.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-pulse flex space-x-4 w-full max-w-2xl">
              <div className="flex-1 space-y-4 py-1">
                <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                <div className="h-4 bg-slate-200 rounded"></div>
                <div className="h-4 bg-slate-200 rounded w-5/6"></div>
              </div>
            </div>
          </div>
        ) : contracts.length === 0 ? (
          <div className="text-center py-16">
            <File className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="font-medium text-slate-700 mb-2">暂无审核记录</h3>
            <p className="text-slate-500 mb-4">还没有上传过合同进行审核</p>
            <button
              onClick={() => navigate('/')}
              className="btn-primary"
            >
              上传合同
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">
                    合同名称
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600 w-24">
                    类型
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600 w-28">
                    大小
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600 w-28">
                    状态
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600 w-28">
                    风险等级
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600 w-44">
                    上传时间
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-slate-600 w-36">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody>
                {contracts.map((contract, index) => {
                  const matchesRiskFilter = !riskFilter || contract.riskLevel === riskFilter;
                  if (!matchesRiskFilter) return null;

                  return (
                    <tr
                      key={contract.id}
                      className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors animate-slide-in"
                      style={{ animationDelay: `${index * 50}ms` }}
                      onClick={() => navigate(`/audit/${contract.id}`)}
                    >
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center">
                            <FileText className="w-5 h-5 text-slate-500" />
                          </div>
                          <div>
                            <p className="font-medium text-slate-800 truncate max-w-xs">
                              {contract.fileName}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center">
                          {fileTypeIcon(contract.fileType)}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-sm text-slate-600 font-mono">
                        {formatFileSize(contract.fileSize)}
                      </td>
                      <td className="py-4 px-4">
                        <span
                          className={cn(
                            'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
                            statusColor(contract.status)
                          )}
                        >
                          {ContractStatusLabels[contract.status]}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        {contract.status === 'completed' ? (
                          <RiskBadge level={contract.riskLevel} />
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-sm text-slate-500">
                        {formatDateTime(contract.uploadTime)}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/audit/${contract.id}`);
                            }}
                            className="p-2 text-slate-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                            title="查看详情"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {contract.status === 'completed' && (
                            <button
                              onClick={(e) => handleExport(contract.id, e)}
                              className="p-2 text-slate-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                              title="导出报告"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={(e) => handleDelete(contract.id, e)}
                            className="p-2 text-slate-500 hover:text-risk-high hover:bg-red-50 rounded-lg transition-colors"
                            title="删除"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-6 pt-6 border-t border-slate-200">
            <p className="text-sm text-slate-500">
              显示 {(page - 1) * pageSize + 1} -{' '}
              {Math.min(page * pageSize, total)} 条，共 {total} 条
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
                className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (page <= 3) {
                  pageNum = i + 1;
                } else if (page >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = page - 2 + i;
                }
                return (
                  <button
                    key={pageNum}
                    onClick={() => setPage(pageNum)}
                    className={cn(
                      'w-10 h-10 rounded-lg text-sm font-medium transition-colors',
                      page === pageNum
                        ? 'bg-primary-600 text-white'
                        : 'hover:bg-slate-100 text-slate-600'
                    )}
                  >
                    {pageNum}
                  </button>
                );
              })}
              <button
                onClick={() => setPage(page + 1)}
                disabled={page === totalPages}
                className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
