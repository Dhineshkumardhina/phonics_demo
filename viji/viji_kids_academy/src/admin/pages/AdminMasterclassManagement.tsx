import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { 
  BookOpen, Users, MessageSquare, Search, Download, Plus, DollarSign, 
  Gift, GraduationCap, Trash2
} from 'lucide-react';
import type { 
  MasterclassRegistration, MasterclassModule, MasterclassInfo, MasterclassRegistrationStatus,
  AdvancedTopic, TakeAwayMaterial, MaterialCategory 
} from '../../types/phonics.types';
import { PhonicsService, getWhatsAppLink } from '../../services/phonicsService';
import { ResourceService } from '../../services/resourceService';

export const AdminMasterclassManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'REGISTRATIONS' | 'MODULES' | 'ADVANCED' | 'MATERIALS' | 'PRICING'>('REGISTRATIONS');
  
  // Data states - Instant hydration for 0ms initial load
  const [registrations, setRegistrations] = useState<MasterclassRegistration[]>(() => PhonicsService.getMasterclassRegistrations());
  const [modules, setModules] = useState<MasterclassModule[]>(() => PhonicsService.getMasterclassModules());
  const [advancedTopics, setAdvancedTopics] = useState<AdvancedTopic[]>(() => PhonicsService.getAdvancedTopics());
  const [takeawayMaterials, setTakeawayMaterials] = useState<TakeAwayMaterial[]>(() => PhonicsService.getTakeawayMaterials());
  const [info, setInfo] = useState<MasterclassInfo>(() => PhonicsService.getMasterclassInfo());

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // New item form states
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicDesc, setNewTopicDesc] = useState('');

  const [newMatTitle, setNewMatTitle] = useState('');
  const [newMatCategory, setNewMatCategory] = useState<MaterialCategory>('PDF');
  const [newMatQuantity, setNewMatQuantity] = useState('');
  const [newMatDesc, setNewMatDesc] = useState('');
  const [newMatFileUrl, setNewMatFileUrl] = useState('');

  // Info edit state
  const [baseFee, setBaseFee] = useState<number>(info.baseFee);
  const [gstPercentage, setGstPercentage] = useState<number>(info.gstPercentage);
  const [duration, setDuration] = useState<string>(info.duration || '10 Days');
  const [sessionDuration, setSessionDuration] = useState<string>(info.sessionDuration || '1 hour session');
  const [timing, setTiming] = useState<string>(info.timing || '7:00 PM – 8:00 PM IST');

  const refreshData = async () => {
    try {
      const apiRegs = await PhonicsService.fetchMasterclassRegistrations();
      setRegistrations(apiRegs);
    } catch {
      setRegistrations(PhonicsService.getMasterclassRegistrations());
    }
    setModules(PhonicsService.getMasterclassModules());
    setAdvancedTopics(PhonicsService.getAdvancedTopics());
    setTakeawayMaterials(PhonicsService.getTakeawayMaterials());
    const mcInfo = PhonicsService.getMasterclassInfo();
    setInfo(mcInfo);
    setBaseFee(mcInfo.baseFee);
    setGstPercentage(mcInfo.gstPercentage);
    setDuration(mcInfo.duration || '10 Days');
    setSessionDuration(mcInfo.sessionDuration || '1 hour session');
    setTiming(mcInfo.timing || '7:00 PM – 8:00 PM IST');
  };

  useEffect(() => {
    refreshData();
  }, []);

  const handleStatusChange = (id: string, status: MasterclassRegistrationStatus) => {
    PhonicsService.updateMasterclassRegistrationStatus(id, status);
    refreshData();
  };

  const handleDeleteRegistration = async (id: string, name: string) => {
    if (!window.confirm(`Delete registration for "${name}"?`)) return;
    await PhonicsService.deleteMasterclassRegistration(id);
    refreshData();
  };

  const handleAddAdvancedTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicTitle.trim()) return;
    const topics = [...advancedTopics];
    const newTopic: AdvancedTopic = {
      id: 'adv-' + Date.now(),
      topicNumber: topics.length + 1,
      title: newTopicTitle,
      description: newTopicDesc,
      isActive: true
    };
    topics.push(newTopic);
    PhonicsService.saveAdvancedTopics(topics);
    setNewTopicTitle('');
    setNewTopicDesc('');
    refreshData();
  };

  const handleToggleTopicActive = (id: string) => {
    const topics = [...advancedTopics];
    const item = topics.find(t => t.id === id);
    if (item) {
      item.isActive = !item.isActive;
      PhonicsService.saveAdvancedTopics(topics);
      refreshData();
    }
  };

  const handleAddMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMatTitle.trim()) return;
    const mats = [...takeawayMaterials];
    const newMat: TakeAwayMaterial = {
      id: 'mat-' + Date.now(),
      title: newMatTitle,
      category: newMatCategory,
      quantityHighlight: newMatQuantity,
      description: newMatDesc,
      fileUrl: newMatFileUrl,
      isPublicPreview: true,
      isActive: true
    };
    mats.push(newMat);
    PhonicsService.saveTakeawayMaterials(mats);
    setNewMatTitle('');
    setNewMatQuantity('');
    setNewMatDesc('');
    setNewMatFileUrl('');
    refreshData();
  };

  const handleToggleMaterialActive = (id: string) => {
    const mats = [...takeawayMaterials];
    const item = mats.find(m => m.id === id);
    if (item) {
      item.isActive = !item.isActive;
      PhonicsService.saveTakeawayMaterials(mats);
      refreshData();
    }
  };

  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    const updatedTotal = Math.round(baseFee + (baseFee * (gstPercentage / 100)));
    const updatedInfo: MasterclassInfo = {
      ...info,
      duration,
      sessionDuration,
      timing,
      baseFee,
      gstPercentage,
      totalFee: updatedTotal
    };
    PhonicsService.updateMasterclassInfo(updatedInfo);

    // Also sync the adult phonics course fee
    const allCourses = PhonicsService.getCourses();
    const adultPhonics = allCourses.find(c =>
      c.id === 'course-adult-phonics' || (c as any).code === 'MASTERCLASS-01' || (c.audience === 'ADULTS' && c.title.toLowerCase().includes('phonics teacher'))
    ) || allCourses.find(c => c.level === 'ADULT_PHONICS');
    if (adultPhonics) {
      const updatedCourse = {
        ...adultPhonics,
        duration,
        sessionDuration,
        weeklySchedule: timing,
        fee: `₹${updatedTotal.toLocaleString('en-IN')} INR`,
        feeAmount: updatedTotal,
        audience: 'ADULTS' as const
      };
      PhonicsService.updateCourse(updatedCourse);
      await ResourceService.updateCourse(adultPhonics.id, {
        fee: updatedTotal,
        duration,
        sessionDuration,
        weeklySchedule: timing,
      }).catch(() => null);
    }

    refreshData();
    alert('Masterclass info & pricing updated successfully!');
  };

  const exportCSV = () => {
    if (registrations.length === 0) return;
    const headers = ['ID', 'Full Name', 'Phone', 'Email', 'Participant Type', 'Fee', 'Status', 'Created At'];
    const rows = registrations.map(r => [
      r.id,
      `"${r.fullName}"`,
      `"${r.phone}"`,
      `"${r.email}"`,
      r.participantType,
      r.totalFee,
      r.status,
      r.createdAt
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `phonics_masterclass_registrations.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusBadge = (status: MasterclassRegistrationStatus) => {
    const badgeStyles: Record<MasterclassRegistrationStatus, string> = {
      'NEW': 'bg-blue-100 text-blue-800 border-blue-200',
      'CONTACTED': 'bg-purple-100 text-purple-800 border-purple-200',
      'PAYMENT PENDING': 'bg-amber-100 text-amber-800 border-amber-200',
      'REGISTERED': 'bg-indigo-100 text-indigo-800 border-indigo-200',
      'CONFIRMED': 'bg-teal-100 text-teal-800 border-teal-200',
      'ATTENDED': 'bg-emerald-100 text-emerald-800 border-emerald-200',
      'CANCELLED': 'bg-rose-100 text-rose-800 border-rose-200'
    };
    return (
      <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold border ${badgeStyles[status] || 'bg-slate-100 text-slate-800'}`}>
        {status}
      </span>
    );
  };

  const filteredRegistrations = registrations.filter(r => {
    const matchesSearch = r.fullName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          r.phone.includes(searchTerm) ||
                          r.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-slate-900">Phonics Masterclass Management</h1>
          <p className="text-sm text-slate-500">Manage registrations, 19 advanced topics, soft-copy materials, and pricing.</p>
        </div>
        <Button onClick={exportCSV} variant="outline" className="text-xs font-bold gap-1.5 shrink-0">
          <Download className="w-4 h-4" /> Export CSV
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto gap-1 sm:gap-4 pb-0 -mb-px scrollbar-none">
        {[
          { id: 'REGISTRATIONS', label: `Registrations (${registrations.length})`, icon: Users },
          { id: 'ADVANCED', label: `Advanced Topics (${advancedTopics.length})`, icon: GraduationCap },
          { id: 'MATERIALS', label: `Take Away Soft Copies (${takeawayMaterials.length})`, icon: Gift },
          { id: 'MODULES', label: `Basic Modules (${modules.length})`, icon: BookOpen },
          { id: 'PRICING', label: `Pricing & Info`, icon: DollarSign }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`pb-3 pt-2 text-xs sm:text-sm font-bold flex items-center gap-1.5 sm:gap-2 border-b-2 transition-colors shrink-0 px-1 ${
              activeTab === tab.id
                ? 'border-brand-navy text-brand-navy'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="whitespace-nowrap">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: REGISTRATIONS TABLE */}
      {activeTab === 'REGISTRATIONS' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-4 rounded-2xl border border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search participant name, email or phone..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
              />
            </div>

            <div>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="w-full py-2 px-3 text-sm rounded-xl border border-slate-200 focus:outline-none bg-white font-medium"
              >
                <option value="ALL">All Statuses</option>
                <option value="NEW">NEW</option>
                <option value="CONTACTED">CONTACTED</option>
                <option value="PAYMENT PENDING">PAYMENT PENDING</option>
                <option value="REGISTERED">REGISTERED</option>
                <option value="CONFIRMED">CONFIRMED</option>
                <option value="ATTENDED">ATTENDED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>
          </div>

          <Card>
            <Card.Content className="p-0">
              <div className="overflow-x-auto -webkit-overflow-scrolling-touch">
              <table className="w-full min-w-[680px] text-left border-collapse text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase">
                  <tr>
                    <th className="p-3 sm:p-4">Participant Details</th>
                    <th className="p-3 sm:p-4">Contact</th>
                    <th className="p-3 sm:p-4">Role &amp; Fee</th>
                    <th className="p-3 sm:p-4">Status</th>
                    <th className="p-3 sm:p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-medium">
                  {filteredRegistrations.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-500">
                        No registrations found matching your filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredRegistrations.map(item => (
                      <tr key={item.id} className="hover:bg-slate-50/80">
                        <td className="p-3 sm:p-4">
                          <p className="font-bold text-slate-900">{item.fullName}</p>
                          <p className="text-[10px] text-slate-500">Registered: {new Date(item.createdAt).toLocaleDateString()}</p>
                        </td>
                        <td className="p-3 sm:p-4">
                          <p className="font-semibold text-slate-800">{item.phone}</p>
                          <p className="text-xs text-slate-500 break-all">{item.email}</p>
                        </td>
                        <td className="p-3 sm:p-4">
                          <span className="inline-block px-2 py-0.5 bg-slate-100 font-bold text-slate-700 rounded text-xs mb-0.5">
                            {item.participantType}
                          </span>
                          <p className="text-xs font-black text-brand-navy">₹{item.totalFee.toLocaleString()} INR</p>
                        </td>
                        <td className="p-3 sm:p-4">
                          <div className="space-y-1">
                            {getStatusBadge(item.status)}
                            {item.notes && <p className="text-[10px] text-slate-500 max-w-[160px] italic">{item.notes}</p>}
                          </div>
                        </td>
                        <td className="p-3 sm:p-4 text-right">
                          <div className="flex flex-col items-end gap-2">
                          <select
                            value={item.status}
                            onChange={e => handleStatusChange(item.id, e.target.value as MasterclassRegistrationStatus)}
                            className="text-xs border rounded-lg p-1 bg-white w-full max-w-[140px]"
                          >
                            <option value="NEW">NEW</option>
                            <option value="CONTACTED">CONTACTED</option>
                            <option value="PAYMENT PENDING">PAYMENT PENDING</option>
                            <option value="REGISTERED">REGISTERED</option>
                            <option value="CONFIRMED">CONFIRMED</option>
                            <option value="ATTENDED">ATTENDED</option>
                            <option value="CANCELLED">CANCELLED</option>
                          </select>
                          <div className="flex items-center gap-1.5">
                            <a
                              href={getWhatsAppLink(`Hello ${item.fullName}, regarding your registration for the Phonics Masterclass...`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs transition-all cursor-pointer shadow-xs"
                              title="WhatsApp Participant"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteRegistration(item.id, item.fullName)}
                              className="p-1.5 rounded-xl text-rose-500 hover:text-white hover:bg-rose-600 border border-rose-200 transition-all cursor-pointer shadow-xs"
                              title={`Delete registration for ${item.fullName}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              </div>
            </Card.Content>
          </Card>
        </div>
      )}

      {/* TAB 2: ADVANCED TOPICS */}
      {activeTab === 'ADVANCED' && (
        <div className="space-y-6">
          <Card>
            <Card.Header>
              <h3 className="font-extrabold text-brand-navy">Add New Advanced Topic</h3>
            </Card.Header>
            <Card.Content>
              <form onSubmit={handleAddAdvancedTopic} className="space-y-4">
                <Input
                  label="Topic Title *"
                  placeholder="e.g. Rhotic & Non-Rhotic Accent Rules"
                  value={newTopicTitle}
                  onChange={e => setNewTopicTitle(e.target.value)}
                />
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Topic Description (Optional)</label>
                  <textarea
                    rows={2}
                    placeholder="Brief explanation of the topic..."
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue"
                    value={newTopicDesc}
                    onChange={e => setNewTopicDesc(e.target.value)}
                  />
                </div>
                <Button type="submit" className="bg-brand-navy text-white rounded-xl text-xs font-bold h-10 px-4 flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Add Topic
                </Button>
              </form>
            </Card.Content>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {advancedTopics.map(topic => (
              <Card key={topic.id}>
                <Card.Content className="p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase text-brand-orange">Topic {topic.topicNumber}</span>
                      <h4 className="font-bold text-slate-900 text-sm">{topic.title}</h4>
                    </div>
                    <button
                      onClick={() => handleToggleTopicActive(topic.id)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        topic.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {topic.isActive ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                  {topic.description && <p className="text-xs text-slate-500">{topic.description}</p>}
                </Card.Content>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: TAKE AWAY MATERIALS */}
      {activeTab === 'MATERIALS' && (
        <div className="space-y-6">
          <Card>
            <Card.Header>
              <h3 className="font-extrabold text-brand-navy">Add Soft-Copy Material</h3>
            </Card.Header>
            <Card.Content>
              <form onSubmit={handleAddMaterial} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    label="Material Title *"
                    placeholder="e.g. Jolly Phonics Activity Books (7)"
                    value={newMatTitle}
                    onChange={e => setNewMatTitle(e.target.value)}
                  />
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                    <select
                      value={newMatCategory}
                      onChange={e => setNewMatCategory(e.target.value as MaterialCategory)}
                      className="w-full rounded-xl border border-slate-200 p-2.5 text-sm bg-white font-medium"
                    >
                      <option value="CERTIFICATE">CERTIFICATE</option>
                      <option value="BOOK">BOOK</option>
                      <option value="WORKBOOK">WORKBOOK</option>
                      <option value="ACTIVITY">ACTIVITY</option>
                      <option value="PDF">PDF</option>
                      <option value="FLASHCARD">FLASHCARD</option>
                      <option value="GAME">GAME</option>
                      <option value="RECORDING">RECORDING</option>
                      <option value="OTHER">OTHER</option>
                    </select>
                  </div>
                  <Input
                    label="Quantity Highlight"
                    placeholder="e.g. 7, 100+, Full Set"
                    value={newMatQuantity}
                    onChange={e => setNewMatQuantity(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Description"
                    placeholder="Brief description of the material..."
                    value={newMatDesc}
                    onChange={e => setNewMatDesc(e.target.value)}
                  />
                  <Input
                    label="Digital File URL (Optional)"
                    placeholder="https://..."
                    value={newMatFileUrl}
                    onChange={e => setNewMatFileUrl(e.target.value)}
                  />
                </div>

                <Button type="submit" className="bg-brand-navy text-white rounded-xl text-xs font-bold h-10 px-4 flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Add Soft-Copy Material
                </Button>
              </form>
            </Card.Content>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {takeawayMaterials.map(mat => (
              <Card key={mat.id}>
                <Card.Content className="p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase text-brand-yellow bg-brand-navy px-2 py-0.5 rounded">{mat.category}</span>
                      <h4 className="font-bold text-slate-900 text-sm mt-1">{mat.title}</h4>
                    </div>
                    <button
                      onClick={() => handleToggleMaterialActive(mat.id)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        mat.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {mat.isActive ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                  {mat.description && <p className="text-xs text-slate-500">{mat.description}</p>}
                </Card.Content>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: BASIC MODULES */}
      {activeTab === 'MODULES' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {modules.map(mod => (
            <Card key={mod.id}>
              <Card.Content className="p-4 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-black uppercase text-brand-orange">Module {mod.moduleNumber}</span>
                    <h4 className="font-bold text-slate-900 text-base">{mod.title}</h4>
                  </div>
                </div>
                <p className="text-xs text-slate-600">{mod.description}</p>
              </Card.Content>
            </Card>
          ))}
        </div>
      )}

      {/* TAB 5: PRICING & INFO */}
      {activeTab === 'PRICING' && (
        <Card>
          <Card.Header>
            <h3 className="font-extrabold text-brand-navy">Masterclass Info &amp; Pricing Configuration</h3>
          </Card.Header>
          <Card.Content>
            <form onSubmit={handleSaveInfo} className="space-y-4 max-w-xl">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Course Duration *</label>
                  <input
                    type="text"
                    value={duration}
                    onChange={e => setDuration(e.target.value)}
                    placeholder="e.g. 10 Days"
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Session Duration *</label>
                  <input
                    type="text"
                    value={sessionDuration}
                    onChange={e => setSessionDuration(e.target.value)}
                    placeholder="e.g. 1 hour session"
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Timing *</label>
                  <input
                    type="text"
                    value={timing}
                    onChange={e => setTiming(e.target.value)}
                    placeholder="e.g. 7:00 PM – 8:00 PM IST"
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Base Fee (INR) *</label>
                  <input
                    type="number"
                    value={baseFee}
                    onChange={e => setBaseFee(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">GST Percentage (%) *</label>
                  <input
                    type="number"
                    value={gstPercentage}
                    onChange={e => setGstPercentage(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-semibold"
                  />
                </div>
              </div>

              <div className="p-4 bg-brand-light rounded-2xl border border-brand-yellow/50 text-sm">
                <p className="font-bold text-slate-800">Calculated Final Fee:</p>
                <p className="text-xs text-slate-600">₹{baseFee} + {gstPercentage}% GST = <strong>₹{Math.round(baseFee + (baseFee * (gstPercentage / 100))).toLocaleString()} INR</strong></p>
                <p className="text-xs text-slate-500 mt-1">Schedule: <strong>{duration}</strong> • <strong>{sessionDuration}</strong> • <strong>{timing}</strong></p>
              </div>

              <Button type="submit" className="bg-brand-navy text-white rounded-xl h-11 px-6 font-bold text-sm">
                Save Info &amp; Pricing
              </Button>
            </form>
          </Card.Content>
        </Card>
      )}

    </div>
  );
};
