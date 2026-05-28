import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Upload,
  FileText,
  History,
  Shield,
  Menu,
  X,
  Scale,
  BookTemplate,
} from 'lucide-react';
import { cn } from '../lib/utils';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const navItems = [
    { path: '/', label: '合同审核', icon: Upload },
    { path: '/templates', label: '范本库', icon: BookTemplate },
    { path: '/history', label: '历史记录', icon: History },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 bg-primary-600 text-white transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex flex-col h-full">
          <div className="p-6 border-b border-primary-500">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <Scale className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-serif text-xl font-bold">智能合同审核</h1>
                <p className="text-xs text-primary-200">AI 驱动 · 专业高效</p>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-4 space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.path === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.path);

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200',
                    isActive
                      ? 'bg-white/20 text-white shadow-lg'
                      : 'text-primary-100 hover:bg-white/10 hover:text-white'
                  )}
                >
                  <Icon className="w-5 h-5" />
                  <span className="font-medium">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="p-4 border-t border-primary-500">
            <div className="bg-white/10 rounded-lg p-4">
              <div className="flex items-center gap-3 mb-3">
                <Shield className="w-5 h-5 text-primary-200" />
                <span className="text-sm font-medium">数据安全保障</span>
              </div>
              <p className="text-xs text-primary-200 leading-relaxed">
                合同数据全程加密存储，符合数据安全规范，保障您的商业秘密安全。
              </p>
            </div>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                {sidebarOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
              <div>
                <h2 className="font-serif text-xl font-semibold text-slate-800">
                  {location.pathname === '/' ? '合同智能审核' : location.pathname === '/templates' ? '合同范本库' : '历史记录'}
                </h2>
                <p className="text-sm text-slate-500">
                  {location.pathname === '/'
                    ? '上传合同，AI 自动识别风险'
                    : location.pathname === '/templates'
                    ? '管理标准合同范本，用于合同比对审核'
                    : '查看已审核的合同记录'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden md:flex items-center gap-2 px-3 py-2 bg-slate-100 rounded-lg">
                <FileText className="w-4 h-4 text-slate-500" />
                <span className="text-sm text-slate-600">支持 PDF、Word 格式</span>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
