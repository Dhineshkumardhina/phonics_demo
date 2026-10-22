import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { 
  Shield, Search, Filter, RefreshCw, AlertCircle, 
  Calendar, CheckCircle2, AlertTriangle, Eye, X, 
  Clock, User, Laptop, Database, Lock, ChevronLeft, ChevronRight,
  ShieldAlert, ShieldCheck, Trash2
} from 'lucide-react';
import { useAuth } from '../../app/providers';
import { AuditService } from '../../services/auditService';
import type { 
  AuditLogItem, 
  AuditLogQueryParams, 
  AuditStats 
} from '../../services/auditService';

export const AdminAuditLogs: React.FC = () => {
  const { user } = useAuth();

  // State: Data
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [stats, setStats] = useState<AuditStats | null>(null);
  const [availableActions, setAvailableActions] = useState<string[]>([]);
  const [availableEntities, setAvailableEntities] = useState<string[]>([]);

  // State: Filters
  const [search, setSearch] = useState<string>('');
  const [selectedAction, setSelectedAction] = useState<string>('');
  const [selectedEntity, setSelectedEntity] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // State: Pagination
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(25);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);

  // State: UI status
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // State: Modal for detailed JSON inspection
  const [inspectedLog, setInspectedLog] = useState<AuditLogItem | null>(null);

  // Fetch audit logs from backend API
  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params: AuditLogQueryParams = {
        page,
        limit,
      };

      if (search.trim()) params.search = search.trim();
      if (selectedAction) params.action = selectedAction;
      if (selectedEntity) params.entityType = selectedEntity;
      if (startDate) params.startDate = new Date(startDate).toISOString();
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        params.endDate = e.toISOString();
      }

      const res = await AuditService.getAuditLogs(params);
      setLogs(res.data);
      setTotalCount(res.pagination.total);
      setTotalPages(res.pagination.totalPages);

      if (res.filters) {
        if (res.filters.actions) setAvailableActions(res.filters.actions);
        if (res.filters.entityTypes) setAvailableEntities(res.filters.entityTypes);
      }
    } catch (err: any) {
      console.error('Failed to load audit logs:', err);
      const msg = err.response?.data?.message || err.message || 'Failed to fetch audit log trail';
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, limit, search, selectedAction, selectedEntity, startDate, endDate]);

  // Fetch summary stats
  const fetchStats = useCallback(async () => {
    try {
      const s = await AuditService.getAuditStats();
      setStats(s);
    } catch (err) {
      console.warn('Could not load audit stats:', err);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchLogs(), fetchStats()]);
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedAction('');
    setSelectedEntity('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const handleDeleteLog = async (id: string, actionName?: string) => {
    if (!window.confirm(`Are you sure you want to delete this audit log entry (${actionName || id})?`)) {
      return;
    }
    try {
      await AuditService.deleteAuditLog(id);
      setLogs((prev) => prev.filter((l) => l.id !== id));
      setTotalCount((prev) => Math.max(0, prev - 1));
      fetchStats();
    } catch (err: any) {
      alert(err.message || 'Failed to delete audit log');
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Are you sure you want to permanently delete ALL audit logs? This cannot be undone.')) {
      return;
    }
    try {
      setLoading(true);
      await AuditService.clearAllAuditLogs();
      setLogs([]);
      setTotalCount(0);
      setTotalPages(1);
      fetchStats();
      alert('All audit logs have been successfully deleted.');
    } catch (err: any) {
      alert(err.message || 'Failed to clear audit logs');
    } finally {
      setLoading(false);
    }
  };

  // ADMIN or SUPER_ADMIN role guard
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  if (!isAdmin) {
    return (
      <div className="p-8 max-w-2xl mx-auto text-center space-y-4">
        <div className="w-16 h-16 bg-red-50 text-red-600 rounded-3xl flex items-center justify-center mx-auto shadow-inner">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-black text-slate-900">Restricted Security Area</h2>
        <p className="text-sm text-slate-500 leading-relaxed">
          The audit log system and trails are restricted to authorized Administrators only.
        </p>
      </div>
    );
  }

  // Action badge color styling helper
  const getActionBadgeStyle = (action: string) => {
    if (action.includes('FAILED') || action.includes('DELETE') || action.includes('CANCEL')) {
      return 'bg-red-100 text-red-800 border-red-200';
    }
    if (action.includes('LOGIN') || action.includes('AUTH') || action.includes('PASSWORD')) {
      return 'bg-blue-100 text-blue-800 border-blue-200';
    }
    if (action.includes('PAYMENT') || action.includes('REFUND')) {
      return action.includes('REFUND') 
        ? 'bg-amber-100 text-amber-800 border-amber-200' 
        : 'bg-emerald-100 text-emerald-800 border-emerald-200';
    }
    if (action.includes('LIVE_CLASS')) {
      return 'bg-indigo-100 text-indigo-800 border-indigo-200';
    }
    if (action.includes('COURSE') || action.includes('LESSON')) {
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    }
    if (action.includes('ATTENDANCE')) {
      return 'bg-teal-100 text-teal-800 border-teal-200';
    }
    if (action.includes('GRADED') || action.includes('ASSIGNMENT')) {
      return 'bg-sky-100 text-sky-800 border-sky-200';
    }
    return 'bg-slate-100 text-slate-800 border-slate-200';
  };

  return (
    <div className="space-y-6">
      
      {/* Top Banner */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <Shield className="w-6 h-6 text-brand-navy" />
              Security Audit Logs
            </h1>
          </div>
          <p className="text-sm text-slate-500 font-medium">
            Audit trails of authentication, administrative role changes, course management, live classes, payments, and system operations.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            onClick={handleClearAll}
            disabled={loading || logs.length === 0}
            variant="outline"
            className="text-xs font-bold text-rose-600 border-rose-200 hover:bg-rose-50 rounded-xl gap-1.5 cursor-pointer shadow-xs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All Logs
          </Button>
          <Button
            onClick={handleRefresh}
            disabled={loading || refreshing}
            variant="outline"
            className="text-xs font-bold text-slate-700 border-slate-300 hover:bg-slate-50 rounded-xl gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh Logs'}
          </Button>
        </div>
      </div>

      {/* Security Overview Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
            <Card.Content className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Audit Events</p>
                <p className="text-2xl font-black text-slate-900 mt-1">{stats.totalEvents.toLocaleString()}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Recorded system actions</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-brand-navy shadow-inner">
                <Database className="w-6 h-6" />
              </div>
            </Card.Content>
          </Card>

          <Card className="border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
            <Card.Content className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Today's Activity</p>
                <p className="text-2xl font-black text-blue-700 mt-1">{stats.todayEvents.toLocaleString()}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Events in past 24 hours</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 shadow-inner">
                <Clock className="w-6 h-6" />
              </div>
            </Card.Content>
          </Card>

          <Card className="border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
            <Card.Content className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Successful Logins</p>
                <p className="text-2xl font-black text-emerald-700 mt-1">{stats.recentLoginsToday.toLocaleString()}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Authenticated sessions today</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 shadow-inner">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </Card.Content>
          </Card>

          <Card className={`border shadow-sm hover:shadow-md transition-shadow ${stats.failedLoginsToday > 0 ? 'border-red-200 bg-red-50/20' : 'border-slate-200/80'}`}>
            <Card.Content className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Failed Logins Today</p>
                <p className={`text-2xl font-black mt-1 ${stats.failedLoginsToday > 0 ? 'text-red-700' : 'text-slate-700'}`}>
                  {stats.failedLoginsToday.toLocaleString()}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">Security alerts</p>
              </div>
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner ${
                stats.failedLoginsToday > 0 ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-500'
              }`}>
                <AlertTriangle className="w-6 h-6" />
              </div>
            </Card.Content>
          </Card>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          
          {/* Keyword Search */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search user name, email, action, ID, or IP..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-brand-navy/20"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Action Filter */}
          <div>
            <select
              value={selectedAction}
              onChange={(e) => {
                setSelectedAction(e.target.value);
                setPage(1);
              }}
              className="w-full py-2.5 px-3 rounded-xl border border-slate-200 font-medium bg-white focus:outline-none focus:ring-2 focus:ring-brand-navy/20"
            >
              <option value="">All Actions ({availableActions.length})</option>
              {availableActions.map((act) => (
                <option key={act} value={act}>{act}</option>
              ))}
            </select>
          </div>

          {/* Entity Type Filter */}
          <div>
            <select
              value={selectedEntity}
              onChange={(e) => {
                setSelectedEntity(e.target.value);
                setPage(1);
              }}
              className="w-full py-2.5 px-3 rounded-xl border border-slate-200 font-medium bg-white focus:outline-none focus:ring-2 focus:ring-brand-navy/20"
            >
              <option value="">All Entity Types ({availableEntities.length})</option>
              {availableEntities.map((ent) => (
                <option key={ent} value={ent}>{ent}</option>
              ))}
            </select>
          </div>

          {/* Date Filter Quick Reset */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={handleResetFilters}
              className="w-full text-xs font-bold text-slate-600 border-slate-300 hover:bg-slate-50 rounded-xl"
            >
              <Filter className="w-3.5 h-3.5 mr-1" />
              Reset Filters
            </Button>
          </div>

        </div>

        {/* Date Range Inputs */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
          <span className="font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" /> Date Range:
          </span>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">From</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-brand-navy"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">To</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-brand-navy"
            />
          </div>
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setPage(1);
              }}
              className="text-xs text-brand-blue font-bold hover:underline"
            >
              Clear Dates
            </button>
          )}
        </div>
      </div>

      {/* Error Alert Banner */}
      {error && (
        <div className="bg-red-50 border border-red-200 p-4 rounded-2xl flex items-center justify-between text-red-800">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <div>
              <p className="text-sm font-bold">Failed to load audit logs</p>
              <p className="text-xs text-red-600">{error}</p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={fetchLogs}
            className="text-xs border-red-300 text-red-700 hover:bg-red-100 rounded-xl"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Audit Log Table */}
      <Card>
        <Card.Header className="border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div>
            <Card.Title className="text-base font-extrabold flex items-center gap-2">
              Audit Event Log Stream
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {totalCount} total entries
              </span>
            </Card.Title>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing page {page} of {totalPages} ({limit} per page)
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">Rows:</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(parseInt(e.target.value, 10));
                setPage(1);
              }}
              className="py-1 px-2 rounded-lg border border-slate-200 bg-white font-bold"
            >
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </div>
        </Card.Header>

        <Card.Content className="p-0 overflow-x-auto">
          {loading && logs.length === 0 ? (
            <div className="p-8 space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-12 bg-slate-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-800 text-base">No Audit Records Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                No events match your current filter parameters. Try clearing the search keyword or selecting a different date range.
              </p>
              <Button
                size="sm"
                onClick={handleResetFilters}
                className="bg-brand-navy text-white hover:bg-brand-navy/90 text-xs font-bold rounded-xl mt-2"
              >
                Reset All Filters
              </Button>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">IP &amp; Client</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const logDate = new Date(log.timestamp);
                  return (
                    <tr 
                      key={log.id} 
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      onClick={() => setInspectedLog(log)}
                    >
                      {/* Timestamp */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-bold text-slate-900">
                          {logDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {logDate.toLocaleDateString()}
                        </p>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2.5 py-1 rounded-lg font-bold border text-[11px] ${getActionBadgeStyle(log.action)}`}>
                          {log.action}
                        </span>
                      </td>

                      {/* Entity */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-bold text-slate-800">{log.entityType}</p>
                        {log.entityId && (
                          <p className="text-[10px] text-slate-400 font-mono truncate max-w-[140px]" title={log.entityId}>
                            ID: {log.entityId}
                          </p>
                        )}
                      </td>

                      {/* Actor */}
                      <td className="py-3 px-4">
                        {log.actor ? (
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-brand-navy/10 text-brand-navy font-bold flex items-center justify-center shrink-0 text-xs">
                              {log.actor.name.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate max-w-[140px]">{log.actor.name}</p>
                              <div className="flex items-center gap-1">
                                <span className="text-[10px] text-slate-400 truncate max-w-[110px]">{log.actor.email}</span>
                                <span className="text-[9px] bg-slate-100 text-slate-600 px-1 py-0.2 rounded font-bold uppercase">
                                  {log.actor.role}
                                </span>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-slate-500">
                            <User className="w-3.5 h-3.5 text-slate-400" />
                            <span className="font-medium text-[11px]">System / Unauthenticated</span>
                          </div>
                        )}
                      </td>

                      {/* IP & Client */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <Laptop className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="font-mono text-slate-700 text-[11px]">
                            {log.ipAddress || 'Internal'}
                          </span>
                        </div>
                        {log.userAgent && (
                          <p className="text-[10px] text-slate-400 truncate max-w-[160px]" title={log.userAgent}>
                            {log.userAgent}
                          </p>
                        )}
                      </td>

                      {/* Actions: View & Delete */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInspectedLog(log);
                            }}
                            className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-bold text-brand-blue bg-blue-50/80 hover:bg-brand-navy hover:text-white border border-blue-200 rounded-xl transition-all cursor-pointer shadow-2xs"
                          >
                            <Eye className="w-3.5 h-3.5" /> View
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteLog(log.id, log.action);
                            }}
                            className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-600 hover:text-white border border-rose-200 rounded-xl transition-all cursor-pointer shadow-2xs"
                            title="Delete this log"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card.Content>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <Card.Footer className="bg-slate-50 border-t border-slate-100 p-4 flex flex-col sm:flex-row justify-between items-center gap-3">
            <p className="text-xs text-slate-500 font-medium">
              Showing entries {(page - 1) * limit + 1} to {Math.min(page * limit, totalCount)} of {totalCount}
            </p>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 px-3 rounded-lg text-xs"
              >
                <ChevronLeft className="w-3.5 h-3.5 mr-1" /> Previous
              </Button>

              <span className="text-xs font-bold text-slate-700 px-2">
                Page {page} of {totalPages}
              </span>

              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 px-3 rounded-lg text-xs"
              >
                Next <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </Card.Footer>
        )}
      </Card>

      {/* Audit Detail Modal */}
      {inspectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center p-6 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-brand-navy text-white flex items-center justify-center shadow-md">
                  <Shield className="w-5 h-5 text-brand-yellow" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base">Audit Log Record Details</h3>
                  <p className="text-xs text-slate-500 font-mono">ID: {inspectedLog.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedLog(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              
              {/* Event Attributes Grid */}
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div>
                  <p className="text-slate-400 font-bold uppercase text-[10px]">Action</p>
                  <p className={`font-bold mt-0.5 inline-block px-2 py-0.5 rounded-lg border text-xs ${getActionBadgeStyle(inspectedLog.action)}`}>
                    {inspectedLog.action}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 font-bold uppercase text-[10px]">Timestamp</p>
                  <p className="font-bold text-slate-800 mt-0.5">
                    {new Date(inspectedLog.timestamp).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 font-bold uppercase text-[10px]">Entity Type &amp; ID</p>
                  <p className="font-bold text-slate-800 mt-0.5">
                    {inspectedLog.entityType} {inspectedLog.entityId ? `(${inspectedLog.entityId})` : ''}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 font-bold uppercase text-[10px]">Client IP Address</p>
                  <p className="font-bold text-slate-800 font-mono mt-0.5">
                    {inspectedLog.ipAddress || 'Internal / Direct'}
                  </p>
                </div>
              </div>

              {/* Actor Details */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <p className="text-slate-400 font-bold uppercase text-[10px] mb-2">Actor (Initiator)</p>
                {inspectedLog.actor ? (
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-brand-navy text-white font-bold flex items-center justify-center">
                      {inspectedLog.actor.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-bold text-slate-900">{inspectedLog.actor.name}</p>
                      <p className="text-slate-500">{inspectedLog.actor.email} • Role: <strong className="text-brand-navy">{inspectedLog.actor.role}</strong></p>
                      <p className="text-[10px] text-slate-400 font-mono">User ID: {inspectedLog.actorUserId}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500 font-medium">Unauthenticated / System Call (User ID: {inspectedLog.actorUserId || 'None'})</p>
                )}
              </div>

              {/* User Agent */}
              {inspectedLog.userAgent && (
                <div>
                  <p className="text-slate-400 font-bold uppercase text-[10px] mb-1">User Agent (Client Application)</p>
                  <p className="font-mono text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100 break-all text-[11px]">
                    {inspectedLog.userAgent}
                  </p>
                </div>
              )}

              {/* Metadata / Details JSON */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <p className="text-slate-400 font-bold uppercase text-[10px]">Metadata &amp; Parameters</p>
                  <span className="text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full font-bold">
                    Scrubbed Clean (No Secrets)
                  </span>
                </div>
                <pre className="bg-slate-900 text-slate-100 p-4 rounded-2xl font-mono text-[11px] overflow-x-auto max-h-60 leading-relaxed">
                  {JSON.stringify(inspectedLog.metadata || inspectedLog.details || {}, null, 2)}
                </pre>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
              <Button
                variant="outline"
                onClick={() => {
                  const logId = inspectedLog.id;
                  const logAction = inspectedLog.action;
                  setInspectedLog(null);
                  handleDeleteLog(logId, logAction);
                }}
                className="text-xs font-bold text-rose-600 border-rose-200 hover:bg-rose-50 rounded-xl gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Entry
              </Button>
              <Button
                onClick={() => setInspectedLog(null)}
                className="bg-brand-navy text-white hover:bg-brand-navy/90 text-xs font-bold rounded-xl px-5 cursor-pointer"
              >
                Close Record
              </Button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
