import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  LayoutDashboard, ShoppingCart, CreditCard, Package, Users, Building,
  DollarSign, BarChart3, Settings, ShieldAlert, Plus,
} from 'lucide-react';

// ============ TIPOS ============
type Loja = { id: string; nome: string };
type Usuario = {
  id: number; nome: string; usuario: string; senha: string;
  status: 'pendente' | 'aprovado'; isAdmin: boolean; lojaId: string | null;
};
type Categoria = string;
type Produto = {
  id: number; codigo: string; barras: string; nome: string; categoria: string;
  unidade: 'un' | 'kg' | 'fardo' | 'caixa'; conteudo: number | null;
  custo: number; preco: number; precoUn: number | null;
  estoque: number; minimo: number; validade: string; fornecedorId: number | null;
  _estoqueMigrado: boolean;
};
type Cliente = {
  id: number; nome: string; doc: string; telefone: string; email: string;
  limite: number; endereco: string;
};
type Fornecedor = {
  id: number; nome: string; doc: string; telefone: string; email: string; endereco: string;
};
type VendaItem = {
  produtoId: number; nome: string; preco: number; qtd: number;
  tipoItem: 'normal' | 'embalagem' | 'unidade'; unidadeLabel: string;
  baixaPorItem: number; unidadeProduto: string; conteudo: number | null;
};
type Venda = {
  id: number; numero: string; data: string; clienteId: number | null;
  clienteNome: string; itens: VendaItem[]; subtotal: number; desconto: number;
  total: number; formaPagamento: string;
};
type ContaPagar = {
  id: number; desc: string; fornecedorId: number | null; venc: string;
  valor: number; pago: boolean; dataPago?: string;
};
type ContaReceber = {
  id: number; desc: string; clienteId: number | null; venc: string;
  valor: number; pago: boolean; dataRecebimento?: string;
};
type Fiado = {
  id: number; clienteId: number; clienteNome: string; valor: number;
  descricao: string; data: string; pago: boolean; dataPago?: string;
};
type CaixaMovimento = {
  id: number; tipo: 'venda' | 'sangria' | 'suprimento' | 'recebimento';
  valor: number; descricao: string; forma?: string; data: string;
};
type Caixa = {
  aberto: boolean; abertura: string | null; valorInicial: number;
  movimentos: CaixaMovimento[]; fechamentos: CaixaFechamento[];
};
type CaixaFechamento = {
  id: number; abertura: string; fechamento: string; valorInicial: number;
  total: number; movimentos: CaixaMovimento[];
};
type LojaConfig = {
  nome: string; cnpj: string; telefone: string; email: string;
  endereco: string; logo: string;
};

// ============ SUPABASE ============
// Chaves ficam no arquivo .env (fora do GitHub). Veja .env.example
// Se as chaves não estiverem no build (ex.: GitHub Pages sem os Secrets),
// o app continua funcionando só com localStorage, sem travar na abertura.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

// ============ LOJAS ============
const LOJAS: Loja[] = [
  { id: 'jb', nome: 'J B de Castilhos' },
  { id: 'artigas', nome: 'Av. Artigas' },
];

// ============ LOCALSTORAGE DB ============
let lojaAtualId = 'jb';

const DB = {
  get: (k: string, d: any) => {
    try {
      const prefix = k === 'usuarios' ? 'conv_global_' : 'conv_' + lojaAtualId + '_';
      const r = localStorage.getItem(prefix + k);
      return r === null ? d : JSON.parse(r);
    } catch { return d; }
  },
  set: (k: string, v: any) => {
    try {
      const prefix = k === 'usuarios' ? 'conv_global_' : 'conv_' + lojaAtualId + '_';
      localStorage.setItem(prefix + k, JSON.stringify(v));
      return true;
    } catch { return false; }
  },
};

// ============ SEED DATA ============
const SEED_CATS: Categoria[] = [
  'Bebidas','Cigarro','Salgadinho','Doce','Higiene','Limpeza','Congelados','Padaria','Outros',
];
const SEED_USERS: Usuario[] = [
  { id: 1, nome: 'Administrador', usuario: 'adm1234', senha: 'adm1234', status: 'aprovado', isAdmin: true, lojaId: null },
  { id: 2, nome: 'Operador JB', usuario: 'op_jb', senha: '1234', status: 'aprovado', isAdmin: false, lojaId: 'jb' },
  { id: 3, nome: 'Operador Artigas', usuario: 'op_artigas', senha: '1234', status: 'aprovado', isAdmin: false, lojaId: 'artigas' },
];
const SEED_LOJA: LojaConfig = { nome: 'Nova Loja', cnpj: '', telefone: '', email: '', endereco: '', logo: '' };

// ============ HELPERS ============
const r3 = (n: number) => Math.round((Number(n) || 0) * 1000) / 1000;
const fmtMoney = (v: number) => 'R$ ' + (Number(v) || 0).toFixed(2).replace('.', ',');
const fmtData = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR');
};
const fmtDataHora = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};
const esc = (s: any) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const nextId = (arr: any[]) => arr.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
const hoje = () => new Date().toISOString().slice(0, 10);

const unLabel = (un: string, qtd: number) => {
  const n = Number(qtd);
  if (un === 'kg') return 'kg';
  if (un === 'fardo') return n === 1 ? 'fardo' : 'fardos';
  if (un === 'caixa') return n === 1 ? 'caixa' : 'caixas';
  return 'un';
};
const fmtQty = (qtd: number, un: string) => {
  const n = Number(qtd) || 0;
  if (un === 'kg') return n.toFixed(3) + ' kg';
  return n + ' ' + unLabel(un, n);
};
const isEmbalagem = (p: Produto) =>
  (p.unidade === 'fardo' || p.unidade === 'caixa') && Number(p.conteudo) > 0;
const estoqueEmbalagens = (p: Produto) =>
  isEmbalagem(p) ? Math.floor(Number(p.estoque) / Number(p.conteudo)) : 0;
const estoqueRestoUn = (p: Produto) =>
  isEmbalagem(p) ? r3(Number(p.estoque) - (estoqueEmbalagens(p) * Number(p.conteudo))) : 0;
const descEstoque = (p: Produto) => {
  if (!isEmbalagem(p)) return fmtQty(p.estoque, p.unidade);
  const emb = estoqueEmbalagens(p);
  const resto = estoqueRestoUn(p);
  const lbl = emb === 1 ? p.unidade : p.unidade + 's';
  return emb + ' ' + lbl + (resto > 0 ? ' + ' + resto + ' un' : '');
};

const migrarProdutos = (lista: Produto[]) => {
  if (!Array.isArray(lista)) return;
  lista.forEach((p) => {
    if (!p.unidade) p.unidade = 'un';
    if (p.conteudo === undefined || p.conteudo === null) p.conteudo = null;
    const emb = (p.unidade === 'fardo' || p.unidade === 'caixa') && Number(p.conteudo) > 0;
    if (emb && !p._estoqueMigrado) {
      p.estoque = r3(Number(p.estoque || 0) * Number(p.conteudo));
      p.minimo = r3(Number(p.minimo || 0) * Number(p.conteudo));
      p._estoqueMigrado = true;
    }
  });
};

// ============ NUVEM ============
// Fila de envios: um envio só começa depois que o anterior termina.
// Isso impede que um estado antigo (ex.: logo antes de uma venda) sobrescreva
// um estado mais novo na nuvem quando as respostas chegam fora de ordem.
let pushQueue: Promise<boolean> = Promise.resolve(true);

const pushToCloud = async (
  categorias: Categoria[], produtos: Produto[], clientes: Cliente[],
  fornecedores: Fornecedor[], vendas: Venda[], contasPagar: ContaPagar[],
  contasReceber: ContaReceber[], fiados: Fiado[], loja: LojaConfig, caixa: Caixa,
  usuarios: Usuario[]
): Promise<boolean> => {
  const run = async (): Promise<boolean> => {
    if (!supabase) {
      console.warn('☁️ [Sync] Sem conexão com a nuvem (chaves não configuradas) — dados só no navegador.');
      return false;
    }
    try {
      const estado = { categorias, produtos, clientes, fornecedores, vendas, contasPagar, contasReceber, fiados, loja, caixa };
      const r1 = await supabase.from('app_state').upsert({
        id: 'conveniencia_' + lojaAtualId,
        data: estado,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' });
      if (r1.error) throw r1.error;
      const r2 = await supabase.from('app_state').upsert({
        id: 'conveniencia_usuarios_global',
        data: { usuarios },
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' });
      if (r2.error) throw r2.error;
      console.log(`☁️ [Sync] Enviado para a nuvem: loja "${lojaAtualId}" às ${new Date().toLocaleTimeString('pt-BR')}`);
      return true;
    } catch (err) {
      console.error('❌ [Sync] Erro ao enviar para a nuvem:', err);
      return false;
    }
  };
  pushQueue = pushQueue.then(run);
  return pushQueue;
};

const pullFromCloud = async (
  setState: (s: any) => void
) => {
  if (!supabase) {
    console.warn('☁️ [Sync] Sem conexão com a nuvem (chaves não configuradas) — nada para receber.');
    return;
  }
  try {
    const resultado: any = {};
    const { data: gData } = await supabase.from('app_state').select('data').eq('id', 'conveniencia_usuarios_global').single();
    if (gData?.data?.usuarios?.length) {
      resultado.usuarios = gData.data.usuarios;
    }
    const { data, error } = await supabase.from('app_state').select('data').eq('id', 'conveniencia_' + lojaAtualId).single();
    if (error && error.code !== 'PGRST116') throw error;
    if (data?.data) {
      const d = data.data;
      resultado.categorias = d.categorias;
      resultado.produtos = d.produtos;
      resultado.clientes = d.clientes;
      resultado.fornecedores = d.fornecedores;
      resultado.vendas = d.vendas;
      resultado.contasPagar = d.contasPagar;
      resultado.contasReceber = d.contasReceber;
      resultado.fiados = d.fiados;
      resultado.loja = d.loja;
      if (d.caixa) {
        resultado.caixa = {
          ...d.caixa,
          movimentos: Array.isArray(d.caixa.movimentos) ? d.caixa.movimentos : [],
          fechamentos: Array.isArray(d.caixa.fechamentos) ? d.caixa.fechamentos : [],
        };
      }
    }
    if (Object.keys(resultado).length) {
      console.log(`☁️ [Sync] Recebido da nuvem: loja "${lojaAtualId}" às ${new Date().toLocaleTimeString('pt-BR')}`);
      setState(resultado);
    } else {
      console.log(`☁️ [Sync] Nuvem sem dados para a loja "${lojaAtualId}" (primeiro uso neste navegador).`);
    }
  } catch (err) {
    console.error('❌ [Sync] Erro ao puxar da nuvem:', err);
  }
};

// ============ COMPONENTES ============
const Toast = ({ msg, tipo }: { msg: string; tipo?: 'erro' }) => {
  return (
    <div className={`fixed top-20 right-20 bg-white p-4 rounded-lg shadow-lg border-l-4 ${tipo === 'erro' ? 'border-red-500 text-red-800' : 'border-green-500 text-green-800'} font-semibold text-sm z-[9999] max-w-[360px] flex items-center gap-2`}>
      {msg}
    </div>
  );
};

const ModalOverlay = ({ isOpen, onClose, children }: { id: string; isOpen: boolean; onClose: () => void; children: React.ReactNode }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black/80 z-[1000] flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
};

// ============ PÁGINA PRINCIPAL ============
export default function Index() {
  // Estado global
  const [usuarioLogado, setUsuarioLogado] = useState<Usuario | null>(null);
  const [categorias, setCategorias] = useState<Categoria[]>(SEED_CATS.slice());
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [vendas, setVendas] = useState<Venda[]>([]);
  const [contasPagar, setContasPagar] = useState<ContaPagar[]>([]);
  const [contasReceber, setContasReceber] = useState<ContaReceber[]>([]);
  const [fiados, setFiados] = useState<Fiado[]>([]);
  const [loja, setLoja] = useState<LojaConfig>(SEED_LOJA);
  const [caixa, setCaixa] = useState<Caixa>({ aberto: false, abertura: null, valorInicial: 0, movimentos: [], fechamentos: [] });
  const [usuarios, setUsuarios] = useState<Usuario[]>(SEED_USERS.slice());

  // Navegação e UI
  const [page, setPage] = useState('dashboard');
  const [errorMsg, setErrorMsg] = useState('');
  const [toasts, setToasts] = useState<{ id: number; msg: string; tipo?: 'erro' }[]>([]);
  const [carrinho, setCarrinho] = useState<VendaItem[]>([]);
  const [formaPagSel, setFormaPagSel] = useState('dinheiro');
  const [vendaAtual, setVendaAtual] = useState<Venda | null>(null);
  const [dadosProdutoTemporarios, setDadosProdutoTemporarios] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState<number | null>(null);
  const [clienteEditando, setClienteEditando] = useState<number | null>(null);
  const [fornEditando, setFornEditando] = useState<number | null>(null);
  const [buscaProdutos, setBuscaProdutos] = useState('');
  const [buscaClientes, setBuscaClientes] = useState('');
  const [buscaForn, setBuscaForn] = useState('');
  const [modalAberto, setModalAberto] = useState<string | null>(null);
  const [fiadoAtual, setFiadoAtual] = useState<number | null>(null);
  const [fiadoValor, setFiadoValor] = useState('');
  const [fechamentoDetalhe, setFechamentoDetalhe] = useState<number | null>(null);
  const [trocoAtual, setTrocoAtual] = useState(0);
  const [relDe, setRelDe] = useState(() => new Date(new Date().setDate(1)).toISOString().slice(0, 10));
  const [relAte, setRelAte] = useState(() => hoje());
  const [pdvBusca, setPdvBusca] = useState('');
  const [pdvCliente, setPdvCliente] = useState('');
  const [pdvDesconto, setPdvDesconto] = useState('0');
  const [pagValorRecebido, setPagValorRecebido] = useState('');
  const [caixaValor, setCaixaValor] = useState('0');
  const [movCxTipo, setMovCxTipo] = useState<'sangria' | 'suprimento'>('sangria');
  const [movCxValor, setMovCxValor] = useState('');
  const [movCxObs, setMovCxObs] = useState('');
  const [contaTipo, setContaTipo] = useState<'pagar' | 'receber'>('pagar');
  const [contaDesc, setContaDesc] = useState('');
  const [contaValor, setContaValor] = useState('');
  const [contaVenc, setContaVenc] = useState('');
  const [contaPessoa, setContaPessoa] = useState('');
  const [regNome, setRegNome] = useState('');
  const [regUsuario, setRegUsuario] = useState('');
  const [regSenha, setRegSenha] = useState('');
  const [regSenha2, setRegSenha2] = useState('');
  const [regLoja, setRegLoja] = useState(LOJAS[0].id);
  const [catNome, setCatNome] = useState('');
  const [prodCodigo, setProdCodigo] = useState('');
  const [prodBarras, setProdBarras] = useState('');
  const [prodNome, setProdNome] = useState('');
  const [prodCategoria, setProdCategoria] = useState('');
  const [prodUnidade, setProdUnidade] = useState<'un' | 'kg' | 'fardo' | 'caixa'>('un');
  const [prodConteudo, setProdConteudo] = useState('');
  const [prodCusto, setProdCusto] = useState('0');
  const [prodPreco, setProdPreco] = useState('0');
  const [prodPrecoUn, setProdPrecoUn] = useState('');
  const [prodEstoque, setProdEstoque] = useState('0');
  const [prodMinimo, setProdMinimo] = useState('0');
  const [prodValidade, setProdValidade] = useState('');
  const [prodFornecedor, setProdFornecedor] = useState('');
  const [cliNome, setCliNome] = useState('');
  const [cliDoc, setCliDoc] = useState('');
  const [cliTelefone, setCliTelefone] = useState('');
  const [cliEmail, setCliEmail] = useState('');
  const [cliLimite, setCliLimite] = useState('0');
  const [cliEndereco, setCliEndereco] = useState('');
  const [fornNome, setFornNome] = useState('');
  const [fornDoc, setFornDoc] = useState('');
  const [fornTelefone, setFornTelefone] = useState('');
  const [fornEmail, setFornEmail] = useState('');
  const [fornEndereco, setFornEndereco] = useState('');
  const [lojaNome, setLojaNome] = useState('');
  const [lojaCnpj, setLojaCnpj] = useState('');
  const [lojaTelefone, setLojaTelefone] = useState('');
  const [lojaEmail, setLojaEmail] = useState('');
  const [lojaEndereco, setLojaEndereco] = useState('');

  // Controle de sincronização (pausa a persistência durante carga/pull da nuvem)
  const [syncTick, setSyncTick] = useState(0);
  // Status visual da sincronização exibido no topo: sincronizando | ok | erro | local
  const [syncStatus, setSyncStatus] = useState<'sincronizando' | 'ok' | 'erro' | 'local'>(supabase ? 'sincronizando' : 'local');
  const [syncHora, setSyncHora] = useState('');
  const syncReadyRef = useRef(false);
  const syncingRef = useRef(false);
  // Alteração local ainda não confirmada pela nuvem (ex.: ficou sem internet).
  // Enquanto houver pendência, o recebimento da nuvem NÃO sobrescreve o local.
  const dirtyRef = useRef(false);
  // Sequência dos envios: só o envio mais recente pode limpar a pendência.
  const pushSeqRef = useRef(0);
  const usuariosRef = useRef(usuarios);
  usuariosRef.current = usuarios;

  // Inicialização: carrega o local e já busca a versão da nuvem antes de
  // liberar a persistência automática (nunca sobrescreve a nuvem com vazio).
  useEffect(() => {
    const u = DB.get('usuarios', SEED_USERS);
    if (Array.isArray(u) && u.length) setUsuarios(u);
    carregarDadosLoja();
    sincronizarNuvem();
  }, []);

  const carregarDadosLoja = useCallback(() => {
    setCategorias(DB.get('categorias', SEED_CATS).length ? DB.get('categorias', SEED_CATS) : SEED_CATS.slice());
    const listaProdutos: Produto[] = DB.get('produtos', []);
    migrarProdutos(listaProdutos);
    setProdutos(listaProdutos);
    setClientes(DB.get('clientes', []));
    setFornecedores(DB.get('fornecedores', []));
    setVendas(DB.get('vendas', []));
    setContasPagar(DB.get('contasPagar', []));
    setContasReceber(DB.get('contasReceber', []));
    setFiados(DB.get('fiados', []));
    setLoja(DB.get('loja', SEED_LOJA));
    const c = DB.get('caixa', { aberto: false, abertura: null, valorInicial: 0, movimentos: [], fechamentos: [] });
    setCaixa({
      aberto: !!c.aberto,
      abertura: c.abertura || null,
      valorInicial: Number(c.valorInicial) || 0,
      movimentos: Array.isArray(c.movimentos) ? c.movimentos : [],
      fechamentos: Array.isArray(c.fechamentos) ? c.fechamentos : [],
    });
  }, []);

  // Refs sempre atualizadas (para salvar() manual nunca gravar estado velho)
  const stateRef = useRef({ categorias, produtos, clientes, fornecedores, vendas, contasPagar, contasReceber, fiados, loja, caixa, usuarios });
  stateRef.current = { categorias, produtos, clientes, fornecedores, vendas, contasPagar, contasReceber, fiados, loja, caixa, usuarios };

  const salvar = useCallback((estadoOverride?: any) => {
    if (syncingRef.current) return true;
    const s = estadoOverride || stateRef.current;
    let ok = true;
    ok = DB.set('categorias', s.categorias) && ok;
    ok = DB.set('produtos', s.produtos) && ok;
    ok = DB.set('clientes', s.clientes) && ok;
    ok = DB.set('fornecedores', s.fornecedores) && ok;
    ok = DB.set('vendas', s.vendas) && ok;
    ok = DB.set('contasPagar', s.contasPagar) && ok;
    ok = DB.set('contasReceber', s.contasReceber) && ok;
    ok = DB.set('fiados', s.fiados) && ok;
    ok = DB.set('loja', s.loja) && ok;
    ok = DB.set('caixa', s.caixa) && ok;
    ok = DB.set('usuarios', s.usuarios) && ok;
    dirtyRef.current = true;
    const seq = ++pushSeqRef.current;
    if (supabase) setSyncStatus('sincronizando');
    pushToCloud(s.categorias, s.produtos, s.clientes, s.fornecedores, s.vendas, s.contasPagar, s.contasReceber, s.fiados, s.loja, s.caixa, s.usuarios)
      .then((enviou) => {
        // Só limpa a pendência se este ainda for o envio mais recente
        if (enviou && seq === pushSeqRef.current) {
          dirtyRef.current = false;
          setSyncStatus('ok');
          setSyncHora(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        } else if (!enviou && seq === pushSeqRef.current) {
          setSyncStatus(supabase ? 'erro' : 'local');
        }
      });
    return ok;
  }, []);

  // Persistência automática: sempre que qualquer dado muda, grava no navegador + nuvem.
  // Pausada enquanto a carga inicial / pull da nuvem está em andamento, para nunca
  // sobrescrever a nuvem com o estado local ainda vazio (navegador novo).
  useEffect(() => {
    if (!syncReadyRef.current || syncingRef.current) return;
    salvar();
  }, [categorias, produtos, clientes, fornecedores, vendas, contasPagar, contasReceber, fiados, loja, caixa, usuarios, syncTick, salvar]);

  const sincronizarNuvem = useCallback(async () => {
    if (!supabase) { setSyncStatus('local'); return; }
    // Se houver alteração local ainda não enviada (ex.: ficou sem internet),
    // envia o estado atual em vez de receber — nunca sobrescreve edição local.
    if (dirtyRef.current) {
      setSyncStatus('sincronizando');
      const s = stateRef.current;
      const seq = ++pushSeqRef.current;
      const enviou = await pushToCloud(s.categorias, s.produtos, s.clientes, s.fornecedores, s.vendas, s.contasPagar, s.contasReceber, s.fiados, s.loja, s.caixa, s.usuarios);
      if (enviou && seq === pushSeqRef.current) {
        dirtyRef.current = false;
        setSyncStatus('ok');
        setSyncHora(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      } else if (seq === pushSeqRef.current) {
        setSyncStatus('erro');
      }
      return;
    }
    setSyncStatus('sincronizando');
    syncingRef.current = true;
    try {
      await pullFromCloud((s: any) => {
        const cur = stateRef.current;
        setCategorias(s.categorias || cur.categorias);
        setProdutos(s.produtos || cur.produtos);
        setClientes(s.clientes || cur.clientes);
        setFornecedores(s.fornecedores || cur.fornecedores);
        setVendas(s.vendas || cur.vendas);
        setContasPagar(s.contasPagar || cur.contasPagar);
        setContasReceber(s.contasReceber || cur.contasReceber);
        setFiados(s.fiados || cur.fiados);
        setLoja(s.loja || cur.loja);
        // Merge do caixa: nunca apaga movimentos locais que ainda não estão na nuvem
        // (ex.: venda recém-finalizada cujo envio ainda não concluiu).
        if (s.caixa) {
          const local = cur.caixa;
          const remoto = s.caixa;
          const idsRemoto = new Set((remoto.movimentos || []).map((m: any) => m.id));
          const extrasLocais = (local.movimentos || []).filter((m: any) => !idsRemoto.has(m.id));
          const idsFechRemoto = new Set((remoto.fechamentos || []).map((f: any) => f.id));
          const fechExtras = (local.fechamentos || []).filter((f: any) => !idsFechRemoto.has(f.id));
          const mesmoCaixa = local.abertura && remoto.abertura && local.abertura === remoto.abertura;
          setCaixa({
            ...remoto,
            movimentos: [...(remoto.movimentos || []), ...extrasLocais].sort((a: any, b: any) => new Date(a.data).getTime() - new Date(b.data).getTime()),
            fechamentos: [...(remoto.fechamentos || []), ...fechExtras],
            // Se for o mesmo caixa aberto, mantém o valor inicial local (mais recente)
            valorInicial: mesmoCaixa ? local.valorInicial : remoto.valorInicial,
            aberto: mesmoCaixa ? local.aberto : remoto.aberto,
            abertura: mesmoCaixa ? local.abertura : remoto.abertura,
          });
        } else {
          setCaixa(s.caixa || cur.caixa);
        }
        setUsuarios(s.usuarios || cur.usuarios);
      });
      setSyncStatus('ok');
      setSyncHora(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch {
      setSyncStatus('erro');
    } finally {
      syncingRef.current = false;
      syncReadyRef.current = true;
      setSyncTick((t) => t + 1);
    }
  }, []);

  // Sincronização automática contínua: ao abrir/voltar ao app, ao reconectar
  // a internet e a cada 60s enquanto estiver aberto. Assim o APK/.exe (que
  // carrega a página do GitHub Pages) mantém tudo atualizado sem ação manual.
  useEffect(() => {
    const aoVoltar = () => { sincronizarNuvem(); };
    const aoVisivel = () => { if (document.visibilityState === 'visible') sincronizarNuvem(); };
    window.addEventListener('focus', aoVoltar);
    window.addEventListener('online', aoVoltar);
    document.addEventListener('visibilitychange', aoVisivel);
    const timer = setInterval(() => { if (document.visibilityState === 'visible') sincronizarNuvem(); }, 60000);
    return () => {
      window.removeEventListener('focus', aoVoltar);
      window.removeEventListener('online', aoVoltar);
      document.removeEventListener('visibilitychange', aoVisivel);
      clearInterval(timer);
    };
  }, [sincronizarNuvem]);

  const toast = (msg: string, tipo?: 'erro') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, msg, tipo }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  };

  // Usuários são globais: persiste isolado (local + nuvem) sem tocar nos dados da loja
  const salvarUsuarios = useCallback((lista: Usuario[]) => {
    DB.set('usuarios', lista);
    if (!supabase) return;
    supabase.from('app_state').upsert({
      id: 'conveniencia_usuarios_global',
      data: { usuarios: lista },
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' }).then(() => {}, () => {});
  }, []);

  const abrirModal = (id: string) => setModalAberto(id);
  const fecharModal = (force = false) => {
    if (modalAberto === 'modal-produto' && dadosProdutoTemporarios && !force) {
      if (!confirm('⚠️ Há dados não salvos. Fechar mesmo assim?')) return;
      setDadosProdutoTemporarios(false);
    }
    setModalAberto(null);
  };

  // Tecla Escape fecha o modal aberto (com a mesma proteção do produto)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (modalAberto === 'modal-produto' && dadosProdutoTemporarios) {
        if (!confirm('⚠️ Há dados não salvos. Fechar mesmo assim?')) return;
        setDadosProdutoTemporarios(false);
      }
      setModalAberto(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalAberto, dadosProdutoTemporarios]);

  const imprimirCupom = (larg: number) => {
    if (!vendaAtual) return;
    const v = vendaAtual;
    const width = larg === 58 ? '58mm' : '80mm';
    const widthContent = larg === 58 ? '52mm' : '76mm';
    const fontSize = larg === 58 ? '10px' : '11px';
    const logoMaxW = larg === 58 ? '44mm' : '68mm';
    const itens = v.itens.map((it) => {
      let qtdLabel: string;
      if (it.tipoItem === 'embalagem') qtdLabel = it.qtd + ' ' + (it.qtd === 1 ? it.unidadeLabel : it.unidadeLabel + 's') + ' (' + r3(it.qtd * Number(it.conteudo || 1)) + ' un)';
      else if (it.tipoItem === 'unidade') qtdLabel = it.qtd + ' un';
      else qtdLabel = fmtQty(it.qtd, it.unidadeProduto);
      return '<p>' + esc(it.nome) + (it.tipoItem === 'unidade' ? ' (un)' : '') + '</p>' +
        '<div class="linha"><span>' + qtdLabel + ' x ' + fmtMoney(it.preco) + '</span><span>' + fmtMoney(it.qtd * it.preco) + '</span></div>';
    }).join('');
    const cupom = '<div class="cupom">' +
      '<div class="cupom-center">' +
        (loja.logo ? '<img class="cupom-logo" src="' + loja.logo + '" alt="logo">' : '') +
        '<h2>' + esc(loja.nome || 'CONVENIÊNCIA') + '</h2>' +
        (loja.cnpj ? '<p class="mini">CNPJ: ' + esc(loja.cnpj) + '</p>' : '') +
        (loja.endereco ? '<p class="mini">' + esc(loja.endereco) + '</p>' : '') +
        (loja.telefone ? '<p class="mini">Tel: ' + esc(loja.telefone) + '</p>' : '') +
      '</div>' +
      '<div class="sep"></div>' +
      '<p><strong>Venda:</strong> ' + esc(v.numero) + '</p>' +
      '<p><strong>Data:</strong> ' + fmtDataHora(v.data) + '</p>' +
      '<p><strong>Cliente:</strong> ' + esc(v.clienteNome) + '</p>' +
      '<h3>ITENS</h3>' + itens +
      '<div class="sep"></div>' +
      '<div class="linha"><span>Subtotal:</span><span>' + fmtMoney(v.subtotal) + '</span></div>' +
      (v.desconto > 0 ? '<div class="linha"><span>Desconto:</span><span>-' + fmtMoney(v.desconto) + '</span></div>' : '') +
      '<div class="linha-total"><span>TOTAL:</span><span>' + fmtMoney(v.total) + '</span></div>' +
      '<p><strong>Pagamento:</strong> ' + esc(v.formaPagamento.toUpperCase()) + '</p>' +
      '<div class="sep"></div>' +
      '<div class="cupom-center mini">Obrigado pela preferência!<br>Volte sempre 😊</div>' +
    '</div>';
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow!.document;
    doc.open();
    doc.write('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Cupom</title><style>' +
      '@page { size: ' + width + ' auto !important; margin: 0 !important; }' +
      'html, body { margin: 0 !important; padding: 0 !important; width: ' + width + '; height: auto !important; }' +
      '* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
      '.cupom { width: ' + widthContent + '; padding: 2mm; font-family: "Courier New", monospace; color: #000; background: #fff; font-size: ' + fontSize + '; line-height: 1.3; }' +
      '.cupom-center { text-align: center; }' +
      '.cupom-logo { max-width: ' + logoMaxW + '; max-height: 18mm; object-fit: contain; margin: 0 auto 4px; display: block; }' +
      'h2 { font-size: 13px; margin: 0 0 2px; }' +
      'h3 { font-size: 11px; margin: 4px 0 2px; padding-top: 4px; border-top: 1px dashed #000; }' +
      'p { margin: 1px 0; }' +
      '.linha { display: flex; justify-content: space-between; margin: 2px 0; }' +
      '.linha-total { display: flex; justify-content: space-between; margin: 6px 0 2px; padding-top: 4px; border-top: 1px solid #000; font-size: 13px; font-weight: bold; }' +
      '.sep { border-top: 1px dashed #000; margin: 6px 0; }' +
      '.mini { font-size: 9px; }' +
    '</style></head><body>' + cupom + '</body></html>');
    doc.close();
    iframe.onload = () => {
      setTimeout(() => {
        try { iframe.contentWindow!.focus(); iframe.contentWindow!.print(); } catch (e) { console.error(e); }
      }, 300);
    };
    setTimeout(() => { if (document.body.contains(iframe)) document.body.removeChild(iframe); }, 60000);
  };

  // ============ RENDER ============
  return (
    <div className="min-h-screen font-sans">
      {/* Login Screen */}
      {!usuarioLogado && (
        <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-[#0b132b] to-[#064e3b]">
          <div className="w-full max-w-md bg-white rounded-2xl p-8 shadow-2xl border-t-8 border-green-500">
            <div className="text-center mb-8">
              <div className="w-48 h-auto mx-auto mb-4">
                <svg viewBox="0 0 260 60" className="w-full h-auto">
                  <text x="50%" y="42" fontFamily="Arial" fontSize="24" fontWeight="bold" fill="#0b132b" textAnchor="middle">CONVENIÊNCIA</text>
                </svg>
              </div>
            </div>
            {errorMsg && (
              <div className="bg-red-50 text-red-700 p-3 rounded-lg text-sm mb-4 text-center">{errorMsg}</div>
            )}
            <form onSubmit={(e) => {
              e.preventDefault();
              const u = (e.target as any).username.value.trim();
              const p = (e.target as any).password.value;
              setErrorMsg('');
              if (!u || !p) { setErrorMsg('Preencha usuário e senha.'); return; }
              const user = usuarios.find((x) => x.usuario?.toLowerCase() === u.toLowerCase() && x.senha === p);
              if (!user) { setErrorMsg('Usuário ou senha inválidos.'); return; }
              if (user.status === 'pendente') { setErrorMsg('⏳ Aguardando aprovação do ADM.'); return; }
              if (user.status !== 'aprovado') { setErrorMsg('Acesso negado.'); return; }
              setUsuarioLogado(user);
              lojaAtualId = user.isAdmin ? LOJAS[0].id : (user.lojaId || LOJAS[0].id);
              carregarDadosLoja();
              sincronizarNuvem();
              setPage('dashboard');
            }}>
              <div className="mb-4">
                <label className="block text-xs font-semibold text-gray-700 mb-1">Usuário</label>
                <input name="username" type="text" placeholder="Digite seu login" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500" />
              </div>
              <div className="mb-6">
                <label className="block text-xs font-semibold text-gray-700 mb-1">Senha</label>
                <input name="password" type="password" placeholder="Digite sua senha" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500" />
              </div>
              <button type="submit" className="w-full py-2 bg-gradient-to-r from-green-500 to-green-600 text-white font-bold rounded-lg hover:opacity-90">🔓 Entrar</button>
            </form>
            <button onClick={abrirModal.bind(null, 'modal-registro')} className="w-full py-2 border border-green-500 text-green-700 font-bold rounded-lg hover:bg-green-50 mt-4">📝 Criar conta (Aguardar aprovação)</button>
          </div>
        </div>
      )}

      {/* Dashboard */}
      {usuarioLogado && (
        <div className="h-screen flex flex-col overflow-hidden">
          <header className="bg-[#0b132b] text-white px-6 py-3 flex justify-between items-center shrink-0 z-10">
            <div className="text-lg font-bold" id="brand-title">{loja.nome || 'CONVENIÊNCIA'}</div>
            <div className="flex items-center gap-4 text-sm">
              {usuarioLogado.isAdmin && (
                <select className="bg-white/10 border border-white/30 text-white px-2 py-1 rounded text-sm focus:outline-none [&>option]:text-black [&>option]:bg-white" value={lojaAtualId} onChange={(e) => {
                  lojaAtualId = e.target.value;
                  carregarDadosLoja();
                  sincronizarNuvem();
                }}>
                  {LOJAS.map((l) => <option key={l.id} value={l.id} className="text-black bg-white">{l.nome}</option>)}
                </select>
              )}
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold border ${syncStatus === 'ok' ? 'bg-green-600 text-white border-green-300' : syncStatus === 'sincronizando' ? 'bg-yellow-500 text-black border-yellow-300' : syncStatus === 'erro' ? 'bg-red-600 text-white border-red-300' : 'bg-gray-500 text-white border-gray-300'}`}
                title={syncStatus === 'ok' ? `Sincronizado com a nuvem às ${syncHora}` : syncStatus === 'sincronizando' ? 'Sincronizando com a nuvem...' : syncStatus === 'erro' ? 'Erro ao sincronizar — verifique a internet' : 'Sem conexão com a nuvem (modo local)'}
              >
                {syncStatus === 'ok' ? `☁️ Sincronizado ${syncHora}` : syncStatus === 'sincronizando' ? '☁️ Sincronizando...' : syncStatus === 'erro' ? '⚠️ Erro ao sincronizar' : '💾 Modo local'}
              </span>
              <span>Olá, <strong>{usuarioLogado.nome}</strong></span>
              <span className="bg-green-600 text-white px-2 py-0.5 rounded text-[10px] font-bold">{usuarioLogado.isAdmin ? 'ADMIN' : 'OPERADOR'}</span>
              <button onClick={() => { if (!confirm('Sair do sistema?')) return; setUsuarioLogado(null); lojaAtualId = 'jb'; }} className="bg-transparent border border-white/30 text-white px-3 py-1 rounded hover:bg-white/10 text-sm">Sair</button>
            </div>
          </header>

          <div className="flex flex-1 overflow-hidden">
            <aside className="w-56 bg-white border-r border-gray-200 shrink-0 overflow-y-auto">
              <nav className="p-4 space-y-1">
                {[
                  { id: 'dashboard', label: '📊 Dashboard', icon: LayoutDashboard },
                  { id: 'pdv', label: '🛒 PDV', icon: ShoppingCart },
                  { id: 'caixa', label: '💰 Caixa', icon: CreditCard },
                  { id: 'produtos', label: '📦 Produtos', icon: Package },
                  { id: 'clientes', label: '👥 Clientes', icon: Users },
                  { id: 'fornecedores', label: '🏢 Fornecedores', icon: Building },
                  { id: 'financeiro', label: '💵 Financeiro', icon: DollarSign },
                  { id: 'relatorios', label: '📈 Relatórios', icon: BarChart3 },
                  { id: 'loja', label: '🏪 Config. da Loja', icon: Settings },
                  ...(usuarioLogado.isAdmin ? [{ id: 'usuarios', label: '👤 Usuários', icon: ShieldAlert }] : []),
                ].map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setPage(item.id)}
                    className={`px-4 py-2 text-sm font-medium rounded-l-lg cursor-pointer transition ${page === item.id ? 'bg-green-50 text-green-700 font-bold border-r-2 border-green-500' : 'text-gray-600 hover:bg-gray-50'}`}
                  >
                    {item.label}
                  </div>
                ))}
              </nav>
            </aside>

            <main className="flex-1 overflow-y-auto bg-gray-50 p-6">
              {page === 'dashboard' && <Dashboard vendas={vendas} produtos={produtos} fiados={fiados} loja={loja} />}
              {page === 'pdv' && <PDV produtos={produtos} clientes={clientes} caixa={caixa} carrinho={carrinho} setCarrinho={setCarrinho} pdvBusca={pdvBusca} setPdvBusca={setPdvBusca} pdvCliente={pdvCliente} setPdvCliente={setPdvCliente} pdvDesconto={pdvDesconto} setPdvDesconto={setPdvDesconto} toast={toast} abrirModal={abrirModal} />}
              {page === 'caixa' && <Caixa caixa={caixa} setCaixa={setCaixa} salvar={salvar} toast={toast} abrirModal={abrirModal} setMovCxTipo={setMovCxTipo} setMovCxValor={setMovCxValor} setMovCxObs={setMovCxObs} setFechamentoDetalhe={setFechamentoDetalhe} />}
              {page === 'produtos' && <Produtos produtos={produtos} setProdutos={setProdutos} categorias={categorias} setCategorias={setCategorias} fornecedores={fornecedores} buscaProdutos={buscaProdutos} setBuscaProdutos={setBuscaProdutos} salvar={salvar} toast={toast} abrirModal={abrirModal} setProdutoEditando={setProdutoEditando} setDadosProdutoTemporarios={setDadosProdutoTemporarios} setProdCodigo={setProdCodigo} setProdBarras={setProdBarras} setProdNome={setProdNome} setProdCategoria={setProdCategoria} setProdUnidade={setProdUnidade} setProdConteudo={setProdConteudo} setProdCusto={setProdCusto} setProdPreco={setProdPreco} setProdPrecoUn={setProdPrecoUn} setProdEstoque={setProdEstoque} setProdMinimo={setProdMinimo} setProdValidade={setProdValidade} setProdFornecedor={setProdFornecedor} />}
              {page === 'clientes' && <Clientes clientes={clientes} setClientes={setClientes} fiados={fiados} buscaClientes={buscaClientes} setBuscaClientes={setBuscaClientes} salvar={salvar} toast={toast} abrirModal={abrirModal} setClienteEditando={setClienteEditando} setCliNome={setCliNome} setCliDoc={setCliDoc} setCliTelefone={setCliTelefone} setCliEmail={setCliEmail} setCliLimite={setCliLimite} setCliEndereco={setCliEndereco} />}
              {page === 'fornecedores' && <Fornecedores fornecedores={fornecedores} setFornecedores={setFornecedores} buscaForn={buscaForn} setBuscaForn={setBuscaForn} salvar={salvar} toast={toast} abrirModal={abrirModal} setFornEditando={setFornEditando} setFornNome={setFornNome} setFornDoc={setFornDoc} setFornTelefone={setFornTelefone} setFornEmail={setFornEmail} setFornEndereco={setFornEndereco} />}
              {page === 'financeiro' && <Financeiro contasPagar={contasPagar} setContasPagar={setContasPagar} contasReceber={contasReceber} setContasReceber={setContasReceber} fornecedores={fornecedores} clientes={clientes} fiados={fiados} setFiados={setFiados} caixa={caixa} setCaixa={setCaixa} salvar={salvar} toast={toast} abrirModal={abrirModal} setContaTipo={setContaTipo} setContaDesc={setContaDesc} setContaValor={setContaValor} setContaVenc={setContaVenc} setContaPessoa={setContaPessoa} setFiadoAtual={setFiadoAtual} setFiadoValor={setFiadoValor} />}
              {page === 'relatorios' && <Relatorios vendas={vendas} produtos={produtos} loja={loja} toast={toast} relDe={relDe} setRelDe={setRelDe} relAte={relAte} setRelAte={setRelAte} />}
              {page === 'loja' && <LojaConfigPage loja={loja} setLoja={setLoja} lojaNome={lojaNome} setLojaNome={setLojaNome} lojaCnpj={lojaCnpj} setLojaCnpj={setLojaCnpj} lojaTelefone={lojaTelefone} setLojaTelefone={setLojaTelefone} lojaEmail={lojaEmail} setLojaEmail={setLojaEmail} lojaEndereco={lojaEndereco} setLojaEndereco={setLojaEndereco} salvar={salvar} toast={toast} produtos={produtos} clientes={clientes} fornecedores={fornecedores} vendas={vendas} fiados={fiados} contasPagar={contasPagar} contasReceber={contasReceber} categorias={categorias} caixa={caixa} usuariosRef={usuariosRef} setCategorias={setCategorias} setProdutos={setProdutos} setClientes={setClientes} setFornecedores={setFornecedores} setVendas={setVendas} setContasPagar={setContasPagar} setContasReceber={setContasReceber} setFiados={setFiados} setCaixa={setCaixa} />}
              {page === 'usuarios' && <UsuariosPage usuarios={usuarios} setUsuarios={setUsuarios} salvarUsuarios={salvarUsuarios} toast={toast} />}
            </main>
          </div>
        </div>
      )}

      {/* Toasts */}
      {toasts.map((t) => (
        <Toast key={t.id} msg={t.msg} tipo={t.tipo} />
      ))}

      {/* Modais */}
      {modalAberto === 'modal-registro' && (
        <ModalOverlay id="modal-registro" isOpen onClose={fecharModal}>
          <div className="p-6">
            <h2 className="text-lg font-bold mb-4">📝 Criar Conta</h2>
            <div className="bg-amber-50 text-amber-800 p-3 rounded text-sm mb-4">Sua conta deve ser aprovada pelo ADM.</div>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (!regNome || !regUsuario || !regSenha) { toast('Preencha todos os campos.', 'erro'); return; }
              if (regSenha.length < 4) { toast('Senha deve ter 4+ caracteres.', 'erro'); return; }
              if (regSenha !== regSenha2) { toast('Senhas não coincidem.', 'erro'); return; }
              if (usuarios.some((x) => x.usuario.toLowerCase() === regUsuario.toLowerCase())) { toast('Usuário já existe.', 'erro'); return; }
              const novo: Usuario = {
                id: nextId(usuarios), nome: regNome, usuario: regUsuario, senha: regSenha,
                status: 'pendente', isAdmin: false, lojaId: regLoja,
              };
              const novaLista = [...usuarios, novo];
              setUsuarios(novaLista);
              salvarUsuarios(novaLista);
              fecharModal();
              setRegNome(''); setRegUsuario(''); setRegSenha(''); setRegSenha2('');
              toast('✅ Cadastro enviado! Aguarde aprovação.');
            }}>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Nome *</label>
                  <input value={regNome} onChange={(e) => setRegNome(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Usuário *</label>
                    <input value={regUsuario} onChange={(e) => setRegUsuario(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" required />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Loja *</label>
                    <select value={regLoja} onChange={(e) => setRegLoja(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" required>
                      {LOJAS.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Senha *</label>
                    <input value={regSenha} onChange={(e) => setRegSenha(e.target.value)} type="password" className="w-full px-2 py-1 border border-gray-300 rounded" required />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Confirmar *</label>
                    <input value={regSenha2} onChange={(e) => setRegSenha2(e.target.value)} type="password" className="w-full px-2 py-1 border border-gray-300 rounded" required />
                  </div>
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
                  <button type="submit" className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">📤 Enviar</button>
                </div>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Produto */}
      {modalAberto === 'modal-produto' && (
        <ModalOverlay id="modal-produto" isOpen onClose={fecharModal}>
          <div className="p-6">
            <h2 className="text-lg font-bold mb-4">{produtoEditando ? '✏️ Editar Produto' : '📦 Novo Produto'}</h2>
            <form onSubmit={(e) => {
              e.preventDefault();
              const unidade = prodUnidade;
              const conteudo = parseFloat(prodConteudo) || 0;
              if ((unidade === 'fardo' || unidade === 'caixa') && conteudo <= 0) { toast('Defina quantas unidades vêm no ' + unidade + '.'); return; }
              const categoriaSel = prodCategoria || (categorias.length ? categorias[0] : 'Geral');
              const dados: Produto = {
                id: produtoEditando ? produtos.find((p) => p.id === produtoEditando)!.id : nextId(produtos),
                codigo: prodCodigo, barras: prodBarras, nome: prodNome, categoria: categoriaSel,
                unidade, conteudo: (unidade === 'fardo' || unidade === 'caixa') ? conteudo : null,
                custo: parseFloat(prodCusto) || 0, preco: parseFloat(prodPreco) || 0,
                precoUn: (unidade === 'fardo' || unidade === 'caixa') ? (parseFloat(prodPrecoUn) || 0) : null,
                estoque: parseFloat(prodEstoque) || 0, minimo: parseFloat(prodMinimo) || 0,
                validade: prodValidade, fornecedorId: prodFornecedor ? parseInt(prodFornecedor) : null,
                _estoqueMigrado: true,
              };
              if (!dados.nome) { toast('Nome obrigatório'); return; }
              if (dados.preco <= 0) { toast('Preço deve ser maior que 0'); return; }
              if (dados.codigo && produtos.find((p) => p.codigo === dados.codigo && p.id !== dados.id)) { toast('Código interno já existe.'); return; }
              if (dados.barras && produtos.find((p) => p.barras === dados.barras && p.id !== dados.id)) { toast('Código de barras já existe.'); return; }
              if (produtoEditando) {
                setProdutos(produtos.map((p) => p.id === dados.id ? { ...p, ...dados } : p));
              } else {
                setProdutos([...produtos, dados]);
              }
              if (!salvar()) { toast('⚠️ Erro ao salvar no navegador.'); return; }
              setDadosProdutoTemporarios(false);
              fecharModal(true);
              setProdCodigo(''); setProdBarras(''); setProdNome(''); setProdCategoria(''); setProdUnidade('un');
              setProdConteudo(''); setProdCusto('0'); setProdPreco('0'); setProdPrecoUn('');
              setProdEstoque('0'); setProdMinimo('0'); setProdValidade(''); setProdFornecedor('');
              toast('✅ Produto salvo');
            }}>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Código Interno</label>
                    <input value={prodCodigo} onChange={(e) => { setProdCodigo(e.target.value); if (!produtoEditando) setDadosProdutoTemporarios(true); }} className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Código de Barras</label>
                    <input value={prodBarras} onChange={(e) => { setProdBarras(e.target.value); if (!produtoEditando) setDadosProdutoTemporarios(true); }} className="w-full px-2 py-1 border border-gray-300 rounded" placeholder="Bipe aqui" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Nome *</label>
                  <input value={prodNome} onChange={(e) => { setProdNome(e.target.value); if (!produtoEditando) setDadosProdutoTemporarios(true); }} className="w-full px-2 py-1 border border-gray-300 rounded" required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Categoria</label>
                    <select value={prodCategoria} onChange={(e) => setProdCategoria(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded">
                      {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Unidade de Venda</label>
                    <select value={prodUnidade} onChange={(e) => setProdUnidade(e.target.value as any)} className="w-full px-2 py-1 border border-gray-300 rounded">
                      <option value="un">Unidade (un)</option>
                      <option value="kg">Quilo (kg)</option>
                      <option value="fardo">Fardo</option>
                      <option value="caixa">Caixa</option>
                    </select>
                  </div>
                </div>
                {(prodUnidade === 'fardo' || prodUnidade === 'caixa') && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Unidades por embalagem *</label>
                      <input value={prodConteudo} onChange={(e) => setProdConteudo(e.target.value)} type="number" min="1" step="1" className="w-full px-2 py-1 border border-gray-300 rounded" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Preço da Unidade Avulsa (R$)</label>
                      <input value={prodPrecoUn} onChange={(e) => setProdPrecoUn(e.target.value)} type="number" min="0" step="0.01" className="w-full px-2 py-1 border border-gray-300 rounded" />
                    </div>
                  </>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Preço de Custo</label>
                    <input value={prodCusto} onChange={(e) => { setProdCusto(e.target.value); if (!produtoEditando) setDadosProdutoTemporarios(true); }} type="number" min="0" step="0.01" className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">{(prodUnidade === 'fardo' || prodUnidade === 'caixa') ? 'Preço do ' + prodUnidade + ' (R$) *' : 'Preço de Venda *'}</label>
                    <input value={prodPreco} onChange={(e) => { setProdPreco(e.target.value); if (!produtoEditando) setDadosProdutoTemporarios(true); }} type="number" min="0" step="0.01" required className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">{(prodUnidade === 'fardo' || prodUnidade === 'caixa') ? 'Estoque (em unidades)' : 'Estoque'}</label>
                    <input value={prodEstoque} onChange={(e) => { setProdEstoque(e.target.value); if (!produtoEditando) setDadosProdutoTemporarios(true); }} type="number" min="0" step="0.001" className="w-full px-2 py-1 border border-gray-300 rounded" />
                    {(prodUnidade === 'fardo' || prodUnidade === 'caixa') && (parseFloat(prodConteudo) || 0) > 0 && (
                      <div className="text-xs text-green-600 font-semibold mt-1">
                        = {Math.floor((parseFloat(prodEstoque) || 0) / (parseFloat(prodConteudo) || 1))} {(Math.floor((parseFloat(prodEstoque) || 0) / (parseFloat(prodConteudo) || 1)) === 1 ? prodUnidade : prodUnidade + 's')}{r3((parseFloat(prodEstoque) || 0) - Math.floor((parseFloat(prodEstoque) || 0) / (parseFloat(prodConteudo) || 1)) * (parseFloat(prodConteudo) || 1)) > 0 ? ' + ' + r3((parseFloat(prodEstoque) || 0) - Math.floor((parseFloat(prodEstoque) || 0) / (parseFloat(prodConteudo) || 1)) * (parseFloat(prodConteudo) || 1)) + ' un' : ''}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">{(prodUnidade === 'fardo' || prodUnidade === 'caixa') ? 'Estoque Mínimo (unidades)' : 'Estoque Mínimo'}</label>
                    <input value={prodMinimo} onChange={(e) => { setProdMinimo(e.target.value); if (!produtoEditando) setDadosProdutoTemporarios(true); }} type="number" min="0" step="0.001" className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Validade</label>
                    <input value={prodValidade} onChange={(e) => setProdValidade(e.target.value)} type="date" className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Fornecedor</label>
                    <select value={prodFornecedor} onChange={(e) => setProdFornecedor(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded">
                      <option value="">--</option>
                      {fornecedores.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
                  <button type="submit" className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">💾 Salvar</button>
                </div>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Categoria */}
      {modalAberto === 'modal-categoria' && (
        <ModalOverlay id="modal-categoria" isOpen onClose={fecharModal}>
          <div className="p-6">
            <h2 className="text-lg font-bold mb-4">🏷️ Nova Categoria</h2>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (!catNome) return;
              if (categorias.some((c) => c.toLowerCase() === catNome.toLowerCase())) { toast('Categoria já existe.'); return; }
              setCategorias([...categorias, catNome].sort());
              salvar();
              fecharModal();
              setCatNome('');
              toast('✅ Categoria adicionada');
            }}>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Nome *</label>
                  <input value={catNome} onChange={(e) => setCatNome(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" required />
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
                  <button type="submit" className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">💾 Salvar</button>
                </div>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Cliente */}
      {modalAberto === 'modal-cliente' && (
        <ModalOverlay id="modal-cliente" isOpen onClose={fecharModal}>
          <div className="p-6">
            <h2 className="text-lg font-bold mb-4">{clienteEditando ? '✏️ Editar Cliente' : '👤 Novo Cliente'}</h2>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (!cliNome) { toast('Nome obrigatório'); return; }
              const dados: Cliente = {
                id: clienteEditando ? clientes.find((c) => c.id === clienteEditando)!.id : nextId(clientes),
                nome: cliNome, doc: cliDoc, telefone: cliTelefone, email: cliEmail,
                limite: parseFloat(cliLimite) || 0, endereco: cliEndereco,
              };
              if (clienteEditando) setClientes(clientes.map((c) => c.id === dados.id ? { ...c, ...dados } : c));
              else setClientes([...clientes, dados]);
              salvar();
              fecharModal();
              setCliNome(''); setCliDoc(''); setCliTelefone(''); setCliEmail(''); setCliLimite('0'); setCliEndereco('');
              toast('✅ Cliente salvo');
            }}>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Nome *</label>
                  <input value={cliNome} onChange={(e) => setCliNome(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">CPF/CNPJ</label>
                    <input value={cliDoc} onChange={(e) => setCliDoc(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Telefone</label>
                    <input value={cliTelefone} onChange={(e) => setCliTelefone(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">E-mail</label>
                    <input value={cliEmail} onChange={(e) => setCliEmail(e.target.value)} type="email" className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Limite de Fiado (R$)</label>
                    <input value={cliLimite} onChange={(e) => setCliLimite(e.target.value)} type="number" min="0" step="0.01" className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Endereço</label>
                  <input value={cliEndereco} onChange={(e) => setCliEndereco(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
                  <button type="submit" className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">💾 Salvar</button>
                </div>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Fornecedor */}
      {modalAberto === 'modal-fornecedor' && (
        <ModalOverlay id="modal-fornecedor" isOpen onClose={fecharModal}>
          <div className="p-6">
            <h2 className="text-lg font-bold mb-4">{fornEditando ? '✏️ Editar Fornecedor' : '🏢 Novo Fornecedor'}</h2>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (!fornNome) { toast('Nome obrigatório'); return; }
              const dados: Fornecedor = {
                id: fornEditando ? fornecedores.find((f) => f.id === fornEditando)!.id : nextId(fornecedores),
                nome: fornNome, doc: fornDoc, telefone: fornTelefone, email: fornEmail, endereco: fornEndereco,
              };
              if (fornEditando) setFornecedores(fornecedores.map((f) => f.id === dados.id ? { ...f, ...dados } : f));
              else setFornecedores([...fornecedores, dados]);
              salvar();
              fecharModal();
              setFornNome(''); setFornDoc(''); setFornTelefone(''); setFornEmail(''); setFornEndereco('');
              toast('✅ Fornecedor salvo');
            }}>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Nome/Razão Social *</label>
                  <input value={fornNome} onChange={(e) => setFornNome(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">CNPJ/CPF</label>
                    <input value={fornDoc} onChange={(e) => setFornDoc(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Telefone</label>
                    <input value={fornTelefone} onChange={(e) => setFornTelefone(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">E-mail</label>
                    <input value={fornEmail} onChange={(e) => setFornEmail(e.target.value)} type="email" className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Endereço</label>
                    <input value={fornEndereco} onChange={(e) => setFornEndereco(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
                  <button type="submit" className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">💾 Salvar</button>
                </div>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Pagamento PDV */}
      {modalAberto === 'modal-pag-pdv' && (
        <ModalOverlay id="modal-pag-pdv" isOpen onClose={fecharModal}>
          <div className="p-6">
            <h2 className="text-lg font-bold mb-4">💳 Finalizar Venda</h2>
            <div className="bg-green-50 border border-green-200 p-4 rounded-lg text-center mb-4">
              <div className="text-xs text-green-600 font-semibold uppercase tracking-wider">Total a Pagar</div>
              <div className="text-2xl font-bold text-green-800">{fmtMoney(carrinho.reduce((s, it) => s + it.qtd * it.preco, 0) - (parseFloat(pdvDesconto) || 0))}</div>
            </div>
            <div className="space-y-3">
              <div className="font-semibold text-sm text-gray-700">Forma de Pagamento</div>
              <div className="grid grid-cols-2 gap-2">
                {['dinheiro', 'pix', 'debito', 'credito', 'fiado'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFormaPagSel(f)}
                    className={`px-3 py-2 rounded border text-sm font-medium ${formaPagSel === f ? 'bg-green-50 border-green-500 text-green-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}
                  >
                    {f === 'dinheiro' ? '💵 Dinheiro' : f === 'pix' ? '💠 PIX' : f === 'debito' ? '💳 Débito' : f === 'credito' ? '💳 Crédito' : '🏪 Fiado'}
                  </button>
                ))}
              </div>
              {formaPagSel === 'dinheiro' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Valor Recebido (R$)</label>
                  <input value={pagValorRecebido} onChange={(e) => setPagValorRecebido(e.target.value)} type="number" min="0" step="0.01" className="w-full px-2 py-1 border border-gray-300 rounded" />
                  {parseFloat(pagValorRecebido) > 0 && parseFloat(pagValorRecebido) >= carrinho.reduce((s, it) => s + it.qtd * it.preco, 0) - (parseFloat(pdvDesconto) || 0) && (
                    <div className="mt-2 p-2 bg-green-50 text-green-800 rounded text-sm font-bold">💵 Troco: {fmtMoney(parseFloat(pagValorRecebido) - (carrinho.reduce((s, it) => s + it.qtd * it.preco, 0) - (parseFloat(pdvDesconto) || 0)))}</div>
                  )}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
              <button type="button" onClick={() => {
                const total = carrinho.reduce((s, it) => s + it.qtd * it.preco, 0) - (parseFloat(pdvDesconto) || 0);
                if (total <= 0) { toast('Total inválido'); return; }
                const clienteId = pdvCliente ? parseInt(pdvCliente) : null;
                if (formaPagSel === 'fiado' && !clienteId) { toast('Selecione um cliente para fiado.', 'erro'); return; }
                if (formaPagSel === 'fiado') {
                  const cli = clientes.find((c) => c.id === clienteId);
                  if (!cli) { toast('Cliente não encontrado.', 'erro'); return; }
                  const saldoAtual = fiados.filter((f) => f.clienteId === clienteId && !f.pago).reduce((s, f) => s + Number(f.valor || 0), 0);
                  if (Number(cli.limite) > 0 && (saldoAtual + total) > Number(cli.limite)) {
                    toast('Limite de fiado excedido.', 'erro');
                    return;
                  }
                }
                const clienteNome = clienteId ? (clientes.find((c) => c.id === clienteId)?.nome || 'Consumidor Final') : 'Consumidor Final';
                toast('✅ Venda registrada!');
                const baixa: Record<number, number> = {};
                carrinho.forEach((it) => { baixa[it.produtoId] = (baixa[it.produtoId] || 0) + r3(it.qtd * it.baixaPorItem); });
                setProdutos(produtos.map((p) => baixa[p.id] ? { ...p, estoque: r3(Math.max(0, Number(p.estoque) - baixa[p.id])) } : p));
                if (formaPagSel === 'fiado') {
                  setFiados([...fiados, { id: nextId(fiados), clienteId: clienteId!, clienteNome, valor: total, descricao: 'Venda', data: new Date().toISOString(), pago: false }]);
                }
                const numero = 'V' + String(nextId(vendas)).padStart(4, '0');
                const venda: Venda = {
                  id: nextId(vendas), numero, data: new Date().toISOString(), clienteId, clienteNome,
                  itens: carrinho.slice(),
                  subtotal: carrinho.reduce((s, it) => s + it.qtd * it.preco, 0),
                  desconto: parseFloat(pdvDesconto) || 0,
                  total, formaPagamento: formaPagSel,
                };
                setVendas([...vendas, venda]);
                if (caixa.aberto && formaPagSel !== 'fiado') {
                  setCaixa({ ...caixa, movimentos: [...caixa.movimentos, {
                    id: nextId(caixa.movimentos), tipo: 'venda', valor: total,
                    descricao: 'Venda ' + numero + ' (' + clienteNome + ')', forma: formaPagSel, data: new Date().toISOString(),
                  }] });
                }
                // Salva já com o estado atualizado (venda + movimento do caixa incluídos),
                // para não gravar um estado antigo por causa do batching do React.
                const estadoPosVenda = {
                  categorias, produtos, clientes, fornecedores,
                  vendas: [...vendas, venda],
                  contasPagar, contasReceber, fiados: formaPagSel === 'fiado' ? [...fiados, { id: nextId(fiados), clienteId: clienteId!, clienteNome, valor: total, descricao: 'Venda', data: new Date().toISOString(), pago: false }] : fiados,
                  loja,
                  caixa: caixa.aberto && formaPagSel !== 'fiado' ? { ...caixa, movimentos: [...caixa.movimentos, { id: nextId(caixa.movimentos), tipo: 'venda', valor: total, descricao: 'Venda ' + numero + ' (' + clienteNome + ')', forma: formaPagSel, data: new Date().toISOString() }] } : caixa,
                  usuarios,
                };
                if (!salvar(estadoPosVenda)) { toast('⚠️ Erro ao salvar. Faça backup!', 'erro'); }
                let troco = 0;
                if (formaPagSel === 'dinheiro') {
                  const rec = parseFloat(pagValorRecebido) || 0;
                  if (rec >= total) troco = rec - total;
                }
                setTrocoAtual(troco);
                setVendaAtual(venda);
                setCarrinho([]);
                setPdvDesconto('0');
                setPdvCliente('');
                fecharModal();
                setPagValorRecebido('');
                setFormaPagSel('dinheiro');
                // Permanece no PDV após finalizar a venda (não vai ao Dashboard)
              }} className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">✅ Confirmar</button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Comprovante */}
      {vendaAtual && (
        <ModalOverlay id="modal-comprovante" isOpen onClose={() => { setVendaAtual(null); }} >
          <div className="p-6">
            <h2 className="text-lg font-bold mb-2">✅ Venda Finalizada!</h2>
            <p className="text-center text-sm text-gray-600 mb-1">Venda <strong>{vendaAtual.numero}</strong></p>
            <p className="text-center text-2xl font-bold text-green-800 mb-4">{fmtMoney(vendaAtual.total)}</p>
            {trocoAtual > 0 && (
              <div className="bg-green-100 text-green-800 rounded-lg p-3 text-center mb-4 text-lg font-bold">💵 Troco: {fmtMoney(trocoAtual)}</div>
            )}
            <div className="flex justify-center gap-2">
              <button onClick={() => imprimirCupom(58)} className="px-4 py-1 bg-amber-500 text-white rounded text-sm hover:bg-amber-600">🧻 Cupom 58mm</button>
              <button onClick={() => imprimirCupom(80)} className="px-4 py-1 bg-amber-500 text-white rounded text-sm hover:bg-amber-600">📃 Cupom 80mm</button>
            </div>
            <div className="flex justify-end mt-6">
              <button onClick={() => { setVendaAtual(null); }} className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">✅ Concluir</button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Abrir Caixa */}
      {modalAberto === 'modal-abrir-caixa' && (
        <ModalOverlay id="modal-abrir-caixa" isOpen onClose={fecharModal}>
          <div className="p-6">
            <h2 className="text-lg font-bold mb-4">🔓 Abrir Caixa</h2>
            <form onSubmit={(e) => {
              e.preventDefault();
              const v = parseFloat(caixaValor) || 0;
              setCaixa({ aberto: true, abertura: new Date().toISOString(), valorInicial: v, movimentos: [], fechamentos: caixa.fechamentos });
              salvar();
              fecharModal();
              setCaixaValor('0');
              toast('✅ Caixa aberto com ' + fmtMoney(v));
            }}>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Valor Inicial (R$) *</label>
                  <input value={caixaValor} onChange={(e) => setCaixaValor(e.target.value)} type="number" min="0" step="0.01" className="w-full px-2 py-1 border border-gray-300 rounded" required />
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
                  <button type="submit" className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">🔓 Abrir</button>
                </div>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Movimentação Caixa */}
      {modalAberto === 'modal-mov-caixa' && (
        <ModalOverlay id="modal-mov-caixa" isOpen onClose={fecharModal}>
          <div className="p-6">
            <h2 className="text-lg font-bold mb-4">{movCxTipo === 'sangria' ? '💸 Sangria' : '💵 Suprimento'}</h2>
            <form onSubmit={(e) => {
              e.preventDefault();
              const v = parseFloat(movCxValor) || 0;
              if (v <= 0) { toast('Valor inválido.', 'erro'); return; }
              setCaixa({ ...caixa, movimentos: [...caixa.movimentos, {
                id: nextId(caixa.movimentos), tipo: movCxTipo, valor: v, descricao: movCxObs, data: new Date().toISOString(),
              }] });
              salvar();
              fecharModal();
              setMovCxValor(''); setMovCxObs('');
              toast('✅ Movimentação registrada');
            }}>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Valor (R$) *</label>
                  <input value={movCxValor} onChange={(e) => setMovCxValor(e.target.value)} type="number" min="0.01" step="0.01" className="w-full px-2 py-1 border border-gray-300 rounded" required />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Motivo</label>
                  <input value={movCxObs} onChange={(e) => setMovCxObs(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
                  <button type="submit" className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">💾 Confirmar</button>
                </div>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Fechar Caixa */}
      {modalAberto === 'modal-fechar-caixa' && (
        <ModalOverlay id="modal-fechar-caixa" isOpen onClose={fecharModal}>
          <div className="p-6">
            <h2 className="text-lg font-bold mb-4">🔒 Fechar Caixa</h2>
            <div className="space-y-3">
              <p><strong>Valor Inicial:</strong> {fmtMoney(caixa.valorInicial)}</p>
              <p><strong>Total em Caixa:</strong> <span className="text-green-700 font-bold text-lg">{fmtMoney(caixa.movimentos.reduce((s, m) => m.tipo === 'sangria' ? s - Number(m.valor || 0) : s + Number(m.valor || 0), Number(caixa.valorInicial || 0)))}</span></p>
              <div className="border-t pt-3">
                <div className="font-semibold text-sm mb-2">Por Forma de Pagamento</div>
                {Object.keys(caixa.movimentos.reduce((acc: Record<string, number>, m) => {
                  if (m.tipo === 'venda' || m.tipo === 'recebimento') acc[m.forma || 'outros'] = (acc[m.forma || 'outros'] || 0) + Number(m.valor || 0);
                  return acc;
                }, {})).length ? Object.entries(caixa.movimentos.reduce((acc: Record<string, number>, m) => {
                  if (m.tipo === 'venda' || m.tipo === 'recebimento') acc[m.forma || 'outros'] = (acc[m.forma || 'outros'] || 0) + Number(m.valor || 0);
                  return acc;
                }, {})).map(([forma, valor]) => (
                  <div key={forma} className="flex justify-between text-sm">{forma}: {fmtMoney(valor)}</div>
                )) : <p className="text-sm text-gray-400">Nenhum recebimento</p>}
              </div>
              <div className="border-t pt-3">
                <div className="font-semibold text-sm mb-2">Movimentos ({caixa.movimentos.length})</div>
                {caixa.movimentos.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Data</th>
                          <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Tipo</th>
                          <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Descrição</th>
                          <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Valor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {caixa.movimentos.map((m) => (
                          <tr key={m.id} className="border-b border-gray-100">
                            <td className="px-4 py-2">{fmtDataHora(m.data)}</td>
                            <td className="px-4 py-2">{esc(m.tipo)}</td>
                            <td className="px-4 py-2">{esc(m.descricao || '')}</td>
                            <td className="px-4 py-2">{fmtMoney(m.valor)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="text-sm text-gray-400">Nenhum movimento</p>}
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
              <button type="button" onClick={() => {
                const total = caixa.movimentos.reduce((s, m) => m.tipo === 'sangria' ? s - Number(m.valor || 0) : s + Number(m.valor || 0), Number(caixa.valorInicial || 0));
                setCaixa({ ...caixa, fechamentos: [...caixa.fechamentos, {
                  id: nextId(caixa.fechamentos), abertura: caixa.abertura || '', fechamento: new Date().toISOString(),
                  valorInicial: caixa.valorInicial, total, movimentos: caixa.movimentos.slice(),
                }], aberto: false, abertura: null, valorInicial: 0, movimentos: [] });
                salvar();
                fecharModal();
                toast('✅ Caixa fechado. Total: ' + fmtMoney(total));
              }} className="px-4 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700">🔒 Fechar</button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Detalhes do Fechamento */}
      {modalAberto === 'modal-detalhes-fech' && fechamentoDetalhe !== null && (() => {
        const f = caixa.fechamentos.find((x) => x.id === fechamentoDetalhe);
        if (!f) return null;
        return (
          <ModalOverlay id="modal-detalhes-fech" isOpen onClose={fecharModal}>
            <div className="p-6">
              <h2 className="text-lg font-bold mb-4">📋 Detalhes do Fechamento</h2>
              <div className="space-y-2 mb-4">
                <div className="flex justify-between text-sm"><span>Abertura</span><strong>{fmtDataHora(f.abertura)}</strong></div>
                <div className="flex justify-between text-sm"><span>Fechamento</span><strong>{fmtDataHora(f.fechamento)}</strong></div>
                <div className="flex justify-between text-sm"><span>Valor Inicial</span><strong>{fmtMoney(f.valorInicial)}</strong></div>
                <div className="flex justify-between text-sm"><span>Total Final</span><strong>{fmtMoney(f.total)}</strong></div>
              </div>
              <div className="font-semibold text-sm mb-2">Movimentos ({f.movimentos.length})</div>
              {f.movimentos.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Data</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Tipo</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Descrição</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {f.movimentos.map((m) => (
                        <tr key={m.id} className="border-b border-gray-100">
                          <td className="px-4 py-2">{fmtDataHora(m.data)}</td>
                          <td className="px-4 py-2">{esc(m.tipo)}</td>
                          <td className="px-4 py-2">{esc(m.descricao || '')}{m.forma ? ' (' + esc(m.forma) + ')' : ''}</td>
                          <td className="px-4 py-2">{fmtMoney(m.valor)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="text-sm text-gray-400">Sem movimentos</p>}
              <div className="flex justify-end mt-6">
                <button onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Fechar</button>
              </div>
            </div>
          </ModalOverlay>
        );
      })()}

      {/* Modal Conta */}
      {modalAberto === 'modal-conta' && (
        <ModalOverlay id="modal-conta" isOpen onClose={fecharModal}>
          <div className="p-6">
            <h2 className="text-lg font-bold mb-4">{contaTipo === 'pagar' ? '📌 Nova Conta a Pagar' : '📥 Nova Conta a Receber'}</h2>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (!contaDesc || parseFloat(contaValor) <= 0 || !contaVenc) { toast('Preencha os campos obrigatórios'); return; }
              const dados = {
                id: contaTipo === 'pagar' ? nextId(contasPagar) : nextId(contasReceber),
                desc: contaDesc, valor: parseFloat(contaValor), venc: contaVenc, pago: false,
                ...(contaTipo === 'pagar' ? { fornecedorId: contaPessoa ? parseInt(contaPessoa) : null } : { clienteId: contaPessoa ? parseInt(contaPessoa) : null }),
              };
              if (contaTipo === 'pagar') setContasPagar([...contasPagar, dados as ContaPagar]);
              else setContasReceber([...contasReceber, dados as ContaReceber]);
              salvar();
              fecharModal();
              setContaDesc(''); setContaValor(''); setContaVenc(''); setContaPessoa('');
              toast('✅ Conta salva');
            }}>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Descrição *</label>
                  <input value={contaDesc} onChange={(e) => setContaDesc(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" required />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">{contaTipo === 'pagar' ? 'Fornecedor' : 'Cliente'}</label>
                  <select value={contaPessoa} onChange={(e) => setContaPessoa(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded">
                    <option value="">--</option>
                    {contaTipo === 'pagar' ? fornecedores.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>) : clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Valor (R$) *</label>
                    <input value={contaValor} onChange={(e) => setContaValor(e.target.value)} type="number" min="0.01" step="0.01" className="w-full px-2 py-1 border border-gray-300 rounded" required />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Vencimento *</label>
                    <input value={contaVenc} onChange={(e) => setContaVenc(e.target.value)} type="date" className="w-full px-2 py-1 border border-gray-300 rounded" required />
                  </div>
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
                  <button type="submit" className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">💾 Salvar</button>
                </div>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Pagar Fiado */}
      {modalAberto === 'modal-pagar-fiado' && fiadoAtual !== null && (
        <ModalOverlay id="modal-pagar-fiado" isOpen onClose={fecharModal}>
          <div className="p-6">
            <h2 className="text-lg font-bold mb-4">💵 Receber Fiado</h2>
            <div className="space-y-3">
              <p>Cliente: <strong>{fiados.find((f) => f.id === fiadoAtual)?.clienteNome}</strong></p>
              <p>Saldo: <strong className="text-red-600">{fmtMoney(fiados.find((f) => f.id === fiadoAtual)?.valor || 0)}</strong></p>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Valor Recebido (R$) *</label>
                <input value={fiadoValor} onChange={(e) => setFiadoValor(e.target.value)} type="number" min="0.01" step="0.01" className="w-full px-2 py-1 border border-gray-300 rounded" required />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
              <button type="button" onClick={() => {
                const f = fiados.find((x) => x.id === fiadoAtual);
                if (!f) return;
                const v = parseFloat(fiadoValor) || 0;
                if (v <= 0) { toast('Informe um valor válido.', 'erro'); return; }
                if (v >= Number(f.valor)) {
                  setFiados(fiados.map((x) => x.id === f.id ? { ...x, pago: true, dataPago: new Date().toISOString() } : x));
                } else {
                  setFiados(fiados.map((x) => x.id === f.id ? { ...x, valor: r3(Number(f.valor) - v) } : x));
                }
                if (caixa.aberto) {
                  setCaixa({ ...caixa, movimentos: [...caixa.movimentos, {
                    id: nextId(caixa.movimentos), tipo: 'recebimento', valor: v,
                    descricao: 'Fiado ' + f.clienteNome, forma: 'dinheiro', data: new Date().toISOString(),
                  }] });
                }
                fecharModal();
                setFiadoValor('');
                setFiadoAtual(null);
                toast('✅ Fiado recebido: ' + fmtMoney(v));
              }} className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">✅ Receber</button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}

// ============ DASHBOARD ============
function Dashboard({ vendas, produtos, fiados, loja }: any) {
  const hj = new Date().toDateString();
  const vendasHoje = vendas.filter((v) => new Date(v.data).toDateString() === hj);
  const totalHoje = vendasHoje.reduce((s, v) => s + Number(v.total || 0), 0);
  const ticket = vendasHoje.length ? totalHoje / vendasHoje.length : 0;
  const criticos = produtos.filter((p) => Number(p.minimo) > 0 && Number(p.estoque) <= Number(p.minimo)).length;
  const venc = produtos.filter((p) => {
    if (!p.validade) return false;
    const diff = (new Date(p.validade).getTime() - new Date().getTime()) / 86400000;
    return diff >= 0 && diff <= 30;
  }).length;
  const fiadoTotal = fiados.reduce((s, f) => s + (f.pago ? 0 : Number(f.valor || 0)), 0);

  const labels = { dinheiro: 'Dinheiro', pix: 'PIX', debito: 'Débito', credito: 'Crédito', fiado: 'Fiado' };
  const ult = vendas.slice().sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime()).slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#0b132b]">Dashboard</h2>
        <p className="text-sm text-gray-500">Visão geral: <span className="font-bold text-green-600">{loja.nome || 'Loja'}</span></p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-green-500">
          <div className="text-xs font-semibold text-gray-500 uppercase">Vendas Hoje</div>
          <div className="text-2xl font-bold text-green-600">{fmtMoney(totalHoje)}</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-blue-500">
          <div className="text-xs font-semibold text-gray-500 uppercase">Nº Vendas Hoje</div>
          <div className="text-2xl font-bold text-blue-600">{vendasHoje.length}</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-purple-500">
          <div className="text-xs font-semibold text-gray-500 uppercase">Ticket Médio</div>
          <div className="text-2xl font-bold text-purple-600">{fmtMoney(ticket)}</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-red-500">
          <div className="text-xs font-semibold text-gray-500 uppercase">Estoque Crítico</div>
          <div className="text-2xl font-bold text-red-600">{criticos}</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-amber-500">
          <div className="text-xs font-semibold text-gray-500 uppercase">Vencendo (30d)</div>
          <div className="text-2xl font-bold text-amber-600">{venc}</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-amber-500">
          <div className="text-xs font-semibold text-gray-500 uppercase">Fiado Pendente</div>
          <div className="text-2xl font-bold text-amber-600">{fmtMoney(fiadoTotal)}</div>
        </div>
      </div>
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <h3 className="text-sm font-bold text-[#0b132b] p-4 border-b border-gray-200">Últimas Vendas</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Venda</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Cliente</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Total</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Pagamento</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Data</th>
              </tr>
            </thead>
            <tbody>
              {ult.length ? ult.map((v) => (
                <tr key={v.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-4 py-2 font-bold">{esc(v.numero)}</td>
                  <td className="px-4 py-2">{esc(v.clienteNome)}</td>
                  <td className="px-4 py-2">{fmtMoney(v.total)}</td>
                  <td className="px-4 py-2">{esc(labels[v.formaPagamento as keyof typeof labels] || v.formaPagamento)}</td>
                  <td className="px-4 py-2 text-gray-500">{fmtDataHora(v.data)}</td>
                </tr>
              )) : (
                <tr><td colSpan="5" className="px-4 py-4 text-center text-gray-400">Nenhuma venda ainda</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============ PDV ============
function PDV({ produtos, clientes, caixa, carrinho, setCarrinho, pdvBusca, setPdvBusca, pdvCliente, setPdvCliente, pdvDesconto, setPdvDesconto, toast, abrirModal }: any) {
  const lista = !pdvBusca ? produtos : produtos.filter((p) =>
    (p.nome || '').toLowerCase().includes(pdvBusca.toLowerCase()) ||
    (p.codigo || '').toLowerCase().includes(pdvBusca.toLowerCase()) ||
    (p.barras || '').toLowerCase().includes(pdvBusca.toLowerCase())
  );

  const addCarrinho = (id: number, tipo: 'embalagem' | 'unidade' | undefined = undefined) => {
    const p = produtos.find((x) => x.id === id);
    if (!p) return;
    let tipoItem: VendaItem['tipoItem'], preco: number, baixaPorItem: number, unidadeLabel: string, unidadeProduto: string;
    if (isEmbalagem(p)) {
      if (tipo === 'unidade') {
        tipoItem = 'unidade'; preco = Number(p.precoUn) || (Number(p.preco) / Number(p.conteudo || 1));
        baixaPorItem = 1; unidadeLabel = 'un';
      } else {
        tipoItem = 'embalagem'; preco = Number(p.preco); baixaPorItem = Number(p.conteudo || 1); unidadeLabel = p.unidade;
      }
      unidadeProduto = p.unidade;
    } else {
      tipoItem = 'normal'; preco = Number(p.preco); baixaPorItem = 1; unidadeLabel = p.unidade || 'un'; unidadeProduto = p.unidade || 'un';
    }
    const estoqueDisp = Number(p.estoque) || 0;
    const item = carrinho.find((x) => x.produtoId === id && x.tipoItem === tipoItem);
    if (item) {
      const novaQtd = r3(item.qtd + 1);
      if (r3(novaQtd * item.baixaPorItem) > estoqueDisp) { toast('Estoque insuficiente', 'erro'); return; }
      setCarrinho(carrinho.map((x) => x.produtoId === id && x.tipoItem === tipoItem ? { ...x, qtd: novaQtd } : x));
    } else {
      if (baixaPorItem > estoqueDisp) { toast('Estoque insuficiente', 'erro'); return; }
      setCarrinho([...carrinho, {
        produtoId: id, nome: p.nome, preco, qtd: 1, tipoItem, unidadeLabel, baixaPorItem, unidadeProduto, conteudo: p.conteudo || null,
      }]);
    }
  };

  const alterarQtd = (idx: number, delta: number) => {
    const it = carrinho[idx]; if (!it) return;
    const prod = produtos.find((x) => x.id === it.produtoId);
    const step = (it.tipoItem === 'normal' && it.unidadeProduto === 'kg') ? 0.1 : 1;
    const nova = r3(it.qtd + (delta > 0 ? step : -step));
    if (nova <= 0) { setCarrinho(carrinho.filter((_, i) => i !== idx)); }
    else {
      if (prod && r3(nova * it.baixaPorItem) > Number(prod.estoque)) { toast('Estoque insuficiente', 'erro'); return; }
      setCarrinho(carrinho.map((x, i) => i === idx ? { ...x, qtd: nova } : x));
    }
  };

  const removerCart = (idx: number) => {
    setCarrinho(carrinho.filter((_, i) => i !== idx));
  };

  const subtotal = carrinho.reduce((s, it) => s + it.qtd * it.preco, 0);
  const desconto = parseFloat(pdvDesconto) || 0;
  const total = Math.max(0, subtotal - desconto);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-[#0b132b]">🛒 PDV</h2>
        <p className="text-sm text-gray-500">Bipe o código de barras ou clique no produto</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="mb-4">
              <input
                type="text"
                id="pdv-busca"
                placeholder="🔍 Nome, código ou código de barras (Enter adiciona)..."
                value={pdvBusca}
                onChange={(e) => setPdvBusca(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const v = pdvBusca.trim();
                    if (!v) return;
                    const p = produtos.find((x) => (x.barras && x.barras === v) || (x.codigo && x.codigo === v));
                    if (p) { addCarrinho(p.id); setPdvBusca(''); return; }
                    const porNome = produtos.filter((x) => x.nome.toLowerCase().includes(v.toLowerCase()));
                    if (porNome.length === 1) { addCarrinho(porNome[0].id); setPdvBusca(''); }
                  }
                }}
                className="w-full px-4 py-2 border-2 border-green-500 rounded-lg bg-green-50 text-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3" id="pdv-grid">
              {!lista.length ? (
                <div className="col-span-full text-center py-10 text-gray-400">
                  {produtos.length ? 'Nenhum resultado' : 'Cadastre produtos em Produtos'}
                </div>
              ) : (
                lista.slice(0, 100).map((p) => {
                  const out = Number(p.estoque) <= 0;
                  if (isEmbalagem(p)) {
                    const emb = estoqueEmbalagens(p);
                    const resto = estoqueRestoUn(p);
                    const lblEmb = p.unidade === 'fardo' ? 'Fardo' : 'Caixa';
                    const precoUn = Number(p.precoUn) || (Number(p.preco) / Number(p.conteudo || 1));
                    return (
                      <div key={p.id} className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                        <div className="text-xs font-bold text-green-600 uppercase mb-1">{esc(p.categoria || '—')}</div>
                        <div className="font-bold text-[#0b132b] mb-1">{esc(p.nome)}</div>
                        <div className="text-xs text-gray-500 mb-2">Estoque: {emb} {lblEmb.toLowerCase()}{emb === 1 ? '' : 's'}{resto > 0 ? ' + ' + resto + ' un' : ''}</div>
                        <div className="flex flex-col gap-2">
                          <button
                            onClick={() => addCarrinho(p.id, 'unidade')}
                            disabled={resto < 1 && emb < 1}
                            className="w-full py-3 bg-green-600 text-white text-sm font-bold rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex justify-between shadow"
                          >
                            <span>🔹 1 unidade</span><span>{fmtMoney(precoUn)}</span>
                          </button>
                          <button
                            onClick={() => addCarrinho(p.id, 'embalagem')}
                            disabled={emb < 1}
                            className="w-full py-2 bg-green-100 text-green-700 text-xs font-bold rounded hover:bg-green-200 disabled:opacity-50 disabled:cursor-not-allowed flex justify-between"
                          >
                            <span>📦 {lblEmb} ({p.conteudo} un)</span><span>{fmtMoney(p.preco)}</span>
                          </button>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <button
                      key={p.id}
                      onClick={() => addCarrinho(p.id)}
                      disabled={out}
                      className={`bg-white border rounded-lg p-3 text-left hover:border-green-500 hover:bg-green-50 transition ${out ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      <div className="text-xs font-bold text-green-600 uppercase mb-1">{esc(p.categoria || '—')}</div>
                      <div className="font-bold text-[#0b132b] mb-1">{esc(p.nome)}</div>
                      <div className="font-bold text-green-600">{fmtMoney(p.preco)} <span className="text-xs text-gray-400 font-normal">/{unLabel(p.unidade, 1)}</span></div>
                      <div className="text-xs text-gray-500 mt-1">{out ? 'Sem estoque' : fmtQty(p.estoque, p.unidade)}</div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
        <div className="lg:col-span-4">
          <div className="bg-white rounded-lg border border-gray-200 p-4 sticky top-4">
            <div className="flex justify-between items-center mb-2">
              <span className="font-bold text-[#0b132b]">🛍️ Carrinho</span>
              <span className="bg-green-600 text-white text-xs px-2 py-1 rounded-full">{carrinho.length}</span>
            </div>
            <select id="pdv-cliente" value={pdvCliente} onChange={(e) => setPdvCliente(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded mb-2 text-sm">
              <option value="">Consumidor Final</option>
              {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
            <div id="pdv-cart-list">
              {!carrinho.length ? (
                <div className="text-center py-4 text-gray-400 text-sm italic">Carrinho vazio</div>
              ) : (
                carrinho.map((it, i) => {
                  const step = (it.tipoItem === 'normal' && it.unidadeProduto === 'kg') ? 0.1 : 1;
                  let qtdLabel: string, subLabel: string = '';
                  if (it.tipoItem === 'embalagem') {
                    qtdLabel = it.qtd + ' ' + (it.qtd === 1 ? it.unidadeLabel : it.unidadeLabel + 's');
                    subLabel = '(' + r3(it.qtd * Number(it.conteudo || 1)) + ' un)';
                  } else if (it.tipoItem === 'unidade') {
                    qtdLabel = it.qtd + ' un';
                  } else {
                    qtdLabel = fmtQty(it.qtd, it.unidadeProduto);
                  }
                  return (
                    <div key={i} className="flex justify-between items-start mb-3 pb-3 border-b border-gray-100">
                      <div>
                        <div className="font-bold text-[#0b132b] text-sm">{esc(it.nome)}</div>
                        <div className="text-xs text-gray-500">{qtdLabel}{subLabel ? ' ' + subLabel : ''} × {fmtMoney(it.preco)}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <button className="w-6 h-6 border rounded text-xs font-bold" onClick={() => alterarQtd(i, -step)}>−</button>
                          <input className="w-12 h-6 text-center border rounded text-xs" type="number" step={String(step)} value={it.qtd} onChange={(e) => {
                            const n = parseFloat(String(e.target.value).replace(',', '.')) || 0;
                            if (n <= 0) { setCarrinho(carrinho.filter((_, ii) => ii !== i)); }
                            else {
                              const prod = produtos.find((p) => p.id === it.produtoId);
                              if (prod && r3(n * it.baixaPorItem) > Number(prod.estoque)) {
                                toast('Estoque insuficiente', 'erro');
                                const clamp = (it.tipoItem === 'normal' && it.unidadeProduto === 'kg')
                                  ? r3(Number(prod.estoque) / it.baixaPorItem)
                                  : Math.max(1, Math.floor(Number(prod.estoque) / it.baixaPorItem));
                                setCarrinho(carrinho.map((x, ii) => ii === i ? { ...x, qtd: clamp } : x));
                              } else {
                                setCarrinho(carrinho.map((x, ii) => ii === i ? { ...x, qtd: r3(n) } : x));
                              }
                            }
                          }} />
                          <button className="w-6 h-6 border rounded text-xs font-bold" onClick={() => alterarQtd(i, step)}>+</button>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#0b132b]">{fmtMoney(it.qtd * it.preco)}</div>
                        <button className="text-red-500 hover:text-red-700" onClick={() => removerCart(i)}>🗑️</button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            {carrinho.length && (
              <div className="mt-4 pt-4 border-t border-gray-200">
                <div className="flex justify-between text-sm mb-1"><span>Subtotal</span><span>{fmtMoney(subtotal)}</span></div>
                <div className="flex gap-2">
                  <label className="text-xs text-gray-500">Desconto R$</label>
                  <input type="number" id="pdv-desconto" min="0" step="0.01" value={pdvDesconto} onChange={(e) => setPdvDesconto(e.target.value)} className="w-20 px-1 py-1 border border-gray-300 rounded text-sm" />
                </div>
                <div className="flex justify-between font-bold text-lg mt-1"><span>TOTAL</span><span>{fmtMoney(total)}</span></div>
              </div>
            )}
            <div className="flex flex-col gap-2 mt-4">
              <button className="bg-green-600 text-white py-2 rounded font-bold hover:bg-green-700" onClick={() => {
                if (!carrinho.length) { toast('Carrinho vazio', 'erro'); return; }
                if (!caixa.aberto) { toast('Abra o caixa antes de vender', 'erro'); return; }
                if (total <= 0) { toast('Total inválido', 'erro'); return; }
                abrirModal('modal-pag-pdv');
              }}>💳 Finalizar Venda</button>
              <button className="bg-red-600 text-white py-2 rounded font-bold hover:bg-red-700" onClick={() => {
                if (!carrinho.length) return;
                if (!confirm('Limpar carrinho?')) return;
                setCarrinho([]);
              }}>🗑️ Cancelar</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============ CAIXA ============
function Caixa({ caixa, abrirModal, setMovCxTipo, setMovCxValor, setMovCxObs, toast, setFechamentoDetalhe }: any) {
  const [tab, setTab] = useState<'mov' | 'hist'>('mov');
  const saldo = caixa.movimentos.reduce((s, m) => {
    if (m.tipo === 'sangria') return s - Number(m.valor || 0);
    return s + Number(m.valor || 0);
  }, Number(caixa.valorInicial || 0));

  const abrirSangria = () => {
    if (!caixa.aberto) { toast('Caixa fechado', 'erro'); return; }
    setMovCxTipo('sangria'); setMovCxValor(''); setMovCxObs(''); abrirModal('modal-mov-caixa');
  };
  const abrirSuprimento = () => {
    if (!caixa.aberto) { toast('Caixa fechado', 'erro'); return; }
    setMovCxTipo('suprimento'); setMovCxValor(''); setMovCxObs(''); abrirModal('modal-mov-caixa');
  };
  const abrirFechamento = () => {
    if (!caixa.aberto) { toast('Caixa fechado', 'erro'); return; }
    abrirModal('modal-fechar-caixa');
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-[#0b132b]">💰 Caixa</h2>
        <p className="text-sm text-gray-500">Abertura, sangria, suprimento e fechamento</p>
      </div>
      <div id="caixa-banner-container">
        {!caixa.aberto ? (
          <div className="bg-gray-400 p-4 rounded-lg border-t-4 border-gray-500 flex justify-between items-center">
            <div>
              <h3 className="font-bold text-gray-800">🔒 Caixa Fechado</h3>
              <p className="text-sm text-gray-600">Abra para começar a vender</p>
            </div>
            <button className="bg-green-600 text-white px-4 py-2 rounded font-bold hover:bg-green-700" onClick={abrirModal.bind(null, 'modal-abrir-caixa')}>🔓 Abrir Caixa</button>
          </div>
        ) : (
          <div className="bg-green-500 p-4 rounded-lg border-t-4 border-green-600 flex justify-between items-center">
            <div>
              <h3 className="font-bold text-white">🔓 Caixa Aberto</h3>
              <p className="text-sm text-green-100">Desde {fmtDataHora(caixa.abertura)}</p>
            </div>
            <div>
              <div className="text-xs text-green-200 uppercase">Saldo Atual</div>
              <div className="text-2xl font-bold text-white">{fmtMoney(saldo)}</div>
            </div>
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <button onClick={() => setTab('mov')} className={`px-4 py-2 border rounded text-sm font-medium ${tab === 'mov' ? 'bg-green-600 text-white border-green-600' : 'border-gray-300 hover:bg-gray-50'}`}>📋 Movimentações</button>
        <button onClick={() => setTab('hist')} className={`px-4 py-2 border rounded text-sm font-medium ${tab === 'hist' ? 'bg-green-600 text-white border-green-600' : 'border-gray-300 hover:bg-gray-50'}`}>📁 Histórico</button>
      </div>
      {tab === 'mov' && (
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex justify-between items-center">
          <h3 className="text-sm font-bold text-[#0b132b]">Movimentações</h3>
          <div className="flex gap-2">
            <button className="bg-amber-500 text-white px-3 py-1 rounded text-sm font-bold hover:bg-amber-600" onClick={abrirSangria}>💸 Sangria</button>
            <button className="bg-green-500 text-white px-3 py-1 rounded text-sm font-bold hover:bg-green-600" onClick={abrirSuprimento}>💵 Suprimento</button>
            <button className="bg-red-500 text-white px-3 py-1 rounded text-sm font-bold hover:bg-red-600" onClick={abrirFechamento}>🔒 Fechar</button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Data</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Tipo</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Descrição</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Valor</th>
              </tr>
            </thead>
            <tbody>
              {caixa.movimentos.slice().reverse().map((m) => (
                <tr key={m.id} className="border-b border-gray-100">
                  <td className="px-4 py-2">{fmtDataHora(m.data)}</td>
                  <td className="px-4 py-2">{m.tipo === 'venda' ? '💳 Venda' : m.tipo === 'sangria' ? '💸 Sangria' : m.tipo === 'suprimento' ? '💵 Suprimento' : '🏪 Recebimento'}</td>
                  <td className="px-4 py-2">{esc(m.descricao || '')}{m.forma ? ' (' + esc(m.forma) + ')' : ''}</td>
                  <td className={`px-4 py-2 font-bold ${m.tipo === 'sangria' ? 'text-red-600' : 'text-green-600'}`}>
                    {(m.tipo === 'sangria' ? '-' : '+') + fmtMoney(m.valor)}
                  </td>
                </tr>
              ))}
              {!caixa.movimentos.length && (
                <tr><td colSpan="4" className="px-4 py-4 text-center text-gray-400">Nenhuma movimentação</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
      {tab === 'hist' && (
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200">
          <h3 className="text-sm font-bold text-[#0b132b]">📋 Histórico de Fechamentos</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Abertura</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Fechamento</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Inicial</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Total</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Movs</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500"></th>
              </tr>
            </thead>
            <tbody>
              {caixa.fechamentos.length ? caixa.fechamentos.slice().reverse().map((f) => (
                <tr key={f.id} className="border-b border-gray-100">
                  <td className="px-4 py-2">{fmtDataHora(f.abertura)}</td>
                  <td className="px-4 py-2">{fmtDataHora(f.fechamento)}</td>
                  <td className="px-4 py-2">{fmtMoney(f.valorInicial)}</td>
                  <td className="px-4 py-2 font-bold">{fmtMoney(f.total)}</td>
                  <td className="px-4 py-2">{f.movimentos.length}</td>
                  <td className="px-4 py-2">
                    <button className="text-green-600 hover:text-green-800" onClick={() => { setFechamentoDetalhe(f.id); abrirModal('modal-detalhes-fech'); }}>👁️</button>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={6} className="px-4 py-4 text-center text-gray-400">Nenhum fechamento</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
}

// ============ PRODUTOS ============
function Produtos({ produtos, setProdutos, categorias, setCategorias, buscaProdutos, setBuscaProdutos, salvar, toast, abrirModal, setProdutoEditando, setDadosProdutoTemporarios, setProdCodigo, setProdBarras, setProdNome, setProdCategoria, setProdUnidade, setProdConteudo, setProdCusto, setProdPreco, setProdPrecoUn, setProdEstoque, setProdMinimo, setProdValidade, setProdFornecedor }: any) {
  const [tab, setTab] = useState<'lista' | 'categorias'>('lista');
  const b = buscaProdutos.toLowerCase().trim();
  const lista = !b ? produtos : produtos.filter((p) =>
    (p.nome || '').toLowerCase().includes(b) ||
    (p.codigo || '').toLowerCase().includes(b) ||
    (p.barras || '').toLowerCase().includes(b) ||
    (p.categoria || '').toLowerCase().includes(b)
  );

  const editarProduto = (id: number) => {
    const p = produtos.find((x) => x.id === id);
    if (!p) return;
    setProdutoEditando(id);
    setDadosProdutoTemporarios(false);
    setProdCodigo(p.codigo || '');
    setProdBarras(p.barras || '');
    setProdNome(p.nome);
    setProdCategoria(p.categoria);
    setProdUnidade(p.unidade as any);
    setProdConteudo(String(p.conteudo || ''));
    setProdCusto(String(p.custo || 0));
    setProdPreco(String(p.preco));
    setProdPrecoUn(String(p.precoUn || ''));
    setProdEstoque(String(p.estoque));
    setProdMinimo(String(p.minimo || 0));
    setProdValidade(p.validade || '');
    setProdFornecedor(String(p.fornecedorId || ''));
    abrirModal('modal-produto');
  };

  const excluirProduto = (id: number) => {
    if (!confirm('Excluir produto?')) return;
    setProdutos(produtos.filter((p) => p.id !== id));
    salvar();
    toast('🗑️ Produto excluído');
  };

  const abrirNovoProduto = () => {
    setProdutoEditando(null);
    setDadosProdutoTemporarios(false);
    setProdCodigo(''); setProdBarras(''); setProdNome(''); setProdCategoria(categorias[0] || '');
    setProdUnidade('un'); setProdConteudo(''); setProdCusto('0'); setProdPreco('0'); setProdPrecoUn('');
    setProdEstoque('0'); setProdMinimo('0'); setProdValidade(''); setProdFornecedor('');
    abrirModal('modal-produto');
  };

  const excluirCategoria = (cat: string) => {
    const emUso = produtos.filter((p) => p.categoria === cat).length;
    if (emUso > 0) { alert('Não é possível excluir. ' + emUso + ' produto(s) usam esta categoria.'); return; }
    if (!confirm('Excluir categoria "' + cat + '"?')) return;
    setCategorias(categorias.filter((c: string) => c !== cat));
    salvar();
    toast('🗑️ Categoria excluída');
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold text-[#0b132b]">📦 Produtos</h2>
          <p className="text-sm text-gray-500">Gestão do estoque</p>
        </div>
        <button className="bg-green-600 text-white px-4 py-2 rounded font-bold hover:bg-green-700 flex items-center gap-1" onClick={abrirNovoProduto}>
          <Plus size={18} /> ➕ Novo Produto
        </button>
      </div>
      <div className="flex gap-2">
        <button onClick={() => setTab('lista')} className={`px-4 py-2 border rounded text-sm font-medium ${tab === 'lista' ? 'bg-green-600 text-white border-green-600' : 'border-gray-300 hover:bg-gray-50'}`}>📦 Produtos</button>
        <button onClick={() => setTab('categorias')} className={`px-4 py-2 border rounded text-sm font-medium ${tab === 'categorias' ? 'bg-green-600 text-white border-green-600' : 'border-gray-300 hover:bg-gray-50'}`}>🏷️ Categorias</button>
      </div>
      {tab === 'lista' && (
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200">
          <input
            type="text"
            placeholder="Buscar..."
            value={buscaProdutos}
            onChange={(e) => setBuscaProdutos(e.target.value)}
            className="w-full max-w-md px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Cód</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Nome</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Categoria</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Estoque</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Preço</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Validade</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.length ? lista.map((p) => {
                const crit = Number(p.minimo) > 0 && Number(p.estoque) <= Number(p.minimo);
                const estTxt = descEstoque(p);
                let precoLabel: string;
                if (isEmbalagem(p)) {
                  const precoUn = Number(p.precoUn) || (Number(p.preco) / Number(p.conteudo || 1));
                  precoLabel = fmtMoney(p.preco) + ' /' + p.unidade + ' (' + fmtMoney(precoUn) + '/un)';
                } else {
                  precoLabel = fmtMoney(p.preco) + (p.unidade !== 'un' && p.unidade !== 'kg' ? ' /' + unLabel(p.unidade, 1) : '');
                }
                return (
                  <tr key={p.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-2">{esc(p.codigo || '—')}</td>
                    <td className="px-4 py-2 font-bold">{esc(p.nome)}</td>
                    <td className="px-4 py-2">{esc(p.categoria || '')}</td>
                    <td className="px-4 py-2">
                      {crit ? (
                        <span className="bg-red-100 text-red-700 text-xs px-2 py-1 rounded font-bold">{estTxt}</span>
                      ) : (
                        <span className="text-gray-700">{estTxt}</span>
                      )}
                    </td>
                    <td className="px-4 py-2">{precoLabel}</td>
                    <td className="px-4 py-2 text-gray-500">{fmtData(p.validade)}</td>
                    <td className="px-4 py-2">
                      <button className="text-green-600 hover:text-green-800 mr-2" onClick={() => editarProduto(p.id)}>✏️</button>
                      <button className="text-red-600 hover:text-red-800" onClick={() => excluirProduto(p.id)}>🗑️</button>
                    </td>
                  </tr>
                );
              }) : (
                <tr><td colSpan="7" className="px-4 py-4 text-center text-gray-400">{produtos.length ? 'Nenhum produto encontrado para a busca' : 'Nenhum produto cadastrado'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
      {tab === 'categorias' && (
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-bold text-[#0b132b]">Categorias de Produtos</h3>
            <button className="bg-green-600 text-white px-3 py-1 rounded text-sm font-bold hover:bg-green-700" onClick={() => abrirModal('modal-categoria')}>➕ Nova Categoria</button>
          </div>
          {!categorias.length ? (
            <p className="text-center text-gray-400 py-4">Nenhuma categoria</p>
          ) : categorias.map((cat: string) => {
            const emUso = produtos.filter((p) => p.categoria === cat).length;
            return (
              <div key={cat} className="flex justify-between items-center px-4 py-3 bg-gray-50 border border-gray-200 rounded mb-2">
                <div className="font-semibold text-[#0b132b]">{esc(cat)}</div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-500">{emUso} produto(s)</span>
                  <button
                    className="text-red-600 hover:text-red-800 disabled:opacity-40 disabled:cursor-not-allowed"
                    disabled={emUso > 0}
                    title={emUso > 0 ? 'Em uso' : 'Excluir'}
                    onClick={() => excluirCategoria(cat)}
                  >🗑️</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============ CLIENTES ============
function Clientes({ clientes, setClientes, fiados, buscaClientes, setBuscaClientes, salvar, abrirModal, setClienteEditando, setCliNome, setCliDoc, setCliTelefone, setCliEmail, setCliLimite, setCliEndereco }: any) {
  const b = buscaClientes.toLowerCase().trim();
  const lista = !b ? clientes : clientes.filter((c) =>
    (c.nome || '').toLowerCase().includes(b) ||
    (c.doc || '').toLowerCase().includes(b) ||
    (c.telefone || '').toLowerCase().includes(b)
  );

  const abrirNovoCliente = () => {
    setClienteEditando(null);
    setCliNome(''); setCliDoc(''); setCliTelefone(''); setCliEmail(''); setCliLimite('0'); setCliEndereco('');
    abrirModal('modal-cliente');
  };

  const editarCliente = (id: number) => {
    const c = clientes.find((x) => x.id === id);
    if (!c) return;
    setClienteEditando(id);
    setCliNome(c.nome); setCliDoc(c.doc || ''); setCliTelefone(c.telefone || '');
    setCliEmail(c.email || ''); setCliLimite(String(c.limite || 0)); setCliEndereco(c.endereco || '');
    abrirModal('modal-cliente');
  };

  const excluirCliente = (id: number) => {
    const temFiado = fiados.some((f) => f.clienteId === id && !f.pago);
    if (temFiado) { alert('Cliente tem fiado em aberto. Quite primeiro.'); return; }
    if (!confirm('Excluir cliente?')) return;
    setClientes(clientes.filter((c) => c.id !== id));
    salvar();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold text-[#0b132b]">👥 Clientes</h2>
          <p className="text-sm text-gray-500">Cadastro de clientes</p>
        </div>
        <button className="bg-green-600 text-white px-4 py-2 rounded font-bold hover:bg-green-700 flex items-center gap-1" onClick={abrirNovoCliente}>
          <Plus size={18} /> ➕ Novo Cliente
        </button>
      </div>
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200">
          <input
            type="text"
            placeholder="Buscar..."
            value={buscaClientes}
            onChange={(e) => setBuscaClientes(e.target.value)}
            className="w-full max-w-md px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Nome</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">CPF/CNPJ</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Telefone</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Limite Fiado</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Saldo Devedor</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.length ? lista.map((c) => {
                const saldo = fiados.filter((f) => f.clienteId === c.id && !f.pago).reduce((s, f) => s + Number(f.valor || 0), 0);
                return (
                  <tr key={c.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-2 font-bold">{esc(c.nome)}</td>
                    <td className="px-4 py-2">{esc(c.doc || '—')}</td>
                    <td className="px-4 py-2">{esc(c.telefone || '—')}</td>
                    <td className="px-4 py-2">{fmtMoney(c.limite || 0)}</td>
                    <td className="px-4 py-2">{saldo > 0 ? <span className="text-red-600 font-bold">{fmtMoney(saldo)}</span> : <span className="text-gray-400">—</span>}</td>
                    <td className="px-4 py-2">
                      <button className="text-green-600 hover:text-green-800 mr-2" onClick={() => editarCliente(c.id)}>✏️</button>
                      <button className="text-red-600 hover:text-red-800" onClick={() => excluirCliente(c.id)}>🗑️</button>
                    </td>
                  </tr>
                );
              }) : (
                <tr><td colSpan="6" className="px-4 py-4 text-center text-gray-400">Nenhum cliente</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============ FORNECEDORES ============
function Fornecedores({ fornecedores, setFornecedores, buscaForn, setBuscaForn, salvar, abrirModal, setFornEditando, setFornNome, setFornDoc, setFornTelefone, setFornEmail, setFornEndereco }: any) {
  const b = buscaForn.toLowerCase().trim();
  const lista = !b ? fornecedores : fornecedores.filter((f) =>
    (f.nome || '').toLowerCase().includes(b) ||
    (f.doc || '').toLowerCase().includes(b)
  );

  const abrirNovoFornecedor = () => {
    setFornEditando(null);
    setFornNome(''); setFornDoc(''); setFornTelefone(''); setFornEmail(''); setFornEndereco('');
    abrirModal('modal-fornecedor');
  };

  const editarFornecedor = (id: number) => {
    const f = fornecedores.find((x) => x.id === id);
    if (!f) return;
    setFornEditando(id);
    setFornNome(f.nome); setFornDoc(f.doc || ''); setFornTelefone(f.telefone || '');
    setFornEmail(f.email || ''); setFornEndereco(f.endereco || '');
    abrirModal('modal-fornecedor');
  };

  const excluirFornecedor = (id: number) => {
    if (!confirm('Excluir fornecedor?')) return;
    setFornecedores(fornecedores.filter((f) => f.id !== id));
    salvar();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold text-[#0b132b]">🏢 Fornecedores</h2>
          <p className="text-sm text-gray-500">Cadastro de fornecedores</p>
        </div>
        <button className="bg-green-600 text-white px-4 py-2 rounded font-bold hover:bg-green-700 flex items-center gap-1" onClick={abrirNovoFornecedor}>
          <Plus size={18} /> ➕ Novo Fornecedor
        </button>
      </div>
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200">
          <input
            type="text"
            placeholder="Buscar..."
            value={buscaForn}
            onChange={(e) => setBuscaForn(e.target.value)}
            className="w-full max-w-md px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Nome</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">CNPJ/CPF</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Telefone</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.length ? lista.map((f) => (
                <tr key={f.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-4 py-2 font-bold">{esc(f.nome)}</td>
                  <td className="px-4 py-2">{esc(f.doc || '—')}</td>
                  <td className="px-4 py-2">{esc(f.telefone || '—')}</td>
                  <td className="px-4 py-2">
                    <button className="text-green-600 hover:text-green-800 mr-2" onClick={() => editarFornecedor(f.id)}>✏️</button>
                    <button className="text-red-600 hover:text-red-800" onClick={() => excluirFornecedor(f.id)}>🗑️</button>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan="4" className="px-4 py-4 text-center text-gray-400">Nenhum fornecedor</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============ FINANCEIRO ============
function Financeiro({ contasPagar, setContasPagar, contasReceber, setContasReceber, fornecedores, clientes, fiados, setFiados, caixa, setCaixa, salvar, toast, abrirModal, setContaTipo, setContaDesc, setContaValor, setContaVenc, setContaPessoa, setFiadoAtual, setFiadoValor }: any) {
  const [tab, setTab] = useState<'pagar' | 'receber' | 'fiado'>('pagar');

  const pagarConta = (id: number) => {
    const c = contasPagar.find((x) => x.id === id);
    if (!c || !confirm('Marcar como paga?')) return;
    setContasPagar(contasPagar.map((x) => x.id === id ? { ...x, pago: true, dataPago: new Date().toISOString() } : x));
    salvar();
    toast('✅ Conta paga');
  };

  const receberConta = (id: number) => {
    const c = contasReceber.find((x) => x.id === id);
    if (!c || !confirm('Marcar como recebida?')) return;
    setContasReceber(contasReceber.map((x) => x.id === id ? { ...x, pago: true, dataRecebimento: new Date().toISOString() } : x));
    salvar();
    toast('✅ Conta recebida');
  };

  const excluirConta = (id: number, tipo: 'pagar' | 'receber') => {
    if (!confirm('Excluir conta?')) return;
    if (tipo === 'pagar') setContasPagar(contasPagar.filter((c) => c.id !== id));
    else setContasReceber(contasReceber.filter((c) => c.id !== id));
    salvar();
  };

  const abrirConta = (tipo: 'pagar' | 'receber') => {
    setContaTipo(tipo);
    setContaDesc(''); setContaValor(''); setContaVenc(''); setContaPessoa('');
    abrirModal('modal-conta');
  };

  const abrirPagarFiado = (id: number) => {
    const f = fiados.find((x) => x.id === id);
    setFiadoAtual(id);
    setFiadoValor(f ? String(f.valor) : '');
    abrirModal('modal-pagar-fiado');
  };

  const excluirFiado = (id: number) => {
    if (!confirm('Cancelar este fiado? (não apaga o histórico da venda)')) return;
    setFiados(fiados.filter((f) => f.id !== id));
    salvar();
  };

  const tabBtn = (id: 'pagar' | 'receber' | 'fiado', label: string) => (
    <button
      onClick={() => setTab(id)}
      className={`px-4 py-2 border rounded text-sm font-medium ${tab === id ? 'bg-green-600 text-white border-green-600' : 'border-gray-300 hover:bg-gray-50'}`}
    >{label}</button>
  );

  const pillFor = (c: any) => {
    const venc = new Date(c.venc) < new Date() && !c.pago;
    const pill = c.pago ? 'Pago' : (venc ? 'Vencida' : 'Pendente');
    const pillClass = c.pago ? 'bg-green-100 text-green-700' : (venc ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700');
    return <span className={`text-xs px-2 py-1 rounded font-bold ${pillClass}`}>{pill}</span>;
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-[#0b132b]">💵 Financeiro</h2>
        <p className="text-sm text-gray-500">Contas a pagar, receber e fiado</p>
      </div>
      <div className="flex gap-2">
        {tabBtn('pagar', '📌 A Pagar')}
        {tabBtn('receber', '📥 A Receber')}
        {tabBtn('fiado', '🏪 Fiado')}
      </div>

      {tab === 'pagar' && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="p-4 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-sm font-bold text-[#0b132b]">Contas a Pagar</h3>
            <button className="bg-green-600 text-white px-3 py-1 rounded text-sm font-bold hover:bg-green-700" onClick={() => abrirConta('pagar')}>➕ Nova</button>
          </div>
          <div id="cp-list">
            {contasPagar.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Descrição</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Fornecedor</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Vencimento</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Valor</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Status</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contasPagar.slice().sort((a, b) => new Date(a.venc).getTime() - new Date(b.venc).getTime()).map((c) => {
                      const forn = c.fornecedorId ? (fornecedores.find((f) => f.id === c.fornecedorId)?.nome || '—') : '—';
                      return (
                        <tr key={c.id} className="border-b border-gray-100">
                          <td className="px-4 py-2">{esc(c.desc)}</td>
                          <td className="px-4 py-2">{esc(forn)}</td>
                          <td className="px-4 py-2">{fmtData(c.venc)}</td>
                          <td className="px-4 py-2">{fmtMoney(c.valor)}</td>
                          <td className="px-4 py-2">{pillFor(c)}</td>
                          <td className="px-4 py-2">
                            {!c.pago && <button className="text-green-600 hover:text-green-800 mr-2" onClick={() => pagarConta(c.id)}>✅</button>}
                            <button className="text-red-600 hover:text-red-800" onClick={() => excluirConta(c.id, 'pagar')}>🗑️</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-4 py-4 text-center text-gray-400">Nenhuma conta</p>
            )}
          </div>
        </div>
      )}

      {tab === 'receber' && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="p-4 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-sm font-bold text-[#0b132b]">Contas a Receber</h3>
            <button className="bg-green-600 text-white px-3 py-1 rounded text-sm font-bold hover:bg-green-700" onClick={() => abrirConta('receber')}>➕ Nova</button>
          </div>
          <div id="cr-list">
            {contasReceber.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Descrição</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Cliente</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Vencimento</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Valor</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Status</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contasReceber.slice().sort((a, b) => new Date(a.venc).getTime() - new Date(b.venc).getTime()).map((c) => {
                      const cli = c.clienteId ? (clientes.find((x) => x.id === c.clienteId)?.nome || '—') : '—';
                      return (
                        <tr key={c.id} className="border-b border-gray-100">
                          <td className="px-4 py-2">{esc(c.desc)}</td>
                          <td className="px-4 py-2">{esc(cli)}</td>
                          <td className="px-4 py-2">{fmtData(c.venc)}</td>
                          <td className="px-4 py-2">{fmtMoney(c.valor)}</td>
                          <td className="px-4 py-2">{pillFor(c)}</td>
                          <td className="px-4 py-2">
                            {!c.pago && <button className="text-green-600 hover:text-green-800 mr-2" onClick={() => receberConta(c.id)}>✅</button>}
                            <button className="text-red-600 hover:text-red-800" onClick={() => excluirConta(c.id, 'receber')}>🗑️</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-4 py-4 text-center text-gray-400">Nenhuma conta</p>
            )}
          </div>
        </div>
      )}

      {tab === 'fiado' && (() => {
        const ativos = fiados.filter((f) => !f.pago);
        const pagos = fiados.filter((f) => f.pago).slice().reverse();
        return (
          <div>
            <h3 className="text-sm font-bold text-[#0b132b] mb-3">⏳ Em Aberto ({ativos.length})</h3>
            {!ativos.length ? (
              <p className="text-gray-400 py-3">Nenhum fiado em aberto</p>
            ) : ativos.map((f) => (
              <div key={f.id} className="bg-white rounded-lg border border-gray-200 border-l-4 border-l-green-500 p-4 mb-2 flex justify-between items-center gap-4 flex-wrap">
                <div className="flex-1 min-w-[200px]">
                  <div className="font-bold text-[#0b132b] text-sm">{esc(f.clienteNome)}</div>
                  <div className="text-xs text-gray-500">{fmtDataHora(f.data)} — {esc(f.descricao || '')}</div>
                </div>
                <div className="text-lg font-extrabold text-green-600 whitespace-nowrap">{fmtMoney(f.valor)}</div>
                <div className="flex gap-2">
                  <button className="bg-green-600 text-white px-3 py-1 rounded text-sm font-bold hover:bg-green-700" onClick={() => abrirPagarFiado(f.id)}>💵 Receber</button>
                  <button className="bg-red-500 text-white px-3 py-1 rounded text-sm font-bold hover:bg-red-600" onClick={() => excluirFiado(f.id)}>🗑️</button>
                </div>
              </div>
            ))}
            <h3 className="text-sm font-bold text-[#0b132b] mt-6 mb-3">✅ Pagos ({pagos.length})</h3>
            {!pagos.length ? (
              <p className="text-gray-400 py-3">Nenhum fiado pago</p>
            ) : pagos.map((f) => (
              <div key={f.id} className="bg-green-50 rounded-lg border border-gray-200 border-l-4 border-l-green-500 p-4 mb-2 flex justify-between items-center gap-4 flex-wrap opacity-75">
                <div className="flex-1 min-w-[200px]">
                  <div className="font-bold text-[#0b132b] text-sm">{esc(f.clienteNome)}</div>
                  <div className="text-xs text-gray-500">{fmtDataHora(f.data)} — pago em {fmtDataHora(f.dataPago)}</div>
                </div>
                <div className="text-lg font-extrabold text-green-600 whitespace-nowrap">{fmtMoney(f.valor)}</div>
              </div>
            ))}
          </div>
        );
      })()}
    </div>
  );
}

// ============ RELATÓRIOS ============
function Relatorios({ vendas, produtos, loja, toast, relDe, setRelDe, relAte, setRelAte }: any) {
  const [tab, setTab] = useState<'vendas' | 'estoque'>('vendas');

  const de = new Date(relDe + 'T00:00:00');
  const ate = new Date(relAte + 'T23:59:59');
  const vs = vendas.filter((v) => {
    const d = new Date(v.data);
    return d >= de && d <= ate;
  });
  const total = vs.reduce((s, v) => s + Number(v.total || 0), 0);
  const porForma: Record<string, number> = {};
  vs.forEach((v) => { porForma[v.formaPagamento] = (porForma[v.formaPagamento] || 0) + Number(v.total || 0); });
  const porCat: Record<string, number> = {};
  vs.forEach((v) => {
    v.itens.forEach((it) => {
      const p = produtos.find((x) => x.id === it.produtoId);
      const cat = p ? p.categoria : 'Outros';
      porCat[cat] = (porCat[cat] || 0) + (it.qtd * it.preco);
    });
  });
  const topProd: Record<string, number> = {};
  vs.forEach((v) => {
    v.itens.forEach((it) => { topProd[it.nome] = (topProd[it.nome] || 0) + it.qtd; });
  });
  const top = Object.keys(topProd).sort((a, b) => topProd[b] - topProd[a]).slice(0, 10);
  const labels = { dinheiro: 'Dinheiro', pix: 'PIX', debito: 'Débito', credito: 'Crédito', fiado: 'Fiado' };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-[#0b132b]">📈 Relatórios</h2>
        <p className="text-sm text-gray-500">Vendas e estoque</p>
      </div>
      <div className="flex gap-2">
        <button onClick={() => setTab('vendas')} className={`px-4 py-2 border rounded text-sm font-medium ${tab === 'vendas' ? 'bg-green-600 text-white border-green-600' : 'border-gray-300 hover:bg-gray-50'}`}>💰 Vendas</button>
        <button onClick={() => setTab('estoque')} className={`px-4 py-2 border rounded text-sm font-medium ${tab === 'estoque' ? 'bg-green-600 text-white border-green-600' : 'border-gray-300 hover:bg-gray-50'}`}>📦 Estoque</button>
      </div>
      {tab === 'vendas' && (
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div className="p-3 border border-gray-200 rounded">
            <label className="block text-xs font-semibold text-gray-500 mb-1">De</label>
            <input type="date" id="rel-de" value={relDe} onChange={(e) => setRelDe(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
          </div>
          <div className="p-3 border border-gray-200 rounded">
            <label className="block text-xs font-semibold text-gray-500 mb-1">Até</label>
            <input type="date" id="rel-ate" value={relAte} onChange={(e) => setRelAte(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" id="rel-cards">
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <h4 className="text-xs font-bold text-[#0b132b] mb-2 border-b border-gray-200 pb-1">💰 Resumo</h4>
            <div className="text-sm"><span className="text-gray-500">Total em Vendas</span>: <strong className="block">{fmtMoney(total)}</strong></div>
            <div className="text-sm"><span className="text-gray-500">Nº de Vendas</span>: <strong className="block">{vs.length}</strong></div>
            <div className="text-sm"><span className="text-gray-500">Ticket Médio</span>: <strong className="block">{fmtMoney(vs.length ? total / vs.length : 0)}</strong></div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <h4 className="text-xs font-bold text-[#0b132b] mb-2 border-b border-gray-200 pb-1">💳 Por Forma de Pagamento</h4>
            {Object.keys(porForma).length ? Object.keys(porForma).map((f) => (
              <div key={f} className="text-sm flex justify-between"><span>{esc(labels[f as keyof typeof labels] || f)}</span><strong>{fmtMoney(porForma[f])}</strong></div>
            )) : <p className="text-sm text-gray-400">—</p>}
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <h4 className="text-xs font-bold text-[#0b132b] mb-2 border-b border-gray-200 pb-1">🏷️ Por Categoria</h4>
            {Object.keys(porCat).length ? Object.keys(porCat).sort((a, b) => porCat[b] - porCat[a]).map((c) => (
              <div key={c} className="text-sm flex justify-between"><span>{esc(c)}</span><strong>{fmtMoney(porCat[c])}</strong></div>
            )) : <p className="text-sm text-gray-400">—</p>}
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <h4 className="text-xs font-bold text-[#0b132b] mb-2 border-b border-gray-200 pb-1">🔥 Top Produtos</h4>
            {top.length ? top.map((n) => (
              <div key={n} className="text-sm flex justify-between"><span>{esc(n)}</span><strong>{r3(topProd[n])}</strong></div>
            )) : <p className="text-sm text-gray-400">—</p>}
          </div>
        </div>
      </div>
      )}
      {tab === 'estoque' && (() => {
        const zerados = produtos.filter((p) => Number(p.estoque) <= 0);
        const criticos = produtos.filter((p) => Number(p.estoque) > 0 && Number(p.minimo) > 0 && Number(p.estoque) <= Number(p.minimo));
        const todos = produtos.slice().sort((a, b) => {
          const ca = (a.categoria || '').localeCompare(b.categoria || '');
          if (ca !== 0) return ca;
          return (a.nome || '').localeCompare(b.nome || '');
        });
        const valorCusto = produtos.reduce((s, p) => s + (Number(p.custo || 0) * Number(p.estoque || 0)), 0);
        const valorVenda = produtos.reduce((s, p) => s + (Number(p.preco || 0) * Number(p.estoque || 0)), 0);

        const tabela = (lista: any[], vazioMsg: string) => (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mb-6">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Cód</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Produto</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Categoria</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Estoque</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Mínimo</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Preço Venda</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Valor Total</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.length ? lista.map((p) => {
                    const estTxt = descEstoque(p);
                    const pill = Number(p.estoque) <= 0
                      ? <span className="bg-red-100 text-red-700 text-xs px-2 py-1 rounded font-bold">{estTxt}</span>
                      : (Number(p.minimo) > 0 && Number(p.estoque) <= Number(p.minimo)
                        ? <span className="bg-amber-100 text-amber-700 text-xs px-2 py-1 rounded font-bold">{estTxt}</span>
                        : <span>{estTxt}</span>);
                    return (
                      <tr key={p.id} className="border-b border-gray-100">
                        <td className="px-4 py-2">{esc(p.codigo || '—')}</td>
                        <td className="px-4 py-2 font-bold">{esc(p.nome)}</td>
                        <td className="px-4 py-2">{esc(p.categoria || '—')}</td>
                        <td className="px-4 py-2">{pill}</td>
                        <td className="px-4 py-2">{fmtQty(p.minimo || 0, p.unidade)}</td>
                        <td className="px-4 py-2">{fmtMoney(p.preco)}</td>
                        <td className="px-4 py-2">{fmtMoney(Number(p.preco || 0) * Number(p.estoque || 0))}</td>
                      </tr>
                    );
                  }) : (
                    <tr><td colSpan={7} className="px-4 py-4 text-center text-gray-400">{vazioMsg}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );

        return (
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-sm font-bold text-[#0b132b]">Relatório de Estoque</h3>
              <div className="flex gap-2">
                <button className="bg-green-600 text-white px-3 py-1 rounded text-sm font-bold hover:bg-green-700" onClick={() => imprimirRelatorioEstoque(produtos, loja)}>🖨️ Imprimir (A4)</button>
                <button className="bg-gray-200 text-gray-800 px-3 py-1 rounded text-sm font-bold hover:bg-gray-300" onClick={() => { imprimirRelatorioEstoque(produtos, loja); toast('💡 Na janela que abrir, escolha "Salvar como PDF"'); }}>📄 Salvar PDF</button>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
              <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-green-500">
                <div className="text-xs font-semibold text-gray-500 uppercase">Total de Produtos</div>
                <div className="text-2xl font-bold text-[#0b132b]">{produtos.length}</div>
              </div>
              <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-red-500">
                <div className="text-xs font-semibold text-gray-500 uppercase">Zerados</div>
                <div className="text-2xl font-bold text-red-600">{zerados.length}</div>
              </div>
              <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-amber-500">
                <div className="text-xs font-semibold text-gray-500 uppercase">Críticos</div>
                <div className="text-2xl font-bold text-amber-600">{criticos.length}</div>
              </div>
              <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-green-500">
                <div className="text-xs font-semibold text-gray-500 uppercase">Valor em Custo</div>
                <div className="text-2xl font-bold text-[#0b132b]">{fmtMoney(valorCusto)}</div>
              </div>
              <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-green-500">
                <div className="text-xs font-semibold text-gray-500 uppercase">Valor em Venda</div>
                <div className="text-2xl font-bold text-[#0b132b]">{fmtMoney(valorVenda)}</div>
              </div>
            </div>
            <h3 className="text-xs font-bold text-green-600 uppercase border-b border-gray-200 pb-1 mb-3">🔴 Estoque Zerado</h3>
            {tabela(zerados, 'Nenhum produto zerado 👍')}
            <h3 className="text-xs font-bold text-green-600 uppercase border-b border-gray-200 pb-1 mb-3">⚠️ Estoque Crítico</h3>
            {tabela(criticos, 'Nenhum produto em estado crítico 👍')}
            <h3 className="text-xs font-bold text-green-600 uppercase border-b border-gray-200 pb-1 mb-3">📋 Estoque Geral</h3>
            {tabela(todos, 'Nenhum produto cadastrado')}
          </div>
        );
      })()}
    </div>
  );
}

// ============ RELATÓRIO DE ESTOQUE (IMPRESSÃO) ============
function imprimirRelatorioEstoque(produtos: Produto[], loja: LojaConfig) {
  const zerados = produtos.filter((p) => Number(p.estoque) <= 0);
  const criticos = produtos.filter((p) => Number(p.estoque) > 0 && Number(p.minimo) > 0 && Number(p.estoque) <= Number(p.minimo));
  const todos = produtos.slice().sort((a, b) => {
    const ca = (a.categoria || '').localeCompare(b.categoria || '');
    if (ca !== 0) return ca;
    return (a.nome || '').localeCompare(b.nome || '');
  });
  const valorVenda = produtos.reduce((s, p) => s + (Number(p.preco || 0) * Number(p.estoque || 0)), 0);

  const tabelaHtml = (lista: Produto[], titulo: string, vazio: string) => {
    let html = '<h3 style="margin-top:16px;font-size:12px;border-bottom:2px solid #000;padding-bottom:4px;text-transform:uppercase;">' + titulo + ' (' + lista.length + ')</h3>';
    html += '<table style="width:100%;border-collapse:collapse;margin-top:4px;font-size:10px;"><thead><tr>' +
      '<th style="border:1px solid #000;padding:4px 5px;text-align:left;background:#e8f0fe;">Cód</th>' +
      '<th style="border:1px solid #000;padding:4px 5px;text-align:left;background:#e8f0fe;">Produto</th>' +
      '<th style="border:1px solid #000;padding:4px 5px;text-align:left;background:#e8f0fe;">Categoria</th>' +
      '<th style="border:1px solid #000;padding:4px 5px;text-align:left;background:#e8f0fe;">Estoque</th>' +
      '<th style="border:1px solid #000;padding:4px 5px;text-align:right;background:#e8f0fe;">Preço</th>' +
      '<th style="border:1px solid #000;padding:4px 5px;text-align:right;background:#e8f0fe;">Total</th>' +
    '</tr></thead><tbody>';
    if (!lista.length) html += '<tr><td colspan="6" style="border:1px solid #000;padding:5px;text-align:center;color:#666;">' + vazio + '</td></tr>';
    else lista.forEach((p) => {
      html += '<tr>' +
        '<td style="border:1px solid #000;padding:4px 5px;">' + esc(p.codigo || '—') + '</td>' +
        '<td style="border:1px solid #000;padding:4px 5px;">' + esc(p.nome) + '</td>' +
        '<td style="border:1px solid #000;padding:4px 5px;">' + esc(p.categoria || '—') + '</td>' +
        '<td style="border:1px solid #000;padding:4px 5px;">' + descEstoque(p) + '</td>' +
        '<td style="border:1px solid #000;padding:4px 5px;text-align:right;">' + fmtMoney(p.preco) + '</td>' +
        '<td style="border:1px solid #000;padding:4px 5px;text-align:right;">' + fmtMoney(Number(p.preco || 0) * Number(p.estoque || 0)) + '</td>' +
      '</tr>';
    });
    html += '</tbody></table>';
    return html;
  };

  const html = '<div style="font-family:Arial,sans-serif;font-size:11px;color:#000;">' +
    '<div style="text-align:center;margin-bottom:10px;">' +
      (loja.logo ? '<img src="' + loja.logo + '" style="max-height:50px;margin-bottom:4px;">' : '') +
      '<h2 style="font-size:16px;margin:2px 0;">' + esc(loja.nome || 'CONVENIÊNCIA') + '</h2>' +
      (loja.cnpj ? '<p style="margin:1px 0;font-size:10px;">CNPJ: ' + esc(loja.cnpj) + '</p>' : '') +
      (loja.telefone ? '<p style="margin:1px 0;font-size:10px;">Tel: ' + esc(loja.telefone) + '</p>' : '') +
    '</div>' +
    '<h1 style="text-align:center;font-size:14px;margin:10px 0;border-bottom:2px solid #000;padding-bottom:5px;">RELATÓRIO DE ESTOQUE</h1>' +
    '<p style="text-align:center;font-size:10px;margin:0 0 10px 0;">Gerado em ' + fmtDataHora(new Date().toISOString()) + '</p>' +
    '<table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:6px;">' +
      '<tr><td style="border:1px solid #000;padding:4px 6px;"><strong>Total</strong></td><td style="border:1px solid #000;padding:4px 6px;">' + produtos.length + '</td><td style="border:1px solid #000;padding:4px 6px;"><strong>Zerados</strong></td><td style="border:1px solid #000;padding:4px 6px;">' + zerados.length + '</td></tr>' +
      '<tr><td style="border:1px solid #000;padding:4px 6px;"><strong>Críticos</strong></td><td style="border:1px solid #000;padding:4px 6px;">' + criticos.length + '</td><td style="border:1px solid #000;padding:4px 6px;"><strong>Valor Venda</strong></td><td style="border:1px solid #000;padding:4px 6px;">' + fmtMoney(valorVenda) + '</td></tr>' +
    '</table>' +
    tabelaHtml(zerados, 'Estoque Zerado', 'Nenhum produto zerado') +
    tabelaHtml(criticos, 'Estoque Crítico', 'Nenhum produto crítico') +
    tabelaHtml(todos, 'Estoque Geral', 'Nenhum produto cadastrado') +
  '</div>';

  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow!.document;
  doc.open();
  doc.write('<!DOCTYPE html><html><head><meta charset="UTF-8"><style>@page{size:A4 portrait;margin:12mm 10mm;}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;}html,body{margin:0;padding:0;background:#fff;font-family:Arial,sans-serif;}table{page-break-inside:auto;}tr{page-break-inside:avoid;}thead{display:table-header-group;}</style></head><body>' + html + '</body></html>');
  doc.close();
  iframe.onload = () => { setTimeout(() => { try { iframe.contentWindow!.focus(); iframe.contentWindow!.print(); } catch (e) {} }, 300); };
  setTimeout(() => { if (document.body.contains(iframe)) document.body.removeChild(iframe); }, 60000);
}

// ============ LOJA CONFIG ============
function LojaConfigPage({ loja, setLoja, lojaNome, setLojaNome, lojaCnpj, setLojaCnpj, lojaTelefone, setLojaTelefone, lojaEmail, setLojaEmail, lojaEndereco, setLojaEndereco, salvar, toast, produtos, clientes, fornecedores, vendas, fiados, contasPagar, contasReceber, categorias, caixa, usuariosRef, setCategorias, setProdutos, setClientes, setFornecedores, setVendas, setContasPagar, setContasReceber, setFiados, setCaixa }: any) {
  const carregarLoja = () => {
    setLojaNome(loja.nome || '');
    setLojaCnpj(loja.cnpj || '');
    setLojaTelefone(loja.telefone || '');
    setLojaEmail(loja.email || '');
    setLojaEndereco(loja.endereco || '');
  };

  const salvarLoja = (e: React.FormEvent) => {
    e.preventDefault();
    setLoja({ ...loja, nome: lojaNome, cnpj: lojaCnpj, telefone: lojaTelefone, email: lojaEmail, endereco: lojaEndereco });
    salvar();
    toast('✅ Loja atualizada');
  };

  const carregarLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 500000) { alert('Máx 500KB'); e.target.value = ''; return; }
    const r = new FileReader();
    r.onload = (ev) => {
      setLoja({ ...loja, logo: ev.target.result as string });
      salvar();
      toast('✅ Logo atualizado');
    };
    r.readAsDataURL(f);
  };

  const removerLogo = () => {
    setLoja({ ...loja, logo: '' });
    salvar();
    toast('🗑️ Logo removido');
  };

  const exportarBackup = () => {
    const caixaInfo = caixa.aberto
      ? 'CAIXA ABERTO desde ' + fmtDataHora(caixa.abertura) + ' com ' + caixa.movimentos.length + ' movimentos'
      : 'Caixa fechado, ' + caixa.fechamentos.length + ' fechamentos no histórico';
    const msg = 'Vou gerar o backup com TODOS os dados desta loja:\n\n' +
      '• ' + produtos.length + ' produtos\n' +
      '• ' + clientes.length + ' clientes\n' +
      '• ' + fornecedores.length + ' fornecedores\n' +
      '• ' + vendas.length + ' vendas\n' +
      '• ' + fiados.length + ' fiados\n' +
      '• ' + contasPagar.length + ' contas a pagar\n' +
      '• ' + contasReceber.length + ' contas a receber\n' +
      '• ' + categorias.length + ' categorias\n' +
      '• Caixa: ' + caixaInfo + '\n\nContinuar?';
    if (!confirm(msg)) return;
    try {
      const backup = {
        _app: 'CONVENIENCIA', _versao: 6, _data: new Date().toISOString(),
        categorias, produtos, clientes, fornecedores, vendas,
        contasPagar, contasReceber, fiados, loja, caixa,
      };
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dataNome = new Date().toISOString().slice(0, 10) + '-' + new Date().toTimeString().slice(0, 5).replace(':', 'h');
      a.download = 'backup-' + lojaAtualId + '-' + dataNome + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      toast('✅ Backup gerado! Guarde o arquivo em local seguro.');
    } catch (err: any) {
      alert('❌ Erro ao gerar backup: ' + err.message);
    }
  };

  const importarBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const msg = '⚠️ ATENÇÃO!\n\nRestaurar backup vai SUBSTITUIR TODOS os dados atuais DESTA LOJA:\n' +
      '• Produtos, clientes, fornecedores\n' +
      '• Vendas e fiados\n' +
      '• Contas a pagar e receber\n' +
      '• Caixa (aberto ou fechado)\n\nTem certeza que deseja continuar?';
    if (!confirm(msg)) { e.target.value = ''; return; }
    const r = new FileReader();
    r.onload = (ev) => {
      try {
        const b = JSON.parse(ev.target.result as string);
        if (b._app !== 'CONVENIENCIA') { alert('Arquivo não é um backup válido do sistema.'); e.target.value = ''; return; }
        const novasCategorias = Array.isArray(b.categorias) && b.categorias.length ? b.categorias : categorias;
        const novosProdutos = Array.isArray(b.produtos) ? b.produtos : [];
        const novosClientes = Array.isArray(b.clientes) ? b.clientes : [];
        const novosFornecedores = Array.isArray(b.fornecedores) ? b.fornecedores : [];
        const novasVendas = Array.isArray(b.vendas) ? b.vendas : [];
        const novasContasPagar = Array.isArray(b.contasPagar) ? b.contasPagar : [];
        const novasContasReceber = Array.isArray(b.contasReceber) ? b.contasReceber : [];
        const novosFiados = Array.isArray(b.fiados) ? b.fiados : [];
        const novaLoja = (b.loja && typeof b.loja === 'object') ? b.loja : loja;
        const novoCaixa = (b.caixa && typeof b.caixa === 'object') ? {
          aberto: !!b.caixa.aberto,
          abertura: b.caixa.abertura || null,
          valorInicial: Number(b.caixa.valorInicial) || 0,
          movimentos: Array.isArray(b.caixa.movimentos) ? b.caixa.movimentos : [],
          fechamentos: Array.isArray(b.caixa.fechamentos) ? b.caixa.fechamentos : [],
        } : caixa;
        // Grava direto no banco (o estado React ainda é o antigo neste instante)
        let ok = true;
        ok = DB.set('categorias', novasCategorias) && ok;
        ok = DB.set('produtos', novosProdutos) && ok;
        ok = DB.set('clientes', novosClientes) && ok;
        ok = DB.set('fornecedores', novosFornecedores) && ok;
        ok = DB.set('vendas', novasVendas) && ok;
        ok = DB.set('contasPagar', novasContasPagar) && ok;
        ok = DB.set('contasReceber', novasContasReceber) && ok;
        ok = DB.set('fiados', novosFiados) && ok;
        ok = DB.set('loja', novaLoja) && ok;
        ok = DB.set('caixa', novoCaixa) && ok;
        if (!ok) {
          alert('⚠️ Erro ao salvar os dados restaurados.');
          e.target.value = '';
          return;
        }
        pushToCloud(novasCategorias, novosProdutos, novosClientes, novosFornecedores, novasVendas, novasContasPagar, novasContasReceber, novosFiados, novaLoja, novoCaixa, usuariosRef.current);
        setCategorias(novasCategorias);
        setProdutos(novosProdutos);
        setClientes(novosClientes);
        setFornecedores(novosFornecedores);
        setVendas(novasVendas);
        setContasPagar(novasContasPagar);
        setContasReceber(novasContasReceber);
        setFiados(novosFiados);
        setLoja(novaLoja);
        setCaixa(novoCaixa);
        alert('✅ Backup restaurado com sucesso!\nA página vai recarregar.');
        location.reload();
      } catch (ex: any) {
        alert('❌ Erro ao ler o arquivo: ' + ex.message);
      } finally {
        e.target.value = '';
      }
    };
    r.readAsText(file);
  };

  useEffect(() => {
    carregarLoja();
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-[#0b132b]">🏪 Configurações da Loja</h2>
        <p className="text-sm text-gray-500">Dados impressos no cupom</p>
      </div>
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <form onSubmit={salvarLoja}>
          <div className="mb-4">
            <h3 className="text-xs font-bold text-green-600 uppercase border-b border-gray-200 pb-1">Identificação</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Nome da Loja *</label>
              <input type="text" id="loja-nome" value={lojaNome} onChange={(e) => setLojaNome(e.target.value)} required className="w-full px-2 py-1 border border-gray-300 rounded" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">CNPJ/CPF</label>
              <input type="text" id="loja-cnpj" value={lojaCnpj} onChange={(e) => setLojaCnpj(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Telefone</label>
              <input type="text" id="loja-telefone" value={lojaTelefone} onChange={(e) => setLojaTelefone(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">E-mail</label>
              <input type="email" id="loja-email" value={lojaEmail} onChange={(e) => setLojaEmail(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
            </div>
          </div>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-700 mb-1">Endereço</label>
            <input type="text" id="loja-endereco" value={lojaEndereco} onChange={(e) => setLojaEndereco(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
          </div>
          <div className="mb-4">
            <h3 className="text-xs font-bold text-green-600 uppercase border-b border-gray-200 pb-1 mb-3">Logotipo</h3>
            <div className="flex gap-4 items-center">
              <div className="w-32 h-20 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center bg-gray-50">
                {loja.logo ? <img src={loja.logo} alt="logo" className="max-w-full max-h-full object-contain" /> : <span className="text-gray-400 text-xs">Sem logo</span>}
              </div>
              <div>
                <input type="file" accept="image/*" onChange={carregarLogo} className="mb-1" />
                <div className="text-xs text-gray-500">PNG, JPG ou SVG (máx. 500KB)</div>
                <button type="button" className="bg-red-500 text-white px-2 py-1 rounded text-xs hover:bg-red-600 mt-1" onClick={removerLogo}>Remover</button>
              </div>
            </div>
          </div>
          <button type="submit" className="bg-green-600 text-white px-4 py-2 rounded font-bold hover:bg-green-700">💾 Salvar</button>
        </form>
      </div>
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-xs font-bold text-green-600 uppercase border-b border-gray-200 pb-1 mb-3">💾 Backup Completo (Desta Loja)</h3>
        <div className="bg-green-50 text-green-800 p-3 rounded text-sm mb-3">✅ O backup inclui todos os dados e o caixa atual desta loja.</div>
        <div className="flex gap-3">
          <button className="bg-green-600 text-white px-4 py-2 rounded font-bold hover:bg-green-700" onClick={exportarBackup}>📥 Baixar Backup</button>
          <div className="relative overflow-hidden inline-block">
            <button className="bg-green-600 text-white px-4 py-2 rounded font-bold hover:bg-green-700">📤 Restaurar</button>
            <input type="file" accept=".json" onChange={importarBackup} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ============ USUARIOS ============
function UsuariosPage({ usuarios, setUsuarios, salvarUsuarios, toast }: any) {
  const aprovarUsuario = (id: number) => {
    const u = usuarios.find((x) => x.id === id);
    if (!u) return;
    const novaLista = usuarios.map((x) => x.id === id ? { ...x, status: 'aprovado' as const } : x);
    setUsuarios(novaLista);
    salvarUsuarios(novaLista);
    toast('✅ Aprovado');
  };

  const excluirUsuario = (id: number) => {
    const u = usuarios.find((x) => x.id === id);
    if (!u) return;
    if (u.isAdmin) { alert('Não é possível excluir o admin.'); return; }
    if (!confirm('Excluir usuário ' + u.usuario + '?')) return;
    const novaLista = usuarios.filter((x) => x.id !== id);
    setUsuarios(novaLista);
    salvarUsuarios(novaLista);
  };

  const pend = usuarios.filter((u) => u.status === 'pendente');
  const apr = usuarios.filter((u) => u.status === 'aprovado');

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-[#0b132b]">👤 Usuários do Sistema</h2>
        <p className="text-sm text-gray-500">Aprovação de acessos e vinculação de loja</p>
      </div>
      <div className="mb-4">
        <h3 className="text-sm font-bold text-[#0b132b]">⏳ Pendentes ({pend.length})</h3>
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Nome</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Usuário</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Loja</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Ações</th>
              </tr>
            </thead>
            <tbody>
              {!pend.length ? (
                <tr><td colSpan="4" className="px-4 py-4 text-center text-gray-400">Nenhum pendente</td></tr>
              ) : pend.map((u) => {
                const lNome = LOJAS.find((l) => l.id === u.lojaId);
                return (
                  <tr key={u.id} className="border-b border-gray-100">
                    <td className="px-4 py-2">{esc(u.nome)}</td>
                    <td className="px-4 py-2">{esc(u.usuario)}</td>
                    <td className="px-4 py-2">{lNome ? lNome.nome : '-'}</td>
                    <td className="px-4 py-2">
                      <button className="text-green-600 hover:text-green-800 mr-2" onClick={() => aprovarUsuario(u.id)}>✅</button>
                      <button className="text-red-600 hover:text-red-800" onClick={() => excluirUsuario(u.id)}>❌</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="mb-4">
        <h3 className="text-sm font-bold text-[#0b132b]">✅ Aprovados ({apr.length})</h3>
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Nome</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Usuário</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Loja / Tipo</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Ações</th>
              </tr>
            </thead>
            <tbody>
              {!apr.length ? (
                <tr><td colSpan="4" className="px-4 py-4 text-center text-gray-400">Nenhum</td></tr>
              ) : apr.map((u) => {
                let tipo: React.ReactNode;
                if (u.isAdmin) {
                  tipo = <span className="bg-green-100 text-green-700 text-xs px-2 py-1 rounded font-bold">ADMIN GERAL</span>;
                } else {
                  const lNome = LOJAS.find((l) => l.id === u.lojaId);
                  tipo = <span className="bg-gray-100 text-gray-700 text-xs px-2 py-1 rounded font-bold">OPERADOR - {lNome ? lNome.nome : 'Sem loja'}</span>;
                }
                return (
                  <tr key={u.id} className="border-b border-gray-100">
                    <td className="px-4 py-2">{esc(u.nome)}</td>
                    <td className="px-4 py-2">{esc(u.usuario)}</td>
                    <td className="px-4 py-2">{tipo}</td>
                    <td className="px-4 py-2">{u.isAdmin ? '—' : <button className="text-red-600 hover:text-red-800" onClick={() => excluirUsuario(u.id)}>🗑️</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
