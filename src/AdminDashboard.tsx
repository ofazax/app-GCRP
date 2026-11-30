import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { authBody, checkAuthResponse, getCredentials } from './auth';
import { Users, UserPlus, Trash2, LogOut, Loader2, List, X, MapPin, FileDown, Search, Calendar, CheckSquare, Square } from 'lucide-react';

interface AdminDashboardProps {
  onLogout: () => void;
  adminName: string;
  adminRole: string;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onLogout, adminName, adminRole }) => {
  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('colaborador');
  const [isCreating, setIsCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [userSubmissions, setUserSubmissions] = useState<any[]>([]);
  const [isLoadingSubmissions, setIsLoadingSubmissions] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDateStart, setFilterDateStart] = useState('');
  const [filterDateEnd, setFilterDateEnd] = useState('');
  const [selectedSubKeys, setSelectedSubKeys] = useState<Set<string>>(new Set());


  const fetchUsers = async () => {
    try {
      const webhookUrl = import.meta.env.VITE_PA_API_WEBHOOK_URL;
      if (!webhookUrl || webhookUrl.includes('COLE_AQUI')) {
         setIsLoading(false);
         return;
      }
      
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...authBody(), action: "LIST_USERS" })
      });
      checkAuthResponse(response);
      if (!response.ok) throw new Error('Erro HTTP ' + response.status);
      const data = await response.json();
      if (data && Array.isArray(data)) {
        const normalizedUsers = data.map(u => ({
          ...u,
          role: typeof u.role === 'object' && u.role?.Value ? u.role.Value : u.role
        }));
        setUsers(normalizedUsers);
      }
    } catch (err: any) {
      console.error(err);
      alert("Erro ao listar usuários: " + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setIsCreating(true);

    try {
      const webhookUrl = import.meta.env.VITE_PA_API_WEBHOOK_URL;
      if (!webhookUrl || webhookUrl.includes('COLE_AQUI')) {
        setErrorMsg('Webhook não configurado');
        setIsCreating(false);
        return;
      }

      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          ...authBody(),
          action: "CREATE_USER",
          username: newUsername, 
          password: newPassword, 
          name: newName, 
          role: newRole 
        })
      });
      checkAuthResponse(response);
      
      if (response.ok) {
        setSuccessMsg('Usuário criado com sucesso!');
        setNewUsername('');
        setNewPassword('');
        setNewName('');
        setNewRole('colaborador');
        fetchUsers();
      } else {
        const errorData = await response.json().catch(() => null);
        setErrorMsg(errorData?.message || 'Erro ao criar usuário.');
      }
    } catch (err) {
      setErrorMsg('Falha na conexão com o banco de dados.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteUser = async (username: string) => {
    if (!confirm(`Tem certeza que deseja excluir o usuário ${username}?`)) return;
    
    try {
      const webhookUrl = import.meta.env.VITE_PA_API_WEBHOOK_URL;
      if (!webhookUrl || webhookUrl.includes('COLE_AQUI')) return;

      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...authBody(), action: "DELETE_USER", username })
      });
      checkAuthResponse(response);

      if (response.ok) {
        fetchUsers();
      } else {
        alert('Erro ao deletar usuário.');
      }
    } catch (err) {
      alert('Falha na conexão com o banco de dados.');
    }
  };

  const handleViewSubmissions = async (user: any) => {
    setSelectedUser(user);
    setUserSubmissions([]);
    setSearchTerm('');
    setFilterDateStart('');
    setFilterDateEnd('');
    setSelectedSubKeys(new Set());
    setIsLoadingSubmissions(true);
    try {
      const webhookUrl = import.meta.env.VITE_PA_API_WEBHOOK_URL;
      if (!webhookUrl || webhookUrl.includes('COLE_AQUI')) {
        alert('Webhook não configurado');
        setIsLoadingSubmissions(false);
        return;
      }
      
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...authBody(), action: "GET_SUBMISSIONS", agent: user.name })
      });
      checkAuthResponse(response);
      
      if (!response.ok) throw new Error('Erro HTTP');
      const data = await response.json();
      if (data && Array.isArray(data)) {
        setUserSubmissions(data);
      }
    } catch (err) {
      console.error(err);
      alert('Falha na conexão com o banco de dados.');
    } finally {
      setIsLoadingSubmissions(false);
    }
  };

  const safeRender = (val: any): string => {
    if (val === null || val === undefined) return "";
    if (typeof val === 'object') {
      return val.Value || val.value || JSON.stringify(val);
    }
    return String(val);
  };

  const getSubKey = (sub: any, idx: number): string => {
    const id = sub?.ID ?? sub?.Id ?? sub?.id ?? sub?.ItemInternalId ?? sub?._id;
    return id !== undefined && id !== null && id !== '' ? String(id) : `idx_${idx}`;
  };

  // Extrai data no formato AAAA-MM-DD para comparação com os filtros de data
  const getSubDateISO = (sub: any): string => {
    const dataField = safeRender(sub["Data"]).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(dataField)) return dataField.slice(0, 10);
    const brMatch = dataField.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;

    const raw = sub.created_at || sub.Created;
    if (raw) {
      const d = new Date(raw);
      if (!isNaN(d.getTime())) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      }
    }
    return '';
  };

  const normalizeSearch = (str: string): string =>
    str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const filteredSubmissions = userSubmissions
    .map((sub, originalIdx) => ({ sub, originalIdx, key: getSubKey(sub, originalIdx) }))
    .filter(({ sub }) => {
      // Filtro por data específica ou intervalo de datas
      if (filterDateStart || filterDateEnd) {
        const subDate = getSubDateISO(sub);
        if (!subDate) return false;
        if (filterDateStart && !filterDateEnd && subDate !== filterDateStart) {
          return false;
        }
        if (filterDateStart && filterDateEnd) {
          if (subDate < filterDateStart || subDate > filterDateEnd) return false;
        } else if (!filterDateStart && filterDateEnd) {
          if (subDate !== filterDateEnd) return false;
        }
      }

      // Filtro por pesquisa (Nome, CPF, Endereço, Bairro, Cidade, Matrícula, Status, ID)
      if (searchTerm.trim()) {
        const q = normalizeSearch(searchTerm.trim());
        const qDigits = q.replace(/\D/g, '');
        const cpfStr = safeRender(sub["CPF"]);
        const haystack = normalizeSearch([
          safeRender(sub["NOMECOMPLETO"]),
          cpfStr,
          safeRender(sub["STATUSDAVISITA"]),
          safeRender(sub["BAIRRO"]),
          safeRender(sub["CIDADE"]),
          safeRender(sub["TIPODELOGRADOURO"]),
          safeRender(sub["LOGRADOURO"]),
          safeRender(sub["N_x00da_MERO"]),
          safeRender(sub["COMPLEMENTO"]),
          safeRender(sub["MATR_x00cd_CULA"]),
          safeRender(sub["ID"] ?? sub["Id"] ?? sub["ItemInternalId"]),
          getSubDateISO(sub),
        ].join(' '));

        const matchesText = haystack.includes(q);
        const matchesDigits = qDigits.length >= 3 && cpfStr.replace(/\D/g, '').includes(qDigits);
        if (!matchesText && !matchesDigits) return false;
      }

      return true;
    });

  const toggleSelectSub = (key: string) => {
    setSelectedSubKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const allFilteredSelected =
    filteredSubmissions.length > 0 &&
    filteredSubmissions.every(item => selectedSubKeys.has(item.key));

  const toggleSelectAllFiltered = () => {
    setSelectedSubKeys(prev => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredSubmissions.forEach(item => next.delete(item.key));
      } else {
        filteredSubmissions.forEach(item => next.add(item.key));
      }
      return next;
    });
  };

  const handleExportPdf = async (subsToExport: any[]) => {
    if (subsToExport.length === 0) return;
    setIsExportingPdf(true);
    setExportProgress('');
    try {
      const envDetailsUrl = import.meta.env.VITE_PA_DETAILS_WEBHOOK_URL;
      const detailsUrl =
        envDetailsUrl && !envDetailsUrl.includes('COLE_AQUI')
          ? envDetailsUrl
          : 'https://defaultc1880ac0d27949d8af71b4b7b31bf6.19.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/14/workflows/db92777a47f04d4da3b2eba08befd02c/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=LKhr2RRfQyp9lTcphwZAcUCUjfzw3JfYK_7Yb68t2AM';
      const { exportSubmissionsPdf } = await import('./exportSubmissionsPdf');
      await exportSubmissionsPdf(subsToExport, selectedUser.name, {
        detailsUrl,
        auth: getCredentials(),
        onProgress: (done, total) => setExportProgress(`${done}/${total}`),
      });
    } catch (err) {
      console.error(err);
      alert('Erro ao gerar o PDF.');
    } finally {
      setIsExportingPdf(false);
      setExportProgress('');
    }
  };

  return (
    <div className="min-h-screen bg-[#002836] text-white p-4 md:p-8 font-sans relative selection:bg-[#00aeef]/30">
      <div className='fixed inset-0 overflow-hidden pointer-events-none'>
        <div className='absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-[#00aeef]/20 rounded-full blur-[120px] hidden md:block'></div>
        <div className='absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[#00aeef]/15 rounded-full blur-[150px] hidden md:block'></div>
      </div>

      <div className="max-w-4xl mx-auto relative z-10">
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-4 md:px-8 md:py-6 shadow-xl">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <div className='w-12 h-12 shrink-0 bg-gradient-to-tr from-[#8cc63f] to-[#00aeef] rounded-xl flex items-center justify-center shadow-lg shadow-black/20'>
              <Users className="text-white" size={24} />
            </div>
            <div className="truncate">
              <h1 className="text-xl md:text-2xl font-bold truncate">GCRP</h1>
              <p className="text-[#00aeef] text-sm truncate font-medium">Gestão Consórcio Revitaliza Pampulha</p><p className="text-white/60 text-xs truncate mt-0.5">Operador: {adminName}</p>
            </div>
          </div>
          <button 
            onClick={onLogout}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-[#fb7185] border border-rose-500/20 rounded-xl transition-all font-medium text-sm w-full sm:w-auto"
          >
            <LogOut size={16} />
            Sair
          </button>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-1 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 p-6 shadow-xl h-fit"
          >
            <div className="flex items-center gap-2 mb-6">
              <UserPlus className="text-[#00aeef]" size={20} />
              <h2 className="text-lg font-bold">Novo Usuário</h2>
            </div>

            <form onSubmit={handleCreateUser} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-white/80">Nome Completo</label>
                <input 
                  type="text" 
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-[#00aeef]/50 transition-all text-sm"
                  placeholder="Ex: João da Silva"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-white/80">Nome de Usuário (Login)</label>
                <input 
                  type="text" 
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value.toLowerCase())}
                  className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-[#00aeef]/50 transition-all text-sm"
                  placeholder="Ex: joao.silva"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-white/80">Senha</label>
                <input 
                  type="password" 
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-[#00aeef]/50 transition-all text-sm"
                  placeholder="Defina uma senha"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-white/80">Perfil (Permissão)</label>
                <select 
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-[#00aeef]/50 transition-all text-sm appearance-none"
                >
                  <option className="bg-[#002836] text-white" value="colaborador">Colaborador (Apenas Cadastro)</option>
                  {(adminRole === 'dev' || adminRole === 'chefe') && <option className="bg-[#002836] text-white" value="admin">Administrador (Gestão de Colaboradores)</option>}
                  {adminRole === 'dev' && <option className="bg-[#002836] text-white" value="chefe">Chefe (Gestão de Administradores)</option>}
                </select>
              </div>

              {errorMsg && <p className="text-[#fb7185] text-xs text-center mt-2">{errorMsg}</p>}
              {successMsg && <p className="text-green-400 text-xs text-center mt-2">{successMsg}</p>}

              <button 
                type="submit" 
                disabled={isCreating}
                className="mt-2 w-full py-2.5 px-4 rounded-xl bg-[#00aeef] hover:hover:bg-[#00aeef]/80 text-sm font-semibold shadow-lg shadow-black/20 transition-all text-white flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isCreating ? <Loader2 className="animate-spin" size={16} /> : 'Cadastrar'}
              </button>
            </form>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-2 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 p-6 shadow-xl"
          >
            <h2 className="text-lg font-bold mb-6">Usuários Cadastrados</h2>
            
            {isLoading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="animate-spin text-[#00aeef]" size={32} />
              </div>
            ) : (
              <div className="overflow-x-auto -mx-6 px-6 sm:mx-0 sm:px-0 pb-2">
                <table className="w-full text-left border-collapse min-w-[500px]">
                  <thead>
                    <tr className="border-b border-white/10 text-white/60 text-sm">
                      <th className="pb-3 px-2 font-medium">Nome</th>
                      <th className="pb-3 px-2 font-medium">Usuário</th>
                      <th className="pb-3 px-2 font-medium">Perfil</th>
                      <th className="pb-3 px-2 font-medium text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.filter(u => u.role !== 'dev').map((user) => (
                      <tr key={user.username} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                        <td className="py-4 px-2 text-sm">{user.name}</td>
                        <td className="py-4 px-2 text-sm text-[#00aeef]">{user.username}</td>
                        <td className="py-4 px-2 text-sm">
                          <span className={`px-2 py-1 rounded-md text-xs font-medium ${user.role === 'dev' ? 'bg-purple-500/20 text-purple-400' : user.role === 'chefe' ? 'bg-amber-500/20 text-amber-400' : user.role === 'admin' ? 'bg-[#00aeef]/20 text-[#00aeef]' : 'bg-white/10 text-white/80'}`}>
                            {user.role}
                          </span>
                        </td>
                        <td className="py-4 px-2 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {user.role === 'colaborador' && (
                              <button 
                                onClick={() => handleViewSubmissions(user)}
                                className="p-2 bg-[#00aeef]/15 hover:bg-[#00aeef]/20 text-[#00aeef] rounded-lg transition-colors"
                                title="Ver Cadastros"
                              >
                                <List size={16} />
                              </button>
                            )}
                            {user.username !== 'admin' && (
                              adminRole === 'dev' || 
                              (adminRole === 'chefe' && user.role !== 'chefe' && user.role !== 'dev') || 
                              (adminRole === 'admin' && user.role === 'colaborador')
                            ) && (
                              <button 
                                onClick={() => handleDeleteUser(user.username)}
                                className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-[#fb7185] rounded-lg transition-colors"
                                title="Excluir usuário"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {users.filter(u => u.role !== 'dev').length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-white/50 text-sm">
                          Nenhum usuário encontrado.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        </div>
      </div>

      {/* Submissions Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-[#002836] border border-white/10 rounded-2xl w-full max-w-3xl max-h-[88vh] flex flex-col shadow-2xl"
          >
            <div className="flex flex-col gap-4 p-6 border-b border-white/10">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold">Cadastros de {selectedUser.name}</h2>
                  <p className="text-sm text-[#00aeef] mt-1">
                    {filteredSubmissions.length} de {userSubmissions.length} registro(s)
                    {selectedSubKeys.size > 0 && ` • ${selectedSubKeys.size} selecionado(s)`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const subsToExport =
                        selectedSubKeys.size > 0
                          ? userSubmissions.filter((sub, idx) => selectedSubKeys.has(getSubKey(sub, idx)))
                          : filteredSubmissions.map(item => item.sub);
                      handleExportPdf(subsToExport);
                    }}
                    disabled={
                      isLoadingSubmissions ||
                      isExportingPdf ||
                      (selectedSubKeys.size === 0 && filteredSubmissions.length === 0)
                    }
                    className="flex items-center gap-2 px-3 py-2 bg-[#00aeef]/15 hover:bg-[#00aeef]/25 text-[#00aeef] rounded-lg transition-colors text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    title="Exportar cadastros em PDF"
                  >
                    {isExportingPdf ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
                    <span className="hidden sm:inline">
                      {isExportingPdf
                        ? `Gerando ${exportProgress}...`
                        : selectedSubKeys.size > 0
                          ? `Exportar Selecionados (${selectedSubKeys.size})`
                          : `Exportar PDF (${filteredSubmissions.length})`}
                    </span>
                  </button>
                  <button 
                    onClick={() => setSelectedUser(null)}
                    className="p-2 hover:bg-white/10 rounded-full transition-colors text-white/60 hover:text-white"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              {/* Barra de Pesquisa e Filtro por Datas */}
              {!isLoadingSubmissions && userSubmissions.length > 0 && (
                <div className="flex flex-col gap-3 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="relative sm:col-span-6">
                      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Pesquisar por nome, CPF, rua, bairro, status..."
                        className="w-full bg-black/25 border border-white/10 rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-[#00aeef]/50"
                      />
                      {searchTerm && (
                        <button
                          onClick={() => setSearchTerm('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                          title="Limpar pesquisa"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    <div className="relative sm:col-span-3">
                      <Calendar size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
                      <input
                        type="date"
                        value={filterDateStart}
                        onChange={(e) => setFilterDateStart(e.target.value)}
                        title="Data específica ou Data inicial"
                        className="w-full bg-black/25 border border-white/10 rounded-xl pl-8 pr-2 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#00aeef]/50 [color-scheme:dark]"
                      />
                    </div>

                    <div className="relative sm:col-span-3">
                      <Calendar size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
                      <input
                        type="date"
                        value={filterDateEnd}
                        onChange={(e) => setFilterDateEnd(e.target.value)}
                        title="Data final (opcional — deixe em branco para filtrar uma data exata)"
                        className="w-full bg-black/25 border border-white/10 rounded-xl pl-8 pr-2 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#00aeef]/50 [color-scheme:dark]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/70">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={toggleSelectAllFiltered}
                        disabled={filteredSubmissions.length === 0}
                        className="flex items-center gap-1.5 text-[#00aeef] hover:underline disabled:opacity-40"
                      >
                        {allFilteredSelected ? <CheckSquare size={15} /> : <Square size={15} />}
                        {allFilteredSelected ? 'Desmarcar filtrados' : 'Selecionar todos os filtrados'}
                      </button>
                      {selectedSubKeys.size > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedSubKeys(new Set())}
                          className="text-rose-400 hover:underline"
                        >
                          Limpar seleção ({selectedSubKeys.size})
                        </button>
                      )}
                    </div>

                    {(searchTerm || filterDateStart || filterDateEnd) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchTerm('');
                          setFilterDateStart('');
                          setFilterDateEnd('');
                        }}
                        className="text-amber-400 hover:underline"
                      >
                        Limpar filtros de busca/data
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
              {isLoadingSubmissions ? (
                <div className="flex justify-center p-8">
                  <Loader2 className="animate-spin text-[#00aeef]" size={32} />
                </div>
              ) : userSubmissions.length === 0 ? (
                <div className="text-center p-8 text-white/50">
                  Nenhum cadastro encontrado para este usuário.
                </div>
              ) : filteredSubmissions.length === 0 ? (
                <div className="text-center p-8 text-white/50">
                  Nenhum cadastro corresponde à pesquisa ou data selecionada.
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {filteredSubmissions.map(({ sub, originalIdx, key }) => {
                    const statusVisita = safeRender(sub["STATUSDAVISITA"]);
                    const isSimplified = ['Ausente', 'Inexistente', 'Recusa', 'Lote Vago', 'Lote', 'Desabitado', 'Desativado'].includes(statusVisita);
                    const nomeStr = safeRender(sub["NOMECOMPLETO"]);
                    const titleText = nomeStr || (isSimplified ? statusVisita : "Sem Nome");
                    const isSelected = selectedSubKeys.has(key);

                    return (
                      <div
                        key={key}
                        onClick={() => toggleSelectSub(key)}
                        className={`bg-black/20 border rounded-xl p-4 cursor-pointer transition-colors ${
                          isSelected ? 'border-[#00aeef] bg-[#00aeef]/10' : 'border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2 mb-2">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelectSub(key);
                              }}
                              className="text-[#00aeef] shrink-0"
                              title={isSelected ? 'Desmarcar cadastro' : 'Selecionar cadastro'}
                            >
                              {isSelected ? <CheckSquare size={18} /> : <Square size={18} className="text-white/40" />}
                            </button>
                            <span className="font-semibold text-[#00aeef]">#{originalIdx + 1} - {titleText}</span>
                          </div>
                          <span className="text-xs text-white/50 shrink-0">
                            {sub.created_at ? new Date(sub.created_at).toLocaleString('pt-BR') : safeRender(sub["Data"])}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-2 gap-x-4 text-sm text-white/80 mt-3">
                          {!isSimplified && (
                            <div><span className="text-white/50 block text-xs">CPF</span> {safeRender(sub["CPF"]) || "-"}</div>
                          )}
                          <div><span className="text-white/50 block text-xs">Bairro</span> {safeRender(sub["BAIRRO"])}</div>
                          <div><span className="text-white/50 block text-xs">Cidade</span> {safeRender(sub["CIDADE"])}</div>
                          {isSimplified && statusVisita && (
                            <div><span className="text-white/50 block text-xs">Status</span> {statusVisita}</div>
                          )}
                          <div className="col-span-2 sm:col-span-3">
                            <span className="text-white/50 block text-xs">Endereço</span> 
                            {safeRender(sub["TIPODELOGRADOURO"])} {safeRender(sub["LOGRADOURO"])}, {safeRender(sub["N_x00da_MERO"])} {safeRender(sub["COMPLEMENTO"])}
                          </div>
                          <div className="col-span-2 sm:col-span-3 mt-2 flex flex-wrap gap-2">
                            {sub["Latitude0"] && sub["Longitude0"] && (
                              <a
                                href={`https://www.google.com/maps?q=${safeRender(sub["Latitude0"])},${safeRender(sub["Longitude0"])}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="px-3 py-1.5 bg-green-500/10 hover:bg-green-500/20 text-green-400 rounded-lg transition-colors text-xs font-medium flex items-center gap-2 w-fit"
                              >
                                <MapPin size={14} />
                                Ver no Mapa
                              </a>
                            )}
                            <button
                              type="button"
                              disabled={isExportingPdf}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleExportPdf([sub]);
                              }}
                              className="px-3 py-1.5 bg-[#00aeef]/15 hover:bg-[#00aeef]/25 text-[#00aeef] rounded-lg transition-colors text-xs font-medium flex items-center gap-1.5 w-fit disabled:opacity-40"
                              title="Exportar PDF apenas deste cadastro"
                            >
                              <FileDown size={14} />
                              PDF Individual
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}

    </div>
  );
};
