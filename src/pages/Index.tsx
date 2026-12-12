import React, { useState, useEffect, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  LayoutDashboard, ShoppingCart, CreditCard, Package, Users, Building,
  DollarSign, BarChart3, ShieldAlert, Plus, Settings, LogOut,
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
const SUPABASE_URL = 'https://ftvzbvutrrdndnawcank.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_gJx-1FNtED_9qDZ_USSemw_STHViaU0';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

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
const pushToCloud = async (
  categorias: Categoria[], produtos: Produto[], clientes: Cliente[],
  fornecedores: Fornecedor[], vendas: Venda[], contasPagar: ContaPagar[],
  contasReceber: ContaReceber[], fiados: Fiado[], loja: LojaConfig, caixa: Caixa,
  usuarios: Usuario[]
) => {
  try {
    const estado = { categorias, produtos, clientes, fornecedores, vendas, contasPagar, contasReceber, fiados, loja, caixa };
    await supabase.from('app_state').upsert({
      id: 'conveniencia_' + lojaAtualId,
      data: estado,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' });
    await supabase.from('app_state').upsert({
      id: 'conveniencia_usuarios_global',
      data: { usuarios },
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' });
  } catch (err) {
    console.error('❌ Erro ao enviar para a nuvem:', err);
  }
};

const pullFromCloud = async (
  setState: (s: any) => void
) => {
  try {
    const { data: gData } = await supabase.from('app_state').select('data').eq('id', 'conveniencia_usuarios_global').single();
    if (gData?.data?.usuarios?.length) {
      setState((prev: any) => ({ ...prev, usuarios: gData.data.usuarios }));
    }
    const { data, error } = await supabase.from('app_state').select('data').eq('id', 'conveniencia_' + lojaAtualId).single();
    if (error && error.code !== 'PGRST116') throw error;
    if (data?.data) {
      const d = data.data;
      setState((prev: any) => ({
        ...prev,
        categorias: d.categorias || prev.categorias,
        produtos: d.produtos || prev.produtos,
        clientes: d.clientes || prev.clientes,
        fornecedores: d.fornecedores || prev.fornecedores,
        vendas: d.vendas || prev.vendas,
        contasPagar: d.contasPagar || prev.contasPagar,
        contasReceber: d.contasReceber || prev.contasReceber,
        fiados: d.fiados || prev.fiados,
        loja: d.loja || prev.loja,
        caixa: d.caixa ? {
          ...d.caixa,
          movimentos: Array.isArray(d.caixa.movimentos) ? d.caixa.movimentos : [],
          fechamentos: Array.isArray(d.caixa.fechamentos) ? d.caixa.fechamentos : [],
        } : prev.caixa,
      }));
    }
  } catch (err) {
    console.error('❌ Erro ao puxar da nuvem:', err);
  }
};

// ============ COMPONENTES AUXILIARES ============
const Toast = ({ msg, tipo }: { msg: string; tipo?: 'erro' }) => {
  return (
    <div className={`fixed top-20 right-20 bg-white p-4 rounded-lg shadow-lg border-l-4 ${tipo === 'erro' ? 'border-red-500 text-red-800' : 'border-green-500 text-green-800'} font-semibold text-sm z-9999 max-w-[360px] flex items-center gap-2 animate-[slideIn_0.3s_ease-out] `}>
      {msg}
    </div>
  );
};

const ModalOverlay = ({ id, isOpen, onClose, children }: { id: string; isOpen: boolean; onClose: () => void; children: React.ReactNode }) => {
  if (!isOpen) return null;
  return (
    <div className={`fixed inset-0 bg-black/80 z-1000 flex items-center justify-center p-4 overflow-y-auto`} onClick={onClose}>
      <div className="bg-white rounded-14 max-w-lg w-full max-h-90vh overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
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
  const [relDe, setRelDe] = useState('');
  const [relAte, setRelAte] = useState('');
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
  const [regLoja, setRegLoja] = useState('');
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

  // Inicialização
  useEffect(() => {
    const u = DB.get('usuarios', SEED_USERS);
    if (Array.isArray(u) && u.length) setUsuarios(u);
    carregarDadosLoja();
  }, []);

  const carregarDadosLoja = useCallback(() => {
    const cats = DB.get('categorias', SEED_CATS);
    setCategorias(Array.isArray(cats) && cats.length ? cats : SEED_CATS.slice());
    setProdutos(DB.get('produtos', []));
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
    migrarProdutos(produtos);
  }, []);

  const salvar = useCallback(() => {
    let ok = true;
    ok = DB.set('categorias', categorias) && ok;
    ok = DB.set('produtos', produtos) && ok;
    ok = DB.set('clientes', clientes) && ok;
    ok = DB.set('fornecedores', fornecedores) && ok;
    ok = DB.set('vendas', vendas) && ok;
    ok = DB.set('contasPagar', contasPagar) && ok;
    ok = DB.set('contasReceber', contasReceber) && ok;
    ok = DB.set('fiados', fiados) && ok;
    ok = DB.set('loja', loja) && ok;
    ok = DB.set('caixa', caixa) && ok;
    ok = DB.set('usuarios', usuarios) && ok;
    pushToCloud(categorias, produtos, clientes, fornecedores, vendas, contasPagar, contasReceber, fiados, loja, caixa, usuarios);
    return ok;
  }, [categorias, produtos, clientes, fornecedores, vendas, contasPagar, contasReceber, fiados, loja, caixa, usuarios]);

  const sincronizarNuvem = useCallback(async () => {
    await pullFromCloud((s: any) => {
      setCategorias(s.categorias || categorias);
      setProdutos(s.produtos || produtos);
      setClientes(s.clientes || clientes);
      setFornecedores(s.fornecedores || fornecedores);
      setVendas(s.vendas || vendas);
      setContasPagar(s.contasPagar || contasPagar);
      setContasReceber(s.contasReceber || contasReceber);
      setFiados(s.fiados || fiados);
      setLoja(s.loja || loja);
      setCaixa(s.caixa || caixa);
      setUsuarios(s.usuarios || usuarios);
    });
  }, [categorias, produtos, clientes, fornecedores, vendas, contasPagar, contasReceber, fiados, loja, caixa, usuarios]);

  const toast = (msg: string, tipo?: 'erro') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, msg, tipo }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  };

  const abrirModal = (id: string) => setModalAberto(id);
  const fecharModal = () => setModalAberto(null);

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

      {/* Dashboard App */}
      {usuarioLogado && (
        <div className="h-screen flex flex-col overflow-hidden">
          <header className="bg-[#0b132b] text-white px-6 py-3 flex justify-between items-center shrink-0 z-10">
            <div className="text-lg font-bold" id="brand-title">{loja.nome || 'CONVENIÊNCIA'}</div>
            <div className="flex items-center gap-4 text-sm">
              {usuarioLogado.isAdmin && (
                <select className="bg-white/10 border border-white/30 text-white px-2 py-1 rounded text-sm focus:outline-none" value={lojaAtualId} onChange={(e) => {
                  lojaAtualId = e.target.value;
                  carregarDadosLoja();
                  sincronizarNuvem();
                }}>
                  {LOJAS.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
                </select>
              )}
              <span>Olá, <strong>{usuarioLogado.nome}</strong></span>
              <span className="bg-green-600 text-white px-2 py-0.5 rounded text-[10px] font-bold">{usuarioLogado.isAdmin ? 'ADMIN' : 'OPERADOR'}</span>
              <button onClick={() => { setUsuarioLogado(null); lojaAtualId = 'jb'; }} className="bg-transparent border border-white/30 text-white px-3 py-1 rounded hover:bg-white/10 text-sm">Sair</button>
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
              {page === 'dashboard' && <Dashboard />}
              {page === 'pdv' && <PDV />}
              {page === 'caixa' && <Caixa />}
              {page === 'produtos' && <Produtos />}
              {page === 'clientes' && <Clientes />}
              {page === 'fornecedores' && <Fornecedores />}
              {page === 'financeiro' && <Financeiro />}
              {page === 'relatorios' && <Relatorios />}
              {page === 'loja' && <LojaConfigPage />}
              {page === 'usuarios' && <UsuariosPage />}
            </main>
          </div>
        </div>
      )}

      {/* Toasts */}
      {toasts.map((t) => (
        <Toast key={t.id} msg={t.msg} tipo={t.tipo} />
      ))}

      {/* Modal Registro */}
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
              setUsuarios([...usuarios, novo]);
              salvar();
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
              fecharModal();
              setProdCodigo(''); setProdBarras(''); setProdNome(''); setProdCategoria(''); setProdUnidade('un');
              setProdConteudo(''); setProdCusto('0'); setProdPreco('0'); setProdPrecoUn('');
              setProdEstoque('0'); setProdMinimo('0'); setProdValidade(''); setProdFornecedor('');
              toast('✅ Produto salvo');
            }}>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Código Interno</label>
                    <input value={prodCodigo} onChange={(e) => setProdCodigo(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Código de Barras</label>
                    <input value={prodBarras} onChange={(e) => setProdBarras(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" placeholder="Bipe aqui" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Nome *</label>
                  <input value={prodNome} onChange={(e) => setProdNome(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" required />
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
                    <input value={prodCusto} onChange={(e) => setProdCusto(e.target.value)} type="number" min="0" step="0.01" className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Preço de Venda *</label>
                    <input value={prodPreco} onChange={(e) => setProdPreco(e.target.value)} type="number" min="0" step="0.01" required className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Estoque</label>
                    <input value={prodEstoque} onChange={(e) => setProdEstoque(e.target.value)} type="number" min="0" step="0.001" className="w-full px-2 py-1 border border-gray-300 rounded" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Estoque Mínimo</label>
                    <input value={prodMinimo} onChange={(e) => setProdMinimo(e.target.value)} type="number" min="0" step="0.001" className="w-full px-2 py-1 border border-gray-300 rounded" />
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
                carrinho.forEach((it) => {
                  const prod = produtos.find((p) => p.id === it.produtoId);
                  if (prod) prod.estoque = r3(Math.max(0, Number(prod.estoque) - r3(it.qtd * it.baixaPorItem)));
                });
                if (formaPagSel === 'fiado') {
                  setFiados([...fiados, { id: nextId(fiados), clienteId: clienteId!, clienteNome, valor: total, descricao: 'Venda', data: new Date().toISOString(), pago: false }]);
                }
                const numero = 'V' + String(vendas.length + 1).padStart(4, '0');
                const venda: Venda = {
                  id: nextId(vendas), numero, data: new Date().toISOString(), clienteId, clienteNome,
                  itens: carrinho.slice(),
                  subtotal: carrinho.reduce((s, it) => s + it.qtd * it.preco, 0),
                  desconto: parseFloat(pdvDesconto) || 0,
                  total, formaPagamento: formaPagSel,
                };
                setVendas([...vendas, venda]);
                let troco = 0;
                if (formaPagSel === 'dinheiro') {
                  const rec = parseFloat(pagValorRecebido) || 0;
                  if (rec >= total) troco = rec - total;
                }
                if (caixa.aberto && formaPagSel !== 'fiado') {
                  setCaixa({ ...caixa, movimentos: [...caixa.movimentos, {
                    id: nextId(caixa.movimentos), tipo: 'venda', valor: total,
                    descricao: 'Venda ' + numero + ' (' + clienteNome + ')', forma: formaPagSel, data: new Date().toISOString(),
                  }] });
                }
                if (!salvar()) { toast('⚠️ Erro ao salvar. Faça backup!', 'erro'); }
                setVendaAtual(venda);
                setCarrinho([]);
                setPdvDesconto('0');
                setPdvCliente('');
                fecharModal();
                setPagValorRecebido('');
                setFormaPagSel('dinheiro');
                setPage('dashboard');
              } className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">✅ Confirmar</button>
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
            <div className="flex justify-center gap-2">
              <button onClick={() => toast('Impressão de cupom simulada')} className="px-4 py-1 bg-amber-500 text-white rounded text-sm hover:bg-amber-600">🧻 Cupom 58mm</button>
              <button onClick={() => toast('Impressão de cupom simulada')} className="px-4 py-1 bg-amber-500 text-white rounded text-sm hover:bg-amber-600">📃 Cupom 80mm</button>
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
              setCaixa({ aberto: true, abertura: new Date().toISOString(), valorInicial: v, movimentos: [], fechamentos: [] });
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
              <p><strong>Total em Caixa:</strong> <span className="text-green-700 font-bold text-lg">{fmtMoney(caixa.movimentos.reduce((s, m) => s + Number(m.valor || 0), 0) + Number(caixa.valorInicial || 0))}</span></p>
              <div className="border-t pt-3">
                <div className="font-semibold text-sm mb-2">Por Forma de Pagamento</div>
                {Object.entries(caixa.movimentos.reduce((acc: Record<string, number>, m) => {
                  if (m.tipo === 'venda' || m.tipo === 'recebimento') acc[m.forma || 'outros'] = (acc[m.forma || 'outros'] || 0) + Number(m.valor || 0);
                  return acc;
                }, {})).map(([forma, valor]) => (
                  <div key={forma} className="flex justify-between text-sm">{forma}: {fmtMoney(valor)}</div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
              <button type="button" onClick={() => {
                const total = caixa.movimentos.reduce((s, m) => s + Number(m.valor || 0), 0) + Number(caixa.valorInicial || 0);
                setCaixa({ ...caixa, fechamentos: [...caixa.fechamentos, {
                  id: nextId(caixa.fechamentos), abertura: caixa.abertura || '', fechamento: new Date().toISOString(),
                  valorInicial: caixa.valorInicial, total, movimentos: caixa.movimentos.slice(),
                }], aberto: false, abertura: null, valorInicial: 0, movimentos: [] });
                salvar();
                fecharModal();
                toast('✅ Caixa fechado. Total: ' + fmtMoney(total));
              } className="px-4 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700">🔒 Fechar</button>
            </div>
          </div>
        </ModalOverlay>
      )}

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
                <input value="" onChange={() => {}} type="number" min="0.01" step="0.01" className="w-full px-2 py-1 border border-gray-300 rounded" required />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button type="button" onClick={fecharModal} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
              <button type="button" className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">✅ Receber</button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Registro de Usuário (Admin) */}
      {modalAberto === 'modal-registro' && usuarioLogado?.isAdmin && (
        <ModalOverlay id="modal-registro-admin" isOpen onClose={fecharModal}>
          <div className="p-6">
            <h2 className="text-lg font-bold mb-4">👤 Novo Usuário</h2>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (!regNome || !regUsuario || !regSenha) { toast('Preencha todos os campos.', 'erro'); return; }
              if (regSenha !== regSenha2) { toast('Senhas não coincidem.', 'erro'); return; }
              if (usuarios.some((x) => x.usuario.toLowerCase() === regUsuario.toLowerCase())) { toast('Usuário já existe.', 'erro'); return; }
              setUsuarios([...usuarios, {
                id: nextId(usuarios), nome: regNome, usuario: regUsuario, senha: regSenha,
                status: 'aprovado', isAdmin: false, lojaId: regLoja,
              }]);
              salvar();
              fecharModal();
              setRegNome(''); setRegUsuario(''); setRegSenha(''); setRegSenha2('');
              toast('✅ Usuário criado');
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
                  <button type="submit" className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">💾 Salvar</button>
                </div>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}

// ============ SUB-COMPONENTES ============

function Dashboard() {
  return (
    <div>
      <h2 className="text-xl font-bold text-[#0b132b] mb-2">Dashboard</h2>
      <p className="text-sm text-gray-600 mb-6">Visão geral: <span className="font-bold text-green-600">{/* loja nome */}</span></p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-green-500">
          <div className="text-xs text-gray-500 uppercase font-semibold">Vendas Hoje</div>
          <div className="text-2xl font-bold text-[#0b132b]">R$ 0,00</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-blue-500">
          <div className="text-xs text-gray-500 uppercase font-semibold">Nº Vendas Hoje</div>
          <div className="text-2xl font-bold text-[#0b132b]">0</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200 border-t-4 border-amber-500">
          <div className="text-xs text-gray-500 uppercase font-semibold">Ticket Médio</div>
          <div className="text-2xl font-bold text-[#0b132b]">R$ 0,00</div>
        </div>
      </div>
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Venda</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Cliente</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Total</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Pagamento</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Data</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="px-4 py-3 border-b border-gray-100 text-sm" colSpan="5" className="text-center text-gray-400">Nenhuma venda ainda</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PDV() {
  const [carrinho, setCarrinho] = useState<any[]>([]);
  const [busca, setBusca] = useState('');
  const [cliente, setCliente] = useState('');
  const [desconto, setDesconto] = useState('0');
  const [formaPag, setFormaPag] = useState('dinheiro');
  const [valorRecebido, setValorRecebido] = useState('');
  const [modalPagamento, setModalPagamento] = useState(false);
  const [vendaAtual, setVendaAtual] = useState<any>(null);

  const subtotal = carrinho.reduce((s, it) => s + it.qtd * it.preco, 0);
  const desc = parseFloat(desconto) || 0;
  const total = Math.max(0, subtotal - desc);

  const renderProdutos = () => {
    const b = busca.toLowerCase().trim();
    const lista = !b ? [] : []; // produtos viriam do contexto, mas aqui simplificado
    return (
      <div className="space-y-4">
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="🔍 Nome, código ou código de barras (Enter adiciona)..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="flex-1 px-3 py-2 border border-green-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {lista.length === 0 ? (
            <div className="col-span-3 text-center py-10 text-gray-400">Cadastre produtos em <strong>Produtos</strong></div>
          ) : (
            lista.map((p: any) => (
              <div key={p.id} className="bg-gray-50 border border-gray-200 rounded-lg p-3 cursor-pointer hover:border-green-500 transition">
                <div className="text-xs font-bold text-green-600 uppercase mb-1">{p.categoria || '—'}</div>
                <div className="font-semibold text-[#0b132b] mb-1">{p.nome}</div>
                <div className="text-lg font-bold text-green-700">{/* fmtMoney(p.preco) */}</div>
                <div className="text-xs text-gray-500 mt-1">{/* fmtQty(p.estoque, p.unidade) */}</div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  };

  const renderCarrinho = () => (
    <div className="bg-white rounded-lg border border-gray-200 p-4 sticky top-4">
      <div className="flex justify-between items-center mb-3 pb-2 border-b border-gray-200">
        <span className="font-bold text-[#0b132b]">🛍️ Carrinho</span>
        <span className="bg-green-600 text-white px-2 py-0.5 rounded text-xs font-bold">{carrinho.length}</span>
      </div>
      {carrinho.length === 0 ? (
        <div className="text-center py-6 text-gray-400 text-sm italic">Carrinho vazio</div>
      ) : (
        <div className="space-y-2 max-h-60 overflow-y-auto">
          {carrinho.map((it, i) => (
            <div key={i} className="flex justify-between items-start py-2 border-b border-gray-100">
              <div>
                <div className="font-semibold text-sm text-[#0b132b]">{it.nome}</div>
                <div className="text-xs text-gray-500">{it.qtd} × {fmtMoney(it.preco)}</div>
              </div>
              <div className="text-right">
                <div className="font-bold text-sm">{fmtMoney(it.qtd * it.preco)}</div>
                <button onClick={() => setCarrinho(carrinho.filter((_, idx) => idx !== i))} className="text-red-500 hover:text-red-700">🗑️</button>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="flex justify-between text-sm text-gray-600 mb-1"><span>Subtotal</span><span>{fmtMoney(subtotal)}</span></div>
        <div className="flex gap-2">
          <label className="text-xs text-gray-500">Desconto R$</label>
          <input type="number" value={desconto} onChange={(e) => setDesconto(e.target.value)} min="0" step="0.01" className="w-24 px-2 py-1 border border-gray-300 rounded text-sm" />
        </div>
        <div className="flex justify-between text-lg font-bold text-green-700 mt-2"><span>TOTAL</span><span>{fmtMoney(total)}</span></div>
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <button onClick={() => { if (carrinho.length) setModalPagamento(true); }} className="w-full py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700">💳 Finalizar Venda</button>
        <button onClick={() => setCarrinho([])} className="w-full py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg font-semibold hover:bg-red-100">🗑️ Cancelar</button>
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8">
        <h2 className="text-xl font-bold text-[#0b132b] mb-2">🛒 PDV</h2>
        <p className="text-sm text-gray-600 mb-4">Bipe o código de barras ou clique no produto</p>
        {renderProdutos()}
      </div>
      <div className="lg:col-span-4">
        {renderCarrinho()}
      </div>

      {modalPagamento && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setModalPagamento(false)}>
          <div className="bg-white rounded-lg w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">💳 Finalizar Venda</h3>
            <div className="bg-green-50 p-3 rounded text-center mb-4">
              <div className="text-xs text-green-600 font-semibold uppercase">Total a Pagar</div>
              <div className="text-xl font-bold text-green-800">{fmtMoney(total)}</div>
            </div>
            <div className="space-y-3">
              <div className="font-semibold text-sm">Forma de Pagamento</div>
              <div className="grid grid-cols-2 gap-2">
                {['dinheiro', 'pix', 'debito', 'credito', 'fiado'].map((f) => (
                  <button key={f} onClick={() => setFormaPag(f)} className={`px-3 py-2 rounded border text-sm ${formaPag === f ? 'bg-green-50 border-green-500 text-green-700' : 'border-gray-300 text-gray-600'}`}>
                    {f === 'dinheiro' ? '💵 Dinheiro' : f === 'pix' ? '💠 PIX' : f === 'debito' ? '💳 Débito' : f === 'credito' ? '💳 Crédito' : '🏪 Fiado'}
                  </button>
                ))}
              </div>
              {formaPag === 'dinheiro' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Valor Recebido (R$)</label>
                  <input value={valorRecebido} onChange={(e) => setValorRecebido(e.target.value)} type="number" className="w-full px-2 py-1 border border-gray-300 rounded" />
                  {parseFloat(valorRecebido) >= total && (
                    <div className="mt-2 p-2 bg-green-50 text-green-800 rounded text-sm font-bold">💵 Troco: {fmtMoney(parseFloat(valorRecebido) - total)}</div>
                  )}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setModalPagamento(false)} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
              <button onClick={() => { setModalPagamento(false); toast('Venda finalizada com sucesso!'); }} className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">✅ Confirmar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Caixa() {
  return (
    <div>
      <h2 className="text-xl font-bold text-[#0b132b] mb-2">💰 Caixa</h2>
      <p className="text-sm text-gray-600 mb-4">Abertura, sangria, suprimento e fechamento</p>
      <div className="bg-gradient-to-r from-green-500 to-green-600 text-white p-6 rounded-lg mb-6 flex justify-between items-center">
        <div>
          <h3 className="text-lg font-bold">🔒 Caixa Fechado</h3>
          <p className="text-green-100 text-sm opacity-90">Abra para começar a vender</p>
        </div>
        <button className="bg-white text-green-600 px-4 py-2 rounded-lg font-bold hover:bg-green-50">🔓 Abrir Caixa</button>
      </div>
      <div className="flex gap-4">
        <button className="flex-1 bg-amber-500 text-white px-4 py-2 rounded-lg font-bold hover:bg-amber-600">💸 Sangria</button>
        <button className="flex-1 bg-green-500 text-white px-4 py-2 rounded-lg font-bold hover:bg-green-600">💵 Suprimento</button>
        <button className="flex-1 bg-red-500 text-white px-4 py-2 rounded-lg font-bold hover:bg-red-600">🔒 Fechar</button>
      </div>
      <div className="mt-6 bg-white rounded-lg border border-gray-200 overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Data</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Tipo</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Descrição</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Valor</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="px-4 py-3 border-b border-gray-100 text-sm" colSpan="4" className="text-center text-gray-400">Nenhuma movimentação</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Produtos() {
  const [busca, setBusca] = useState('');
  const [tab, setTab] = useState<'lista' | 'categorias'>('lista');
  const [modalProduto, setModalProduto] = useState(false);
  const [modalCategoria, setModalCategoria] = useState(false);
  const [catNome, setCatNome] = useState('');

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="text-xl font-bold text-[#0b132b]">📦 Produtos</h2>
          <p className="text-sm text-gray-600">Gestão do estoque</p>
        </div>
        <button onClick={() => setModalProduto(true)} className="bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700 flex items-center gap-2">
          <Plus size={18} /> ➕ Novo Produto
        </button>
      </div>
      <div className="flex gap-2 mb-4 border-b border-gray-200 pb-2">
        <button onClick={() => setTab('lista')} className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'lista' ? 'border-green-500 text-green-700' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>📦 Produtos</button>
        <button onClick={() => setTab('categorias')} className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'categorias' ? 'border-green-500 text-green-700' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>🏷️ Categorias</button>
      </div>
      {tab === 'lista' ? (
        <div className="space-y-4">
          <div className="bg-white p-3 rounded-lg border border-gray-200">
            <input type="text" placeholder="Buscar..." value={busca} onChange={(e) => setBusca(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-green-500" />
          </div>
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Cód</th>
                  <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Nome</th>
                  <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Categoria</th>
                  <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Estoque</th>
                  <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Preço</th>
                  <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Validade</th>
                  <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-4 py-3 border-b border-gray-100 text-center" colSpan="7" className="text-gray-400">Nenhum produto cadastrado</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold text-[#0b132b]">Categorias de Produtos</h3>
            <button onClick={() => setModalCategoria(true)} className="bg-green-600 text-white px-3 py-1.5 rounded text-sm font-semibold hover:bg-green-700">➕ Nova Categoria</button>
          </div>
          <div id="cats-list" className="space-y-2">
            {/* categorias renderizadas aqui */}
          </div>
        </div>
      )}

      {modalProduto && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setModalProduto(false)}>
          <div className="bg-white rounded-lg w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">📦 Novo Produto</h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Nome *</label>
                  <input type="text" className="w-full px-2 py-1 border border-gray-300 rounded" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Preço de Venda *</label>
                  <input type="number" className="w-full px-2 py-1 border border-gray-300 rounded" />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <button onClick={() => setModalProduto(false)} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
                <button className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">💾 Salvar</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {modalCategoria && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setModalCategoria(false)}>
          <div className="bg-white rounded-lg w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">🏷️ Nova Categoria</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nome *</label>
                <input value={catNome} onChange={(e) => setCatNome(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" required />
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <button onClick={() => setModalCategoria(false)} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
                <button className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">💾 Salvar</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Clientes() {
  const [busca, setBusca] = useState('');
  const [modalCliente, setModalCliente] = useState(false);
  const [cliNome, setCliNome] = useState('');

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="text-xl font-bold text-[#0b132b]">👥 Clientes</h2>
          <p className="text-sm text-gray-600">Cadastro de clientes</p>
        </div>
        <button onClick={() => setModalCliente(true)} className="bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700 flex items-center gap-2">
          <Plus size={18} /> ➕ Novo Cliente
        </button>
      </div>
      <div className="bg-white p-3 rounded-lg border border-gray-200 mb-4">
        <input type="text" placeholder="Buscar..." value={busca} onChange={(e) => setBusca(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-green-500" />
      </div>
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Nome</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">CPF/CNPJ</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Telefone</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Limite Fiado</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Saldo Devedor</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Ações</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="px-4 py-3 border-b border-gray-100 text-center" colSpan="6" className="text-gray-400">Nenhum cliente</td>
            </tr>
          </tbody>
        </table>
      </div>

      {modalCliente && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setModalCliente(false)}>
          <div className="bg-white rounded-lg w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">👤 Novo Cliente</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nome *</label>
                <input value={cliNome} onChange={(e) => setCliNome(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">CPF/CNPJ</label>
                  <input type="text" className="w-full px-2 py-1 border border-gray-300 rounded" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Telefone</label>
                  <input type="text" className="w-full px-2 py-1 border border-gray-300 rounded" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">E-mail</label>
                  <input type="email" className="w-full px-2 py-1 border border-gray-300 rounded" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Limite de Fiado (R$)</label>
                  <input type="number" className="w-full px-2 py-1 border border-gray-300 rounded" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Endereço</label>
                <input type="text" className="w-full px-2 py-1 border border-gray-300 rounded" />
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <button onClick={() => setModalCliente(false)} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
                <button className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">💾 Salvar</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Fornecedores() {
  const [busca, setBusca] = useState('');
  const [modalForn, setModalForn] = useState(false);
  const [fornNome, setFornNome] = useState('');

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="text-xl font-bold text-[#0b132b]">🏢 Fornecedores</h2>
          <p className="text-sm text-gray-600">Cadastro de fornecedores</p>
        </div>
        <button onClick={() => setModalForn(true)} className="bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700 flex items-center gap-2">
          <Plus size={18} /> ➕ Novo Fornecedor
        </button>
      </div>
      <div className="bg-white p-3 rounded-lg border border-gray-200 mb-4">
        <input type="text" placeholder="Buscar..." value={busca} onChange={(e) => setBusca(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-green-500" />
      </div>
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Nome</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">CNPJ/CPF</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Telefone</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Ações</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="px-4 py-3 border-b border-gray-100 text-center" colSpan="4" className="text-gray-400">Nenhum fornecedor</td>
            </tr>
          </tbody>
        </table>
      </div>

      {modalForn && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setModalForn(false)}>
          <div className="bg-white rounded-lg w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">🏢 Novo Fornecedor</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nome/Razão Social *</label>
                <input value={fornNome} onChange={(e) => setFornNome(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">CNPJ/CPF</label>
                  <input type="text" className="w-full px-2 py-1 border border-gray-300 rounded" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Telefone</label>
                  <input type="text" className="w-full px-2 py-1 border border-gray-300 rounded" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">E-mail</label>
                  <input type="email" className="w-full px-2 py-1 border border-gray-300 rounded" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Endereço</label>
                  <input type="text" className="w-full px-2 py-1 border border-gray-300 rounded" />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <button onClick={() => setModalForn(false)} className="px-4 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50">Cancelar</button>
                <button className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700">💾 Salvar</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Financeiro() {
  const [tab, setTab] = useState<'pagar' | 'receber' | 'fiado'>('pagar');

  return (
    <div>
      <h2 className="text-xl font-bold text-[#0b132b] mb-2">💵 Financeiro</h2>
      <p className="text-sm text-gray-600 mb-4">Contas a pagar, receber e fiado</p>
      <div className="flex gap-2 mb-4 border-b border-gray-200 pb-2">
        <button onClick={() => setTab('pagar')} className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'pagar' ? 'border-green-500 text-green-700' : 'border-transparent text-gray-600'}`}>📌 A Pagar</button>
        <button onClick={() => setTab('receber')} className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'receber' ? 'border-green-500 text-green-700' : 'border-transparent text-gray-600'}`}>📥 A Receber</button>
        <button onClick={() => setTab('fiado')} className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'fiado' ? 'border-green-500 text-green-700' : 'border-transparent text-gray-600'}`}>🏪 Fiado</button>
      </div>
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Descrição</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Pessoa</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Vencimento</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Valor</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Status</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Ações</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="px-4 py-3 border-b border-gray-100 text-center" colSpan="6" className="text-gray-400">Nenhuma conta</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Relatorios() {
  const [tab, setTab] = useState<'vendas' | 'estoque'>('vendas');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');

  return (
    <div>
      <h2 className="text-xl font-bold text-[#0b132b] mb-2">📈 Relatórios</h2>
      <p className="text-sm text-gray-600 mb-4">Vendas e estoque</p>
      <div className="flex gap-2 mb-4 border-b border-gray-200 pb-2">
        <button onClick={() => setTab('vendas')} className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'vendas' ? 'border-green-500 text-green-700' : 'border-transparent text-gray-600'}`}>💰 Vendas</button>
        <button onClick={() => setTab('estoque')} className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'estoque' ? 'border-green-500 text-green-700' : 'border-transparent text-gray-600'}`}>📦 Estoque</button>
      </div>
      {tab === 'vendas' && (
        <div className="grid grid-cols-2 gap-4 mb-4 max-w-md">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">De</label>
            <input type="date" value={de} onChange={(e) => setDe(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Até</label>
            <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-xs text-gray-500 uppercase font-semibold">Total em Vendas</div>
            <div className="text-2xl font-bold text-[#0b132b]">R$ 0,00</div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-xs text-gray-500 uppercase font-semibold">Nº de Vendas</div>
            <div className="text-2xl font-bold text-[#0b132b]">0</div>
          </div>
        </div>
      )}
      {tab === 'estoque' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold text-[#0b132b]">Relatório de Estoque</h3>
            <div className="flex gap-2">
              <button className="bg-green-600 text-white px-3 py-1.5 rounded text-sm font-semibold hover:bg-green-700">🖨️ Imprimir (A4)</button>
              <button className="bg-gray-500 text-white px-3 py-1.5 rounded text-sm font-semibold hover:bg-gray-600">📄 Salvar PDF</button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <div className="text-xs text-gray-500 uppercase font-semibold">Total de Produtos</div>
              <div className="text-2xl font-bold text-[#0b132b]">0</div>
            </div>
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <div className="text-xs text-gray-500 uppercase font-semibold">Zerados</div>
              <div className="text-2xl font-bold text-red-600">0</div>
            </div>
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <div className="text-xs text-gray-500 uppercase font-semibold">Críticos</div>
              <div className="text-2xl font-bold text-amber-600">0</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LojaConfigPage() {
  const [nome, setNome] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [endereco, setEndereco] = useState('');

  return (
    <div>
      <h2 className="text-xl font-bold text-[#0b132b] mb-2">🏪 Configurações da Loja</h2>
      <p className="text-sm text-gray-600 mb-4">Dados impressos no cupom</p>
      <div className="bg-white rounded-lg border border-gray-200 p-6 max-w-2xl">
        <h3 className="text-sm font-bold text-green-600 uppercase mb-3">Identificação</h3>
        <form onSubmit={(e) => e.preventDefault()} className="space-y-3">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Nome da Loja *</label>
              <input value={nome} onChange={(e) => setNome(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" required />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">CNPJ/CPF</label>
              <input value={cnpj} onChange={(e) => setCnpj(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Telefone</label>
              <input value={telefone} onChange={(e) => setTelefone(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">E-mail</label>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className="w-full px-2 py-1 border border-gray-300 rounded" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Endereço</label>
            <input value={endereco} onChange={(e) => setEndereco(e.target.value)} className="w-full px-2 py-1 border border-gray-300 rounded" />
          </div>
          <div className="mt-4">
            <label className="block text-xs font-semibold text-gray-700 mb-1">Logotipo</label>
            <div className="flex gap-4 items-center">
              <div className="w-32 h-20 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center text-gray-400 text-sm">Sem logo</div>
              <div>
                <input type="file" accept="image/*" className="mb-2" />
                <div className="text-xs text-gray-500">PNG, JPG ou SVG (máx. 500KB)</div>
                <button className="text-xs text-red-600 hover:text-red-800">Remover</button>
              </div>
            </div>
          </div>
          <button className="w-full py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 mt-4">💾 Salvar</button>
        </form>
      </div>
      <div className="mt-6 bg-white rounded-lg border border-gray-200 p-6 max-w-2xl">
        <h3 className="text-sm font-bold text-green-600 uppercase mb-3">💾 Backup Completo (Desta Loja)</h3>
        <div className="bg-amber-50 text-amber-800 p-3 rounded text-sm mb-4">✅ O backup inclui todos os dados e o caixa atual desta loja.</div>
        <div className="flex gap-2">
          <button className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700">📥 Baixar Backup</button>
          <button className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-blue-700">📤 Restaurar</button>
        </div>
      </div>
    </div>
  );
}

function UsuariosPage() {
  return (
    <div>
      <h2 className="text-xl font-bold text-[#0b132b] mb-2">👤 Usuários do Sistema</h2>
      <p className="text-sm text-gray-600 mb-4">Aprovação de acessos e vinculação de loja</p>
      <h3 className="text-lg font-bold text-[#0b132b] mt-6 mb-2">⏳ Pendentes</h3>
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mb-6">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Nome</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Usuário</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Loja</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Ações</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="px-4 py-3 border-b border-gray-100 text-center" colSpan="4" className="text-gray-400">Nenhum pendente</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h3 className="text-lg font-bold text-[#0b132b] mb-2">✅ Aprovados</h3>
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Nome</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Usuário</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Loja / Tipo</th>
              <th className="px-4 py-2 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">Ações</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="px-4 py-3 border-b border-gray-100 text-center" colSpan="4" className="text-gray-400">Nenhum</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
