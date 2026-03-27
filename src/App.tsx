import React, { useState, useEffect, FormEvent, Component, ReactNode, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Search, 
  Monitor, 
  MousePointer2, 
  Keyboard as KeyboardIcon, 
  Headphones, 
  Video, 
  Cable, 
  MoreHorizontal,
  Clock,
  CheckCircle2,
  Package,
  AlertCircle,
  AlertTriangle,
  X,
  Filter,
  Layers,
  Battery,
  Laptop,
  Armchair,
  Table as TableIcon,
  Hash,
  HelpCircle,
  Wrench,
  UserPlus,
  ArrowUpCircle,
  Calendar,
  Handshake,
  History,
  BarChart3,
  Download,
  LogOut,
  LogIn,
  RefreshCw
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  Cell, 
  PieChart, 
  Pie 
} from 'recharts';
import { PeripheralRequest, PeripheralType } from './types';
import { 
  auth, 
  db, 
  loginWithGoogle, 
  logout, 
  onAuthStateChanged, 
  User, 
  requestsCollection, 
  handleFirestoreError, 
  OperationType
} from './firebase';
import firebaseConfig from '../firebase-applet-config.json';
import { 
  onSnapshot, 
  QuerySnapshot,
  query, 
  orderBy, 
  where,
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc,
  serverTimestamp
} from 'firebase/firestore';


const PERIPHERAL_TYPES: PeripheralType[] = [
  'Mouse', 'Teclado', 'Fone de Ouvido', 'Monitor', 'Webcam', 'Cabos', 
  'Adaptador', 'Bateria/Carregador', 'Suporte de Notebook', 'Cadeira Ergonômica', 'Mesa', 'Outro'
];

const TYPE_ICONS: Record<string, any> = {
  Mouse: MousePointer2,
  Teclado: KeyboardIcon,
  'Fone de Ouvido': Headphones,
  Monitor: Monitor,
  Webcam: Video,
  Cabos: Cable,
  Adaptador: Layers,
  'Bateria/Carregador': Battery,
  'Suporte de Notebook': Laptop,
  'Cadeira Ergonômica': Armchair,
  Mesa: TableIcon,
  Outro: MoreHorizontal,
};

const REASON_LABELS = {
  broken: 'Quebrado/Defeito',
  new_hire: 'Novo Funcionário',
  upgrade: 'Upgrade/Melhoria',
  other: 'Outro',
};

const REASON_ICONS = {
  broken: Wrench,
  new_hire: UserPlus,
  upgrade: ArrowUpCircle,
  other: HelpCircle,
};

const URGENCY_COLORS = {
  low: 'bg-blue-100 text-blue-700 border-blue-200',
  medium: 'bg-amber-100 text-amber-700 border-amber-200',
  high: 'bg-red-100 text-red-700 border-red-200',
};

const URGENCY_LABELS = {
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
};

const STATUS_LABELS = {
  pending: 'Pendente',
  ordered: 'Encomendado',
  delivered: 'Entregue',
};

const STATUS_ICONS = {
  pending: Clock,
  ordered: Package,
  delivered: CheckCircle2,
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [requests, setRequests] = useState<PeripheralRequest[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeliveryModalOpen, setIsDeliveryModalOpen] = useState(false);
  const [deliveryRequestId, setDeliveryRequestId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('Todos');
  const [activeTab, setActiveTab] = useState<'active' | 'history' | 'stats'>('active');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [forceDemoMode, setForceDemoMode] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);

  // Check if Firebase is configured
  const isFirebaseConfigured = !forceDemoMode && firebaseConfig.apiKey && 
    !firebaseConfig.apiKey.includes('PASTE_YOUR_API_KEY_HERE') && 
    !firebaseConfig.apiKey.includes('COLE_AQUI_SUA_API_KEY');

  // Form state
  const [formUserName, setFormUserName] = useState('');
  const [formUserEmail, setFormUserEmail] = useState('');
  const [peripheralType, setPeripheralType] = useState<PeripheralType>('Mouse');
  const [quantity, setQuantity] = useState(1);
  const [requestReason, setRequestReason] = useState<PeripheralRequest['requestReason']>('new_hire');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState<PeripheralRequest['urgency']>('medium');
  const [formDeliveryDate, setFormDeliveryDate] = useState('');

  // Delivery Modal state
  const [modalDeliveryDate, setModalDeliveryDate] = useState(new Date().toISOString().split('T')[0]);

  const isAdmin = useMemo(() => {
    if (!user?.email) return false;
    const adminEmails = ['claytonper.novaes@mercadolivre.com', 'claytonnovaes01@gmail.com'];
    const userEmail = user.email.toLowerCase();
    return adminEmails.includes(userEmail) || (!isFirebaseConfigured && userEmail === 'demo@gmail.com');
  }, [user?.email, isFirebaseConfigured]);

  // Auth listener
  useEffect(() => {
    console.log('Current User:', user?.email, 'isAdmin:', isAdmin);
  }, [user, isAdmin]);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      // Demo Mode: Set a mock user
      const mockUser = {
        uid: 'demo-user-123',
        displayName: 'Usuário Demo',
        email: 'demo@gmail.com',
        photoURL: null,
      };
      setUser(mockUser as any);
      setFormUserName(mockUser.displayName);
      setFormUserEmail(mockUser.email);
      setIsAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthReady(true);
      if (currentUser) {
        setFormUserName(currentUser.displayName || '');
        setFormUserEmail(currentUser.email || '');
      }
    });
    return () => unsubscribe();
  }, [isFirebaseConfigured]);

  // Real-time Firestore listener or Local Storage fallback
  useEffect(() => {
    if (!isAuthReady || !user) return;

    if (!isFirebaseConfigured) {
      // Demo Mode: Load from local storage
      const saved = localStorage.getItem('ml_peripherals_requests');
      if (saved) {
        try {
          setRequests(JSON.parse(saved));
        } catch (e) {
          console.error('Error parsing local requests', e);
        }
      }
      return;
    }

    let q = query(requestsCollection, orderBy('createdAt', 'desc'));
    
    // If not admin, only show user's own requests
    if (!isAdmin) {
      q = query(requestsCollection, where('userId', '==', user.uid), orderBy('createdAt', 'desc'));
    }

    let currentUnsubscribe: (() => void) | null = null;

    const setupListener = (queryToUse: any, isFallback = false) => {
      const unsub = onSnapshot(queryToUse, (snapshot: QuerySnapshot) => {
        const data = snapshot.docs.map(doc => doc.data() as PeripheralRequest);
        console.log(`Received ${data.length} requests from Firestore. isAdmin: ${isAdmin}, isFallback: ${isFallback}`);
        if (isFallback) {
          setRequests(data.sort((a, b) => b.createdAt - a.createdAt));
        } else {
          setRequests(data);
        }
        setFirestoreError(null);
      }, (error: any) => {
        console.error('Firestore onSnapshot error:', error);
        
        if (error.code === 'permission-denied' && isAdmin) {
          setFirestoreError('Erro de Permissão: O Firebase ainda não reconheceu seu e-mail como Admin. Tente deslogar e logar novamente.');
        } else {
          setFirestoreError(error.message || 'Erro ao carregar dados do Firestore');
        }
        
        if (error.code === 'failed-precondition' && !isAdmin && !isFallback) {
          console.warn('Missing index for filtered query. Falling back to simple query.');
          const simpleQ = query(requestsCollection, where('userId', '==', user.uid));
          if (currentUnsubscribe) currentUnsubscribe();
          currentUnsubscribe = setupListener(simpleQ, true);
        }

        try {
          handleFirestoreError(error, OperationType.LIST, 'requests');
        } catch (e) {
          // Error already logged
        }
      });
      return unsub;
    };

    currentUnsubscribe = setupListener(q);

    return () => {
      if (currentUnsubscribe) currentUnsubscribe();
    };
  }, [isAuthReady, user, isFirebaseConfigured, isAdmin]);

  // Sync to local storage in Demo Mode
  useEffect(() => {
    if (!isFirebaseConfigured && requests.length > 0) {
      localStorage.setItem('ml_peripherals_requests', JSON.stringify(requests));
    }
  }, [requests, isFirebaseConfigured]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || isSubmitting) return;

    setIsSubmitting(true);
    const requestId = crypto.randomUUID();
    const requestData: any = {
      id: requestId,
      userName: formUserName || user.displayName || 'Usuário',
      userEmail: formUserEmail || user.email || '',
      userId: user.uid,
      peripheralType,
      quantity,
      requestReason,
      description: description.trim(),
      status: 'pending',
      createdAt: Date.now(),
      urgency,
    };

    if (formDeliveryDate) {
      requestData.deliveryDate = new Date(formDeliveryDate).getTime();
    }

    if (!isFirebaseConfigured) {
      // Demo Mode: Update local state
      setRequests(prev => [requestData as PeripheralRequest, ...prev]);
      setIsFormOpen(false);
      resetForm();
      setIsSubmitting(false);
      return;
    }

    try {
      console.log('Submitting request to Firestore:', requestData);
      await setDoc(doc(db, 'requests', requestId), requestData);
      console.log('Request submitted successfully');
      setIsFormOpen(false);
      resetForm();
      alert('Solicitação enviada com sucesso!');
    } catch (error: any) {
      console.error('Detailed error submitting request:', error);
      let errorMessage = 'Erro ao enviar solicitação. Por favor, tente novamente.';
      
      if (error.code === 'permission-denied') {
        errorMessage = 'Erro de permissão: Você não tem autorização para realizar esta operação.';
      } else if (error.message && error.message.includes('offline')) {
        errorMessage = 'Erro de conexão: Verifique sua internet.';
      }
      
      alert(errorMessage);
      try {
        handleFirestoreError(error, OperationType.WRITE, `requests/${requestId}`);
      } catch (e) {
        // Error already logged by handleFirestoreError
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormUserName(user?.displayName || '');
    setFormUserEmail(user?.email || '');
    setPeripheralType('Mouse');
    setQuantity(1);
    setRequestReason('new_hire');
    setDescription('');
    setUrgency('medium');
    setFormDeliveryDate('');
  };

  const updateStatus = async (id: string, status: PeripheralRequest['status']) => {
    if (status === 'delivered') {
      setDeliveryRequestId(id);
      setIsDeliveryModalOpen(true);
    } else {
      if (!isFirebaseConfigured) {
        // Demo Mode
        setRequests(prev => prev.map(r => r.id === id ? { ...r, status } : r));
        return;
      }
      try {
        await updateDoc(doc(db, 'requests', id), { status });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `requests/${id}`);
      }
    }
  };

  const handleConfirmDelivery = async () => {
    if (!deliveryRequestId) return;
    const deliveryTime = new Date(modalDeliveryDate).getTime();
    
    if (!isFirebaseConfigured) {
      // Demo Mode
      setRequests(prev => prev.map(r => r.id === deliveryRequestId ? { 
        ...r, 
        status: 'delivered', 
        deliveryDate: deliveryTime 
      } : r));
      setIsDeliveryModalOpen(false);
      setDeliveryRequestId(null);
      return;
    }

    try {
      await updateDoc(doc(db, 'requests', deliveryRequestId), { 
        status: 'delivered', 
        deliveryDate: deliveryTime 
      });
      setIsDeliveryModalOpen(false);
      setDeliveryRequestId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `requests/${deliveryRequestId}`);
    }
  };

  const createTestRequest = async () => {
    if (!user || !isFirebaseConfigured) return;
    const id = crypto.randomUUID();
    const testData: any = {
      id,
      userName: 'Teste do Sistema',
      userEmail: user.email,
      userId: user.uid,
      peripheralType: 'Mouse',
      quantity: 1,
      requestReason: 'other',
      description: 'Chamado de teste para validar conexão.',
      status: 'pending',
      createdAt: Date.now(),
      urgency: 'low',
    };
    try {
      await setDoc(doc(db, 'requests', id), testData);
      alert('Chamado de teste criado com sucesso!');
    } catch (e) {
      alert('Erro ao criar teste: ' + (e as any).message);
    }
  };

  const migrateLocalData = async () => {
    const saved = localStorage.getItem('ml_peripherals_requests');
    if (!saved || !user) {
      alert('Nenhum dado local encontrado para migrar.');
      return;
    }
    
    setIsMigrating(true);
    try {
      const localRequests = JSON.parse(saved) as PeripheralRequest[];
      let count = 0;
      for (const req of localRequests) {
        await setDoc(doc(db, 'requests', req.id), req);
        count++;
      }
      alert(`${count} chamados migrados para o Firebase com sucesso!`);
      localStorage.removeItem('ml_peripherals_requests');
    } catch (e) {
      alert('Erro na migração: ' + (e as any).message);
    } finally {
      setIsMigrating(false);
    }
  };

  const deleteRequest = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja excluir esta solicitação?')) return;
    
    if (!isFirebaseConfigured) {
      // Demo Mode
      setRequests(prev => prev.filter(r => r.id !== id));
      return;
    }

    try {
      await deleteDoc(doc(db, 'requests', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `requests/${id}`);
    }
  };

  const filteredRequests = requests.filter(r => {
    const matchesSearch = 
      (r.userName || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
      (r.description || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterType === 'Todos' || r.peripheralType === filterType;
    const matchesTab = activeTab === 'active' ? r.status !== 'delivered' : r.status === 'delivered';
    return matchesSearch && matchesFilter && matchesTab;
  });

  // Stats data
  const getStatsData = () => {
    const counts: Record<string, number> = {};
    requests.forEach(r => {
      counts[r.peripheralType] = (counts[r.peripheralType] || 0) + r.quantity;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  };

  const getReasonData = () => {
    const counts: Record<string, number> = {};
    requests.forEach(r => {
      const label = REASON_LABELS[r.requestReason];
      counts[label] = (counts[label] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  };

  const getUserStatsData = () => {
    const counts: Record<string, number> = {};
    requests.forEach(r => {
      counts[r.userName] = (counts[r.userName] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  };

  const getUrgencyData = () => {
    const counts: Record<string, number> = {};
    requests.forEach(r => {
      const label = URGENCY_LABELS[r.urgency];
      counts[label] = (counts[label] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  };

  const exportToCSV = () => {
    const headers = [
      'ID',
      'Usuario',
      'Tipo de Periferico',
      'Quantidade',
      'Motivo',
      'Urgencia',
      'Status',
      'Data de Criacao',
      'Data de Entrega',
      'Descricao'
    ];

    const csvRows = requests.map(r => [
      r.id,
      `"${r.userName.replace(/"/g, '""')}"`,
      r.peripheralType,
      r.quantity,
      REASON_LABELS[r.requestReason],
      URGENCY_LABELS[r.urgency],
      STATUS_LABELS[r.status],
      new Date(r.createdAt).toLocaleDateString('pt-BR'),
      r.deliveryDate ? new Date(r.deliveryDate).toLocaleDateString('pt-BR') : '-',
      `"${(r.description || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [
      headers.join(','),
      ...csvRows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([`\ufeff${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `solicitacoes_perifericos_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const COLORS = ['#3483FA', '#FFF159', '#00A650', '#FF5A5F', '#7E57C2', '#26C6DA'];
  const URGENCY_CHART_COLORS: Record<string, string> = {
    'Baixa': '#3483FA',
    'Média': '#FFF159',
    'Alta': '#FF5A5F',
  };

  const handleLogin = async () => {
    setLoginError(null);
    try {
      await loginWithGoogle();
    } catch (error: any) {
      console.error('Login error:', error);
      if (error.code === 'auth/configuration-not-found') {
        setLoginError('Provedor de login "Google" não ativado no Console do Firebase. Ative-o em Build > Authentication > Sign-in method.');
      } else {
        setLoginError('Erro ao fazer login: ' + (error.message || 'Erro desconhecido'));
      }
    }
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ml-bg">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-ml-blue border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-bold text-gray-500 uppercase tracking-widest">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ml-bg p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-8 rounded-lg shadow-xl max-w-md w-full text-center"
        >
          <img 
            src="https://http2.mlstatic.com/frontend-assets/ml-web-navigation/ui-navigation/5.21.22/mercadolibre/logo__large_plus.png" 
            alt="Mercado Livre" 
            className="h-10 w-auto mx-auto mb-8"
            referrerPolicy="no-referrer"
          />
          <h1 className="text-2xl font-bold mb-2">Reposição de Periféricos</h1>
          <p className="text-gray-500 mb-8">Faça login com sua conta Google para solicitar ou gerenciar periféricos.</p>
          
          {isFirebaseConfigured ? (
            <div className="space-y-4">
              {loginError && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm text-left">
                  <p className="font-bold mb-1 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Erro de Configuração
                  </p>
                  <p>{loginError}</p>
                  <button 
                    onClick={() => setForceDemoMode(true)}
                    className="mt-3 text-red-600 font-bold hover:underline"
                  >
                    Usar Modo Demo (Offline)
                  </button>
                </div>
              )}
              <button 
                onClick={handleLogin}
                className="w-full bg-ml-blue text-white py-4 rounded-lg font-bold flex items-center justify-center gap-3 hover:bg-ml-blue/90 transition-all shadow-lg shadow-ml-blue/20 active:scale-95"
              >
                <LogIn className="w-5 h-5" />
                Entrar com Google
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-sm mb-4">
                <p className="font-bold mb-1">Modo de Demonstração Ativo</p>
                <p>O Firebase não foi configurado. Seus dados serão salvos localmente neste navegador.</p>
              </div>
              <button 
                onClick={() => setIsAuthReady(true)}
                className="w-full bg-ml-blue text-white py-4 rounded-lg font-bold flex items-center justify-center gap-3 hover:bg-ml-blue/90 transition-all shadow-lg shadow-ml-blue/20 active:scale-95"
              >
                <Monitor className="w-5 h-5" />
                Acessar App (Demo)
              </button>
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ml-bg text-ml-text font-sans selection:bg-ml-blue/20">
        {/* Header */}
        <header className="bg-ml-yellow border-b border-black/5 sticky top-0 z-10 shadow-sm">
          <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <img 
                src="https://http2.mlstatic.com/frontend-assets/ml-web-navigation/ui-navigation/5.21.22/mercadolibre/logo__large_plus.png" 
                alt="Mercado Livre" 
                className="h-8 w-auto"
                referrerPolicy="no-referrer"
              />
              <div className="h-6 w-[1px] bg-black/10 mx-1 hidden sm:block" />
              <div className="hidden sm:block">
                <p className="text-[10px] uppercase tracking-widest font-bold text-ml-text/60">Reposição de Periféricos</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {!isFirebaseConfigured && (
                <div className="bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border border-amber-200">
                  Modo Demo
                </div>
              )}
              <div className="hidden md:flex flex-col items-end">
                <p className="text-xs font-bold">{user.displayName}</p>
                {isAdmin && (
                  <span className="text-[9px] font-bold text-ml-blue uppercase tracking-wider bg-ml-blue/10 px-1.5 py-0.5 rounded">
                    Administrador
                  </span>
                )}
              </div>
              <button 
                onClick={logout}
                className="p-2 hover:bg-black/5 rounded-full transition-colors text-gray-600"
                title="Sair"
              >
                <LogOut className="w-4 h-4" />
              </button>
              {isAdmin && (
                <button 
                  onClick={() => window.location.reload()}
                  className="p-2 hover:bg-black/5 rounded-full transition-colors text-gray-600"
                  title="Atualizar Página"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              )}
              <button 
                onClick={() => setIsFormOpen(true)}
                className="bg-ml-blue text-white px-5 py-2 rounded-md text-sm font-semibold flex items-center gap-2 hover:bg-ml-blue/90 transition-all shadow-sm active:scale-95"
              >
                <Plus className="w-4 h-4" />
                Nova Solicitação
              </button>
            </div>
          </div>
        </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {/* Stats & Filters */}
        {firestoreError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3 text-red-700 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <div>
              <p className="font-bold">Erro de Sincronização</p>
              <p>{firestoreError}</p>
              <button 
                onClick={() => window.location.reload()} 
                className="mt-2 text-xs font-bold underline hover:no-underline"
              >
                Tentar Recarregar Página
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-5 rounded-lg border border-gray-200 shadow-sm">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Total de Pedidos</p>
            <p className="text-3xl font-bold">{requests.length}</p>
          </div>
          <div className="bg-white p-5 rounded-lg border border-gray-200 shadow-sm">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Pendentes</p>
            <p className="text-3xl font-bold text-amber-500">{requests.filter(r => r.status === 'pending').length}</p>
          </div>
          <div className="bg-white p-5 rounded-lg border border-gray-200 shadow-sm">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Encomendados</p>
            <p className="text-3xl font-bold text-ml-blue">{requests.filter(r => r.status === 'ordered').length}</p>
          </div>
          <div className="bg-white p-5 rounded-lg border border-gray-200 shadow-sm">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Entregues</p>
            <p className="text-3xl font-bold text-green-500">{requests.filter(r => r.status === 'delivered').length}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 mb-6 overflow-x-auto">
          <button
            onClick={() => setActiveTab('active')}
            className={`px-6 py-3 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'active' 
                ? 'border-ml-blue text-ml-blue' 
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            <Monitor className="w-4 h-4" />
            Solicitações Ativas
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-6 py-3 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'history' 
                ? 'border-ml-blue text-ml-blue' 
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            <History className="w-4 h-4" />
            Histórico / Entregues
          </button>
          {isAdmin && (
            <button
              onClick={() => setActiveTab('stats')}
              className={`px-6 py-3 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'stats' 
                  ? 'border-ml-blue text-ml-blue' 
                  : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              Estatísticas (Admin)
            </button>
          )}
        </div>

        {activeTab !== 'stats' ? (
          <>
            {/* Search and Filter Bar */}
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input 
                  type="text" 
                  placeholder="Buscar por usuário ou descrição..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-ml-blue/20 transition-all text-sm"
                />
              </div>
              <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1">
                <Filter className="w-4 h-4 text-gray-400" />
                <select 
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="bg-transparent text-sm focus:outline-none pr-4 cursor-pointer py-2"
                >
                  <option value="Todos">Todos os Tipos</option>
                  {PERIPHERAL_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
              {isAdmin && (
                <button 
                  onClick={() => window.location.reload()}
                  className="bg-white border border-gray-200 rounded-lg px-4 py-3 flex items-center gap-2 text-sm font-bold text-gray-600 hover:bg-gray-50 transition-all active:scale-95"
                  title="Atualizar Dados"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span className="hidden sm:inline">Atualizar</span>
                </button>
              )}
            </div>

            {/* Requests List */}
            <div className="space-y-4 pb-12">
              <AnimatePresence mode="popLayout">
                {filteredRequests.length === 0 ? (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.3 }}
                    className="bg-white border border-dashed border-gray-300 rounded-lg p-12 text-center"
                  >
                    <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                      <AlertCircle className="text-gray-400 w-6 h-6" />
                    </div>
                    <h3 className="text-gray-900 font-medium">
                      {activeTab === 'active' 
                        ? 'Nenhuma solicitação ativa encontrada' 
                        : 'Nenhum histórico de entregas encontrado'}
                    </h3>
                    <p className="text-gray-500 text-sm mt-1">
                      {searchTerm || filterType !== 'Todos' 
                        ? 'Tente ajustar seus filtros de busca.' 
                        : activeTab === 'active' 
                          ? 'Todas as solicitações foram concluídas ou ainda não foram criadas.' 
                          : 'As solicitações aparecerão aqui assim que forem marcadas como entregues.'}
                    </p>
                  </motion.div>
                ) : (
                  filteredRequests.map((request) => {
                    const Icon = TYPE_ICONS[request.peripheralType] || MoreHorizontal;
                    const StatusIcon = STATUS_ICONS[request.status];
                    const ReasonIcon = REASON_ICONS[request.requestReason];
                    
                    return (
                      <motion.div
                        key={request.id}
                        layout
                        initial={{ opacity: 0, y: -20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, x: -20, scale: 0.95 }}
                        transition={{ 
                          layout: { type: "spring", stiffness: 300, damping: 30 },
                          type: "spring",
                          stiffness: 400,
                          damping: 30,
                          mass: 0.8,
                          opacity: { duration: 0.2 }
                        }}
                        className="bg-white border border-gray-200 rounded-lg p-5 shadow-sm hover:shadow-md transition-shadow group relative overflow-hidden"
                      >
                        {/* Urgency Indicator Bar */}
                        <div className={`absolute left-0 top-0 bottom-0 w-1 ${
                          request.urgency === 'high' ? 'bg-red-500' :
                          request.urgency === 'medium' ? 'bg-amber-500' :
                          'bg-ml-blue'
                        }`} />

                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div className="w-12 h-12 bg-gray-50 rounded-lg flex items-center justify-center shrink-0 border border-gray-100">
                              <Icon className="w-6 h-6 text-gray-600" />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <h3 className="font-bold text-gray-900">{request.userName}</h3>
                                {(request.userEmail === 'claytonper.novaes@mercadolivre.com' || request.userEmail === 'claytonnovaes01@gmail.com') && (
                                  <span className="text-[9px] font-bold text-ml-blue uppercase tracking-wider bg-ml-blue/10 px-1.5 py-0.5 rounded">
                                    Admin
                                  </span>
                                )}
                                {isAdmin && request.userEmail !== 'claytonper.novaes@mercadolivre.com' && request.userEmail !== 'claytonnovaes01@gmail.com' && (
                                  <span className="text-[10px] text-gray-400 font-normal">
                                    ({request.userEmail})
                                  </span>
                                )}
                                <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${URGENCY_COLORS[request.urgency]}`}>
                                  {URGENCY_LABELS[request.urgency]}
                                </span>
                              </div>
                              
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-2">
                                <div className="flex items-center gap-1.5 text-sm text-gray-600 font-bold">
                                  <span>{request.peripheralType}</span>
                                </div>
                                <div className="flex items-center gap-1 text-[11px] text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                                  <Hash className="w-3 h-3" />
                                  <span>Qtd: {request.quantity}</span>
                                </div>
                                <div className="flex items-center gap-1 text-[11px] text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                                  <ReasonIcon className="w-3 h-3" />
                                  <span>{REASON_LABELS[request.requestReason]}</span>
                                </div>
                              </div>

                              {request.description && (
                                <p className="text-sm text-gray-500 leading-relaxed mb-2">{request.description}</p>
                              )}
                              
                              <div className="space-y-0.5">
                                <p className="text-[11px] text-gray-400">
                                  Solicitado em {new Date(request.createdAt).toLocaleDateString('pt-BR')}
                                </p>
                                {request.deliveryDate && (
                                  <p className="text-[11px] text-green-600 font-bold flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Entregue em {new Date(request.deliveryDate).toLocaleDateString('pt-BR')}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-3">
                            <div className={`flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded border ${
                              request.status === 'delivered' ? 'bg-green-50 text-green-700 border-green-100' :
                              request.status === 'ordered' ? 'bg-blue-50 text-ml-blue border-blue-100' :
                              'bg-gray-50 text-gray-600 border-gray-100'
                            }`}>
                              <StatusIcon className="w-3.5 h-3.5" />
                              <span className="uppercase tracking-wide">{STATUS_LABELS[request.status]}</span>
                            </div>
                            
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                {(request.status === 'pending' && (isAdmin || request.userId === user.uid)) && (
                                  <button 
                                    onClick={() => updateStatus(request.id, 'ordered')}
                                    className="p-2 hover:bg-ml-blue/10 text-ml-blue rounded-lg transition-colors"
                                    title="Marcar como Encomendado"
                                  >
                                    <Package className="w-4 h-4" />
                                  </button>
                                )}
                                {(request.status === 'ordered' && (isAdmin || request.userId === user.uid)) && (
                                  <button 
                                    onClick={() => updateStatus(request.id, 'delivered')}
                                    className="p-2 hover:bg-green-50 text-green-600 rounded-lg transition-colors"
                                    title="Marcar como Entregue"
                                  >
                                    <CheckCircle2 className="w-4 h-4" />
                                  </button>
                                )}
                                {(isAdmin || request.userId === user.uid) && (
                                  <button 
                                    onClick={() => deleteRequest(request.id)}
                                    className="p-2 hover:bg-red-50 text-red-600 rounded-lg transition-colors"
                                    title="Excluir Solicitação"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </AnimatePresence>
            </div>
          </>
        ) : (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="space-y-8 pb-12"
          >
            <div className="flex justify-end">
              <button
                onClick={exportToCSV}
                className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg font-bold hover:bg-gray-50 transition-all shadow-sm"
              >
                <Download className="w-4 h-4" />
                Exportar Dados (CSV)
              </button>
              <button
                onClick={() => window.location.reload()}
                className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg font-bold hover:bg-gray-50 transition-all shadow-sm"
              >
                <RefreshCw className="w-4 h-4" />
                Atualizar
              </button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Peripherals Chart */}
              <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-6 flex items-center gap-2">
                  <Package className="w-4 h-4 text-ml-blue" />
                  Periféricos Mais Solicitados (por Qtd)
                </h3>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={getStatsData()} layout="vertical" margin={{ left: 40, right: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f0f0f0" />
                      <XAxis type="number" hide />
                      <YAxis 
                        dataKey="name" 
                        type="category" 
                        width={100} 
                        axisLine={false} 
                        tickLine={false}
                        tick={{ fontSize: 11, fontWeight: 600 }}
                      />
                      <Tooltip 
                        cursor={{ fill: '#f8f8f8' }}
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={20}>
                        {getStatsData().map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Reasons Chart */}
              <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-6 flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-ml-blue" />
                  Motivos das Solicitações
                </h3>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={getReasonData()}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {getReasonData().map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: 11, fontWeight: 600 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Top Users Chart */}
              <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-6 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-ml-blue" />
                  Top 5 Usuários (Solicitações)
                </h3>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={getUserStatsData()} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                      <XAxis 
                        dataKey="name" 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fontSize: 10, fontWeight: 600 }}
                      />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                      <Tooltip 
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      />
                      <Bar dataKey="value" fill="#3483FA" radius={[4, 4, 0, 0]} barSize={30} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Urgency Chart */}
              <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-6 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-ml-blue" />
                  Distribuição de Urgência
                </h3>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={getUrgencyData()}
                        cx="50%"
                        cy="50%"
                        innerRadius={0}
                        outerRadius={80}
                        dataKey="value"
                      >
                        {getUrgencyData().map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={URGENCY_CHART_COLORS[entry.name] || COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: 11, fontWeight: 600 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-6">Resumo Geral</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {getStatsData().slice(0, 4).map((item, idx) => (
                  <div key={idx} className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">{item.name}</p>
                    <p className="text-xl font-bold text-ml-blue">{item.value} un.</p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
        {/* Debug Info (Only for Admin) */}
        {isAdmin && (
          <div className="mt-12 pt-8 border-t border-gray-200">
            <button 
              onClick={() => setShowDebug(!showDebug)}
              className="text-[10px] font-bold text-gray-400 uppercase tracking-widest hover:text-gray-600 transition-colors"
            >
              {showDebug ? 'Esconder Painel de Debug' : 'Mostrar Painel de Debug'}
            </button>
            
            {showDebug && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-4 p-4 bg-gray-900 rounded-lg text-xs font-mono text-green-400 overflow-x-auto"
              >
                <p className="mb-2 text-gray-500">// Informações de Diagnóstico</p>
                <p>Firebase Configurado: {isFirebaseConfigured ? 'SIM' : 'NÃO'}</p>
                <p>Projeto ID: {firebaseConfig.projectId}</p>
                <p>Usuário UID: {user.uid}</p>
                <p>Usuário Email: {user.email}</p>
                <p>Admin Status: {isAdmin ? 'VERDADEIRO' : 'FALSO'}</p>
                <p>Total de Chamados Carregados: {requests.length}</p>
                <p>Filtro Atual: {activeTab} / {filterType}</p>
                <p className="mt-2 text-gray-500">// Último Erro Firestore:</p>
                <p className={firestoreError ? 'text-red-400' : 'text-green-400'}>
                  {firestoreError || 'Nenhum erro detectado'}
                </p>
                
                <div className="mt-4 flex flex-wrap gap-2">
                  <button 
                    onClick={createTestRequest}
                    className="bg-ml-blue text-white px-3 py-1.5 rounded text-[10px] font-bold hover:bg-ml-blue/80"
                  >
                    Criar Chamado de Teste
                  </button>
                  <button 
                    onClick={migrateLocalData}
                    disabled={isMigrating}
                    className="bg-green-600 text-white px-3 py-1.5 rounded text-[10px] font-bold hover:bg-green-700 disabled:opacity-50"
                  >
                    {isMigrating ? 'Migrando...' : 'Migrar Dados Locais para Firebase'}
                  </button>
                </div>
              </motion.div>
            )}
          </div>
        )}
      </main>

      {/* Modal Form */}
      <AnimatePresence>
        {isFormOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFormOpen(false)}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white w-full max-w-xl rounded-lg shadow-2xl overflow-hidden"
            >
              <div className="p-6 bg-ml-yellow border-b border-black/5 flex items-center justify-between">
                <h2 className="text-xl font-bold text-ml-text">Nova Solicitação</h2>
                <button 
                  onClick={() => setIsFormOpen(false)}
                  className="p-2 hover:bg-black/5 rounded-full transition-colors"
                >
                  <X className="w-5 h-5 text-ml-text" />
                </button>
              </div>
              
              <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Nome Completo</label>
                    <input 
                      required
                      type="text" 
                      placeholder="Seu nome completo"
                      value={formUserName}
                      onChange={(e) => setFormUserName(e.target.value)}
                      className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-ml-blue/20 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">E-mail Corporativo</label>
                    <input 
                      required
                      type="email" 
                      placeholder="seu.email@gmail.com"
                      value={formUserEmail}
                      onChange={(e) => setFormUserEmail(e.target.value)}
                      className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-ml-blue/20 transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Tipo de Periférico</label>
                    <select 
                      value={peripheralType}
                      onChange={(e) => setPeripheralType(e.target.value as PeripheralType)}
                      className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-ml-blue/20 transition-all appearance-none cursor-pointer"
                    >
                      {PERIPHERAL_TYPES.map(type => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Quantidade</label>
                    <input 
                      required
                      type="number" 
                      min="1"
                      value={quantity}
                      onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                      className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-ml-blue/20 transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Urgência</label>
                    <select 
                      value={urgency}
                      onChange={(e) => setUrgency(e.target.value as any)}
                      className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-ml-blue/20 transition-all appearance-none cursor-pointer"
                    >
                      <option value="low">Baixa</option>
                      <option value="medium">Média</option>
                      <option value="high">Alta</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Motivo da Solicitação</label>
                    <select 
                      value={requestReason}
                      onChange={(e) => setRequestReason(e.target.value as any)}
                      className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-ml-blue/20 transition-all appearance-none cursor-pointer"
                    >
                      {Object.entries(REASON_LABELS).map(([key, label]) => (
                        <option key={key} value={key}>{label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Data de Entrega (Opcional)</label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input 
                      type="date" 
                      value={formDeliveryDate}
                      onChange={(e) => setFormDeliveryDate(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-ml-blue/20 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Descrição / Notas Adicionais</label>
                  <textarea 
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Forneça detalhes extras..."
                    rows={3}
                    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-ml-blue/20 transition-all resize-none"
                  />
                </div>

                <div className="pt-2">
                  <button 
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full bg-ml-blue text-white py-4 rounded-lg font-bold hover:bg-ml-blue/90 transition-all shadow-lg shadow-ml-blue/20 active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        Enviando...
                      </>
                    ) : (
                      'Enviar Solicitação'
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delivery Confirmation Modal */}
      <AnimatePresence>
        {isDeliveryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDeliveryModalOpen(false)}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white w-full max-w-md rounded-lg shadow-2xl overflow-hidden"
            >
              <div className="p-6 bg-ml-yellow border-b border-black/5 flex items-center justify-between">
                <h2 className="text-xl font-bold text-ml-text">Confirmar Entrega</h2>
                <button 
                  onClick={() => setIsDeliveryModalOpen(false)}
                  className="p-2 hover:bg-black/5 rounded-full transition-colors"
                >
                  <X className="w-5 h-5 text-ml-text" />
                </button>
              </div>
              
              <div className="p-6 space-y-5">
                <p className="text-sm text-gray-600 leading-relaxed">
                  Por favor, informe a data em que o periférico foi entregue ao usuário.
                </p>
                
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Data de Entrega</label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input 
                      type="date" 
                      value={modalDeliveryDate}
                      onChange={(e) => setModalDeliveryDate(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-ml-blue/20 transition-all"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button 
                    onClick={() => setIsDeliveryModalOpen(false)}
                    className="flex-1 px-4 py-3 border border-gray-200 rounded-lg font-bold text-gray-600 hover:bg-gray-50 transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleConfirmDelivery}
                    className="flex-1 bg-green-500 text-white py-3 rounded-lg font-bold hover:bg-green-600 transition-all shadow-lg shadow-green-500/20 active:scale-[0.98]"
                  >
                    Confirmar
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      </div>
  );
}
