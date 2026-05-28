import { useState, useCallback, useRef } from 'react';
import { Upload, FileText, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { useContractStore } from '../store/useContractStore';
import { useNavigate } from 'react-router-dom';

interface FileUploadZoneProps {
  onUploadComplete?: (contractId: string) => void;
}

export default function FileUploadZone({ onUploadComplete }: FileUploadZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const { uploadContract, processingStatus, uploadProgress, error, resetUploadState, pollProcessingStatus } =
    useContractStore();

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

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

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);

      const file = e.dataTransfer.files[0];
      if (file && validateFile(file)) {
        setSelectedFile(file);
      }
    },
    []
  );

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && validateFile(file)) {
      setSelectedFile(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    let stopPolling: (() => void) | undefined;

    try {
      await uploadContract(selectedFile, (contractId) => {
        stopPolling = pollProcessingStatus(contractId, () => {
          onUploadComplete?.(contractId);
          navigate(`/audit/${contractId}`);
        });
      });
    } catch (error) {
      console.error('Upload failed:', error);
    }

    return () => {
      stopPolling?.();
    };
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const getStatusText = () => {
    switch (processingStatus) {
      case 'uploading':
        return `上传中 ${uploadProgress}%`;
      case 'processing':
        return 'AI 正在分析合同内容...';
      case 'completed':
        return '分析完成';
      case 'failed':
        return '分析失败';
      default:
        return '';
    }
  };

  if (processingStatus !== 'idle') {
    return (
      <div className="card animate-fade-in">
        <div className="flex flex-col items-center justify-center py-12">
          {processingStatus === 'uploading' && (
            <div className="w-20 h-20 relative mb-6">
              <svg className="w-full h-full transform -rotate-90">
                <circle cx="40" cy="40" r="36" fill="none" stroke="#e2e8f0" strokeWidth="8" />
                <circle
                  cx="40"
                  cy="40"
                  r="36"
                  fill="none"
                  stroke="#1e3a5f"
                  strokeWidth="8"
                  strokeDasharray={`${uploadProgress * 2.26} 226`}
                  strokeLinecap="round"
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xl font-bold text-primary-600">{uploadProgress}%</span>
              </div>
            </div>
          )}

          {processingStatus === 'processing' && (
            <div className="mb-6 relative">
              <div className="w-20 h-20 border-4 border-primary-100 border-t-primary-600 rounded-full animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center">
                <FileText className="w-8 h-8 text-primary-600" />
              </div>
            </div>
          )}

          {processingStatus === 'completed' && (
            <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mb-6 animate-bounce-in">
              <CheckCircle2 className="w-12 h-12 text-risk-low" />
            </div>
          )}

          {processingStatus === 'failed' && (
            <div className="w-20 h-20 rounded-full bg-red-100 flex items-center justify-center mb-6">
              <AlertCircle className="w-12 h-12 text-risk-high" />
            </div>
          )}

          <p className="text-lg font-medium text-slate-700 mb-2">{getStatusText()}</p>

          {processingStatus === 'processing' && (
            <p className="text-sm text-slate-500 text-center max-w-md">
              正在提取合同核心条款，识别潜在风险，请稍候...
            </p>
          )}

          {error && <p className="text-sm text-risk-high mt-2">{error}</p>}

          {processingStatus === 'failed' && (
            <button onClick={resetUploadState} className="btn-primary mt-6">
              重新上传
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="card animate-fade-in-up">
      <div
        className={cn(
          'border-2 border-dashed rounded-xl p-12 text-center transition-all duration-200 cursor-pointer',
          isDragOver
            ? 'border-primary-500 bg-primary-50'
            : 'border-slate-300 hover:border-primary-400 hover:bg-slate-50'
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.doc"
          onChange={handleFileSelect}
          className="hidden"
        />

        {selectedFile ? (
          <div className="space-y-4">
            <div className="w-16 h-16 mx-auto bg-primary-100 rounded-xl flex items-center justify-center">
              <FileText className="w-8 h-8 text-primary-600" />
            </div>
            <div>
              <p className="font-medium text-slate-800">{selectedFile.name}</p>
              <p className="text-sm text-slate-500">{formatFileSize(selectedFile.size)}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="w-20 h-20 mx-auto bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl flex items-center justify-center shadow-lg">
              <Upload className="w-10 h-10 text-white" />
            </div>
            <div>
              <p className="text-lg font-medium text-slate-800 mb-2">拖拽文件到此处，或点击选择</p>
              <p className="text-sm text-slate-500">支持 PDF、DOC、DOCX 格式，单个文件不超过 50MB</p>
            </div>
          </div>
        )}
      </div>

      {selectedFile && (
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setSelectedFile(null);
            }}
            className="btn-secondary"
          >
            取消
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleUpload();
            }}
            className="btn-primary"
          >
            开始审核
          </button>
        </div>
      )}
    </div>
  );
}
