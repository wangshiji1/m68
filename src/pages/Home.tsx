import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Clock, AlertTriangle, Gauge, ChevronRight, File } from 'lucide-react';
import StatCard from '../components/StatCard';
import FileUploadZone from '../components/FileUploadZone';
import RiskBadge from '../components/RiskBadge';
import { useContractStore } from '../store/useContractStore';
import type { Contract } from '../../shared/types';
import { ContractStatusLabels } from '../../shared/types';

export default function Home() {
  const navigate = useNavigate();
  const { statistics, fetchStatistics, contracts, fetchContracts, loading } = useContractStore();
  const [recentContracts, setRecentContracts] = useState<Contract[]>([]);

  useEffect(() => {
    fetchStatistics();
    fetchContracts(1);
  }, [fetchStatistics, fetchContracts]);

  useEffect(() => {
    setRecentContracts(contracts.slice(0, 5));
  }, [contracts]);

  const formatDateTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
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

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="今日审核"
          value={statistics?.todayCount || 0}
          icon={FileText}
          color="blue"
          delay={0}
        />
        <StatCard
          title="待处理"
          value={statistics?.pendingCount || 0}
          icon={Clock}
          color="orange"
          delay={100}
        />
        <StatCard
          title="高风险预警"
          value={statistics?.riskCount || 0}
          icon={AlertTriangle}
          color="red"
          delay={200}
        />
        <StatCard
          title="平均审核时长"
          value={`${statistics?.avgDuration || 0}s`}
          icon={Gauge}
          color="green"
          delay={300}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <FileUploadZone />

          <div className="card animate-fade-in-up" style={{ animationDelay: '400ms' }}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-serif text-lg font-semibold text-slate-800">最近审核</h3>
              <button
                onClick={() => navigate('/history')}
                className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1 transition-colors"
              >
                查看全部
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {loading && recentContracts.length === 0 ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-pulse flex space-x-4">
                  <div className="flex-1 space-y-4 py-1">
                    <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                    <div className="h-4 bg-slate-200 rounded"></div>
                  </div>
                </div>
              </div>
            ) : recentContracts.length === 0 ? (
              <div className="text-center py-12">
                <File className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">暂无审核记录</p>
                <p className="text-sm text-slate-400 mt-1">上传合同开始智能审核</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentContracts.map((contract, index) => (
                  <div
                    key={contract.id}
                    className="flex items-center justify-between p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer animate-slide-in"
                    style={{ animationDelay: `${500 + index * 100}ms` }}
                    onClick={() => navigate(`/audit/${contract.id}`)}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                        <FileText className="w-5 h-5 text-primary-600" />
                      </div>
                      <div>
                        <p className="font-medium text-slate-800 truncate max-w-xs">
                          {contract.fileName}
                        </p>
                        <p className="text-sm text-slate-500">
                          {formatFileSize(contract.fileSize)} · {formatDateTime(contract.uploadTime)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-500 hidden sm:inline">
                        {ContractStatusLabels[contract.status]}
                      </span>
                      {contract.status === 'completed' && (
                        <RiskBadge level={contract.riskLevel} />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="card animate-fade-in-up" style={{ animationDelay: '200ms' }}>
            <h3 className="font-serif text-lg font-semibold text-slate-800 mb-4">审核功能</h3>
            <div className="space-y-4">
              <div className="flex gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <FileText className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <p className="font-medium text-slate-700 text-sm">条款自动提取</p>
                  <p className="text-xs text-slate-500">自动识别甲乙双方、金额、期限等核心条款</p>
                </div>
              </div>
              <div className="flex gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors">
                <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                </div>
                <div>
                  <p className="font-medium text-slate-700 text-sm">风险智能识别</p>
                  <p className="text-xs text-slate-500">检测条款缺失、权责不对等、表述模糊等问题</p>
                </div>
              </div>
              <div className="flex gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <File className="w-4 h-4 text-green-600" />
                </div>
                <div>
                  <p className="font-medium text-slate-700 text-sm">报告一键导出</p>
                  <p className="text-xs text-slate-500">支持 PDF、Word 格式专业审核报告</p>
                </div>
              </div>
            </div>
          </div>

          <div className="card animate-fade-in-up" style={{ animationDelay: '300ms' }}>
            <h3 className="font-serif text-lg font-semibold text-slate-800 mb-4">支持格式</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 bg-red-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-red-600 mb-1">PDF</div>
                <p className="text-xs text-slate-500">.pdf 格式</p>
              </div>
              <div className="p-4 bg-blue-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-blue-600 mb-1">Word</div>
                <p className="text-xs text-slate-500">.doc/.docx 格式</p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-primary-600 to-primary-700 rounded-xl p-6 text-white animate-fade-in-up" style={{ animationDelay: '400ms' }}>
            <h3 className="font-serif text-lg font-semibold mb-2">AI 驱动审核</h3>
            <p className="text-sm text-primary-100 mb-4">
              基于大语言模型，智能理解合同语义，提供专业的法律风险评估建议。
            </p>
            <div className="flex items-center gap-2 text-xs text-primary-200">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              系统运行正常
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
